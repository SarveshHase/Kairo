package app.kairo.blocker

import android.app.AppOpsManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Process
import android.provider.Settings
import java.util.Calendar

/**
 * UPI-safe UsageStats foreground monitor service.
 *
 * Enforces full-app blocks, daily app limits, Focus Sessions, Smart Schedules, Sleep Mode,
 * and Mindful Pause using ONLY Usage Access + Draw Over Other Apps — zero Accessibility
 * permission required. Users whose UPI / banking apps block Accessibility Services can keep
 * Accessibility completely turned OFF and still have full app blocking.
 */
class KairoMonitorService : Service() {

  companion object {
    private const val CHANNEL_ID = "kairo_shield_monitor"
    private const val NOTIFICATION_ID = 4107
    private const val POLL_INTERVAL_MS = 650L

    fun hasActiveMonitorRules(rules: KairoNativeRules, nowMs: Long = System.currentTimeMillis()): Boolean {
      if (rules.blockedPackages.isNotEmpty()) return true
      if (rules.dailyLimits.values.any { it > 0 }) return true
      if (rules.mindfulPauseEnabled && rules.mindfulPausePackages.isNotEmpty()) return true
      if (rules.focusSessionUntilMs > nowMs && rules.focusBlockedPackages.isNotEmpty()) return true
      if (rules.sleepMode.enabled && rules.sleepMode.blockedPackages.isNotEmpty()) return true
      if (rules.schedules.any { it.enabled && it.blockedPackages.isNotEmpty() }) return true
      if (rules.isStrictLockedNow(nowMs)) return true
      return false
    }

    fun hasUsageStatsPermission(context: Context): Boolean {
      val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
      val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        appOps.unsafeCheckOpNoThrow(
          AppOpsManager.OPSTR_GET_USAGE_STATS,
          Process.myUid(),
          context.packageName
        )
      } else {
        @Suppress("DEPRECATION")
        appOps.checkOpNoThrow(
          AppOpsManager.OPSTR_GET_USAGE_STATS,
          Process.myUid(),
          context.packageName
        )
      }
      return mode == AppOpsManager.MODE_ALLOWED
    }

    fun syncState(context: Context) {
      val rules = KairoRulesStore.loadRules(context)
      val shouldRun = hasUsageStatsPermission(context) && hasActiveMonitorRules(rules)
      val intent = Intent(context, KairoMonitorService::class.java)
      try {
        if (shouldRun) {
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent)
          } else {
            context.startService(intent)
          }
        } else {
          context.stopService(intent)
        }
      } catch (_: Exception) {
        // Ignore background start restriction if app isn't foregrounded yet
      }
    }
  }

  private var workerThread: HandlerThread? = null
  private var workerHandler: Handler? = null
  private var running = false

  private var lastForegroundPkg: String? = null
  private var lastOverlayTriggerMs = 0L
  private var lastUsageRefreshMs = 0L
  private var cachedUsageMinutes: Map<String, Int> = emptyMap()

  private val pollRunnable = object : Runnable {
    override fun run() {
      if (!running) return
      try {
        checkForegroundApp()
      } catch (_: Exception) {
      }
      workerHandler?.postDelayed(this, POLL_INTERVAL_MS)
    }
  }

  override fun onCreate() {
    super.onCreate()
    startForegroundWithNotification()
    workerThread = HandlerThread("KairoUsageMonitor").apply { start() }
    workerHandler = Handler(workerThread!!.looper)
    running = true
    workerHandler?.post(pollRunnable)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val rules = KairoRulesStore.loadRules(this)
    if (!hasUsageStatsPermission(this) || !hasActiveMonitorRules(rules)) {
      stopSelf()
      return START_NOT_STICKY
    }
    return START_STICKY
  }

  private fun startForegroundWithNotification() {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "Kairo Focus Shield",
        NotificationManager.IMPORTANCE_LOW
      ).apply {
        description = "Keeps your app limits and focus schedules active without Accessibility."
        setShowBadge(false)
      }
      nm.createNotificationChannel(channel)
    }

    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
    val pendingIntent = if (launchIntent != null) {
      PendingIntent.getActivity(
        this,
        0,
        launchIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    } else {
      null
    }

    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }

    val notification = builder
      .setContentTitle("Kairo Focus Shield active")
      .setContentText("Monitoring your blocked apps & schedules")
      .setSmallIcon(applicationInfo.icon)
      .setOngoing(true)
      .apply {
        if (pendingIntent != null) setContentIntent(pendingIntent)
      }
      .build()

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(
        NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
      )
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  private fun checkForegroundApp() {
    val rules = KairoRulesStore.loadRules(this)
    val now = System.currentTimeMillis()
    if (!hasUsageStatsPermission(this) || !hasActiveMonitorRules(rules, now)) {
      stopSelf()
      return
    }

    val fgPkg = detectForegroundPackage(now) ?: return
    if (isNeverBlockPackage(fgPkg)) {
      lastForegroundPkg = fgPkg
      return
    }

    val cal = Calendar.getInstance()

    // 1. Hard blocks (manual, focus session, schedule, sleep mode)
    var blockReason = rules.getBlockReasonNow(fgPkg, cal, now)

    // 2. Daily app time limit
    if (blockReason == null) {
      val limit = rules.dailyLimits[fgPkg]
      if (limit != null && limit > 0) {
        val used = getTodayUsageMinutes(fgPkg, now)
        if (used >= limit) {
          blockReason = "Daily limit reached (${used}m / ${limit}m)"
        }
      }
    }

    if (blockReason != null) {
      if (now - lastOverlayTriggerMs >= 1000L || lastForegroundPkg != fgPkg) {
        lastOverlayTriggerMs = now
        lastForegroundPkg = fgPkg
        launchOverlay(fgPkg, isHardBlock = true, reason = blockReason, rules = rules)
        sendHome()
      }
      return
    }

    // 3. Mindful Pause (only triggers when transitioning into a watched app without a 5m pass)
    if (
      rules.mindfulPauseEnabled &&
      rules.mindfulPausePackages.contains(fgPkg) &&
      !KairoRulesStore.hasTemporaryPass(this, fgPkg, now)
    ) {
      if (lastForegroundPkg != fgPkg || now - lastOverlayTriggerMs >= 2500L) {
        lastOverlayTriggerMs = now
        lastForegroundPkg = fgPkg
        launchOverlay(fgPkg, isHardBlock = false, reason = rules.mindfulPauseMessage, rules = rules)
      }
      return
    }

    lastForegroundPkg = fgPkg
  }

  private fun detectForegroundPackage(nowMs: Long): String? {
    val usm = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val events = usm.queryEvents(nowMs - 15_000L, nowMs)
    val event = UsageEvents.Event()
    var latestPkg: String? = null
    var latestTime = 0L

    while (events.hasNextEvent()) {
      events.getNextEvent(event)
      val isResumed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        event.eventType == UsageEvents.Event.ACTIVITY_RESUMED
      } else {
        @Suppress("DEPRECATION")
        event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND
      }
      if (isResumed && event.timeStamp >= latestTime && !event.packageName.isNullOrBlank()) {
        latestTime = event.timeStamp
        latestPkg = event.packageName
      }
    }
    return latestPkg ?: lastForegroundPkg
  }

  private fun getTodayUsageMinutes(pkg: String, nowMs: Long): Int {
    if (nowMs - lastUsageRefreshMs > 25_000L) {
      lastUsageRefreshMs = nowMs
      try {
        val usm = getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val cal = Calendar.getInstance().apply {
          set(Calendar.HOUR_OF_DAY, 0)
          set(Calendar.MINUTE, 0)
          set(Calendar.SECOND, 0)
          set(Calendar.MILLISECOND, 0)
        }
        val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, cal.timeInMillis, nowMs)
          ?: emptyList()
        val map = mutableMapOf<String, Int>()
        for (stat in stats) {
          if (stat.totalTimeInForeground > 0) {
            val mins = (stat.totalTimeInForeground / 60_000L).toInt()
            map[stat.packageName] = maxOf(map[stat.packageName] ?: 0, mins)
          }
        }
        cachedUsageMinutes = map
      } catch (_: Exception) {
      }
    }
    return cachedUsageMinutes[pkg] ?: 0
  }

  private fun isNeverBlockPackage(pkg: String): Boolean {
    if (pkg == packageName) return true
    if (pkg == "com.android.systemui") return true
    if (pkg == "android") return true
    val lower = pkg.lowercase()
    if (
      lower.contains("launcher") ||
      lower.contains("home") && lower.contains("android") ||
      lower.contains("inputmethod") ||
      lower.contains("keyboard") ||
      lower.contains("gboard")
    ) {
      return true
    }
    return false
  }

  private fun sendHome() {
    try {
      val home = Intent(Intent.ACTION_MAIN).apply {
        addCategory(Intent.CATEGORY_HOME)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      startActivity(home)
    } catch (_: Exception) {
    }
  }

  private fun launchOverlay(
    pkg: String,
    isHardBlock: Boolean,
    reason: String,
    rules: KairoNativeRules
  ) {
    if (!Settings.canDrawOverlays(this)) return
    val intent = Intent(this, KairoOverlayService::class.java).apply {
      putExtra("targetPackage", pkg)
      putExtra("isHardBlock", isHardBlock)
      putExtra("pauseSeconds", rules.mindfulPauseSeconds)
      putExtra("message", reason)
      putExtra("blockSoundEnabled", rules.blockSoundEnabled)
      putExtra("blockSoundId", rules.blockSoundId)
      putExtra("blockSoundLoop", rules.blockSoundLoop)
      if (!rules.blockSoundCustomUri.isNullOrBlank()) {
        putExtra("blockSoundCustomUri", rules.blockSoundCustomUri)
      }
    }
    try {
      startService(intent)
    } catch (_: Exception) {
    }
  }

  override fun onDestroy() {
    running = false
    workerHandler?.removeCallbacks(pollRunnable)
    workerThread?.quitSafely()
    workerThread = null
    workerHandler = null
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null
}
