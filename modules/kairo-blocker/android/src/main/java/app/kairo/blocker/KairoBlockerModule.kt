package app.kairo.blocker

import android.app.AppOpsManager
import android.app.admin.DevicePolicyManager
import android.app.usage.UsageStatsManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Calendar

class KairoBlockerModule : Module() {
  private var previewPlayer: MediaPlayer? = null
  private val ctx: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context unavailable")

  override fun definition() = ModuleDefinition {
    Name("KairoBlocker")

    AsyncFunction("getPermissionsStatus") {
      mapOf(
        "platform" to "android",
        "accessibilityService" to isAccessibilityEnabled(ctx),
        "usageStats" to hasUsageStatsPermission(ctx),
        "overlayPermission" to Settings.canDrawOverlays(ctx),
        "deviceAdmin" to isDeviceAdminActive(ctx),
        "iosFamilyControls" to false
      )
    }

    AsyncFunction("requestUsageStatsPermission") {
      val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      ctx.startActivity(intent)
      true
    }

    AsyncFunction("openAccessibilitySettings") {
      val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      ctx.startActivity(intent)
      true
    }

    AsyncFunction("requestOverlayPermission") {
      val intent = Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:${ctx.packageName}")
      ).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      ctx.startActivity(intent)
      true
    }

    AsyncFunction("requestDeviceAdminPermission") {
      val component = ComponentName(ctx, KairoDeviceAdminReceiver::class.java)
      val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
        putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, component)
        putExtra(
          DevicePolicyManager.EXTRA_ADD_EXPLANATION,
          "Enables Kairo Strict Mode to prevent impulsive uninstallation during focus locks."
        )
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      ctx.startActivity(intent)
      true
    }

    AsyncFunction("requestIOSFamilyControlsAuth") { false }
    AsyncFunction("presentIOSAppPicker") { emptyList<String>() }

    AsyncFunction("getInstalledApps") {
      val pm = ctx.packageManager
      val byPkg = linkedMapOf<String, Map<String, Any>>()

      // 1. All launchable user + system apps (includes Play Store, Contacts, Phone, Messages, Chrome, Gallery, etc.)
      val launchIntent = Intent(Intent.ACTION_MAIN, null).apply {
        addCategory(Intent.CATEGORY_LAUNCHER)
      }
      val resolved = pm.queryIntentActivities(launchIntent, 0)
      for (info in resolved) {
        val pkg = info.activityInfo.packageName
        if (pkg == ctx.packageName) continue
        val appInfo = info.activityInfo.applicationInfo
        val isSystem = (appInfo.flags and ApplicationInfo.FLAG_SYSTEM) != 0
        byPkg[pkg] = mapOf(
          "packageName" to pkg,
          "displayName" to pm.getApplicationLabel(appInfo).toString(),
          "category" to classifyCategory(appInfo),
          "isSystemApp" to isSystem
        )
      }

      // 2. Also ensure common blockable system apps without standard launcher entries are listed
      val notableSystemPkgs = setOf(
        "com.android.vending",
        "com.google.android.contacts",
        "com.android.contacts",
        "com.samsung.android.app.contacts",
        "com.google.android.dialer",
        "com.android.dialer",
        "com.samsung.android.dialer",
        "com.google.android.apps.messaging",
        "com.android.mms",
        "com.samsung.android.messaging",
        "com.android.chrome",
        "com.sec.android.app.sbrowser",
        "com.android.settings",
        "com.google.android.apps.photos",
        "com.sec.android.gallery3d"
      )
      for (pkg in notableSystemPkgs) {
        if (byPkg.containsKey(pkg)) continue
        try {
          val appInfo = pm.getApplicationInfo(pkg, 0)
          byPkg[pkg] = mapOf(
            "packageName" to pkg,
            "displayName" to pm.getApplicationLabel(appInfo).toString(),
            "category" to "other",
            "isSystemApp" to true
          )
        } catch (_: Exception) {
          // Package not installed on this device
        }
      }

      byPkg.values.sortedBy { (it["displayName"] as String).lowercase() }
    }

    AsyncFunction("getDailyUsageStats") { _: String ->
      queryTodayUsage(ctx)
    }

    AsyncFunction("syncBlockingRules") { payloadJson: String ->
      KairoRulesStore.saveRulesJson(ctx, payloadJson)
      KairoMonitorService.syncState(ctx)
      true
    }

    AsyncFunction("startStrictSession") { durationSeconds: Int, _: Boolean ->
      val untilMs = System.currentTimeMillis() + (durationSeconds.toLong() * 1000L)
      KairoRulesStore.setStrictUntil(ctx, untilMs)
      KairoMonitorService.syncState(ctx)
      true
    }

    AsyncFunction("stopStrictSession") {
      if (System.currentTimeMillis() >= KairoRulesStore.getStrictUntil(ctx)) {
        KairoRulesStore.setStrictUntil(ctx, 0L)
        KairoMonitorService.syncState(ctx)
        true
      } else {
        // Strict lock still active; refuse premature clear
        false
      }
    }

    AsyncFunction("isStrictSessionLocked") {
      System.currentTimeMillis() < KairoRulesStore.getStrictUntil(ctx)
    }

    AsyncFunction("playSoundPreview") { soundId: String, loop: Boolean ->
      stopPreviewPlayer()
      val rawName = when (soundId) {
        "stopGetHelp" -> "kairo_sound_meme_stop_help"
        "caughtIn4k" -> "kairo_sound_meme_caught_4k"
        "emotionalDamage" -> "kairo_sound_meme_emotional_damage"
        "bonkFocus" -> "kairo_sound_meme_bonk_jail"
        "missionFailed" -> "kairo_sound_meme_mission_failed"
        "roast" -> "kairo_sound_roast"
        else -> null
      } ?: return@AsyncFunction false

      val resId = ctx.resources.getIdentifier(rawName, "raw", ctx.packageName)
      if (resId == 0) return@AsyncFunction false

      try {
        val player = MediaPlayer.create(ctx, resId) ?: return@AsyncFunction false
        player.setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build()
        )
        player.setVolume(1.0f, 1.0f)
        player.isLooping = loop
        player.setOnCompletionListener { mp ->
          if (loop && previewPlayer === mp) {
            try {
              mp.seekTo(0)
              mp.start()
            } catch (_: Exception) {
            }
          }
        }
        player.start()
        previewPlayer = player
        true
      } catch (_: Exception) {
        stopPreviewPlayer()
        false
      }
    }

    AsyncFunction("playCustomSoundPreview") { uriString: String, loop: Boolean ->
      stopPreviewPlayer()
      if (uriString.isBlank()) return@AsyncFunction false
      try {
        val player = MediaPlayer().apply {
          setAudioAttributes(
            AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_MEDIA)
              .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
              .build()
          )
          if (uriString.startsWith("content://")) {
            setDataSource(ctx, Uri.parse(uriString))
          } else {
            setDataSource(uriString.removePrefix("file://"))
          }
          prepare()
          setVolume(1.0f, 1.0f)
          isLooping = loop
          setOnCompletionListener { mp ->
            if (loop && previewPlayer === mp) {
              try {
                mp.seekTo(0)
                mp.start()
              } catch (_: Exception) {
              }
            }
          }
          start()
        }
        previewPlayer = player
        true
      } catch (_: Exception) {
        stopPreviewPlayer()
        false
      }
    }

    AsyncFunction("stopSoundPreview") {
      stopPreviewPlayer()
      true
    }

    AsyncFunction("openFocusBrowser") { initialSite: String, injectedScript: String, youtubeUrl: String, instagramUrl: String, redditUrl: String, xUrl: String ->
      val activity = appContext.currentActivity
      val targetContext = activity ?: ctx
      val intent = Intent(targetContext, KairoFocusBrowserActivity::class.java).apply {
        putExtra("initialSite", initialSite)
        putExtra("injectedScript", injectedScript)
        putExtra("youtubeUrl", youtubeUrl)
        putExtra("instagramUrl", instagramUrl)
        putExtra("redditUrl", redditUrl)
        putExtra("xUrl", xUrl)
      }
      if (activity != null) {
        activity.runOnUiThread {
          activity.startActivity(intent)
        }
      } else {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        ctx.startActivity(intent)
      }
      true
    }

    AsyncFunction("requestNotificationPermission") {
      KairoNotificationReceiver.ensureChannel(ctx)
      if (KairoNotificationReceiver.hasPermission(ctx)) {
        return@AsyncFunction true
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val activity = appContext.currentActivity
        if (activity != null) {
          activity.runOnUiThread {
            activity.requestPermissions(
              arrayOf(android.Manifest.permission.POST_NOTIFICATIONS),
              9042
            )
          }
        }
      }
      KairoNotificationReceiver.hasPermission(ctx)
    }

    AsyncFunction("scheduleLocalNotification") { id: String, title: String, body: String, triggerAtMs: Double ->
      KairoNotificationReceiver.scheduleOneShot(ctx, id, title, body, triggerAtMs.toLong())
    }

    AsyncFunction("scheduleDailyNotification") { id: String, title: String, body: String, hour: Int, minute: Int ->
      KairoNotificationReceiver.scheduleDaily(ctx, id, title, body, hour, minute)
    }

    AsyncFunction("cancelLocalNotification") { id: String ->
      KairoNotificationReceiver.cancel(ctx, id)
      true
    }
  }

  private fun stopPreviewPlayer() {
    previewPlayer?.let { player ->
      try {
        if (player.isPlaying) player.stop()
      } catch (_: Exception) {
      }
      try {
        player.release()
      } catch (_: Exception) {
      }
    }
    previewPlayer = null
  }

  private fun isAccessibilityEnabled(context: Context): Boolean {
    val enabledServices = Settings.Secure.getString(
      context.contentResolver,
      Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
    ) ?: return false
    val expected = "${context.packageName}/${KairoAccessibilityService::class.java.name}"
    return enabledServices.contains(expected, ignoreCase = true) ||
      enabledServices.contains("KairoAccessibilityService", ignoreCase = true)
  }

  private fun hasUsageStatsPermission(context: Context): Boolean {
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

  private fun isDeviceAdminActive(context: Context): Boolean {
    val dpm = context.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager
    return dpm.isAdminActive(ComponentName(context, KairoDeviceAdminReceiver::class.java))
  }

  private fun classifyCategory(appInfo: ApplicationInfo): String {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      return when (appInfo.category) {
        ApplicationInfo.CATEGORY_SOCIAL -> "social"
        ApplicationInfo.CATEGORY_VIDEO -> "video"
        ApplicationInfo.CATEGORY_GAME -> "games"
        else -> "other"
      }
    }
    return "other"
  }

  private fun queryTodayUsage(context: Context): Map<String, Any> {
    if (!hasUsageStatsPermission(context)) {
      return mapOf(
        "totalScreenMinutes" to 0,
        "pickups" to 0,
        "shortsBlocked" to KairoRulesStore.getShortsBlockedCount(context),
        "perAppMinutes" to emptyMap<String, Int>()
      )
    }

    val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
    val cal = Calendar.getInstance().apply {
      set(Calendar.HOUR_OF_DAY, 0)
      set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 0)
      set(Calendar.MILLISECOND, 0)
    }
    val start = cal.timeInMillis
    val end = System.currentTimeMillis()
    val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, start, end) ?: emptyList()

    val perApp = mutableMapOf<String, Int>()
    for (stat in stats) {
      if (stat.totalTimeInForeground > 0) {
        val mins = (stat.totalTimeInForeground / 60000L).toInt()
        perApp[stat.packageName] = maxOf(perApp[stat.packageName] ?: 0, mins)
      }
    }
    val totalMinutes = perApp.values.sum()

    // Count actual screen unlocks / foreground launches via UsageEvents
    var pickups = 0
    try {
      val events = usm.queryEvents(start, end)
      val event = android.app.usage.UsageEvents.Event()
      while (events.hasNextEvent()) {
        events.getNextEvent(event)
        val isInteractive = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
          event.eventType == android.app.usage.UsageEvents.Event.SCREEN_INTERACTIVE
        } else {
          @Suppress("DEPRECATION")
          event.eventType == android.app.usage.UsageEvents.Event.MOVE_TO_FOREGROUND
        }
        if (isInteractive) {
          pickups++
        }
      }
    } catch (_: Exception) {
      pickups = perApp.size
    }

    return mapOf(
      "totalScreenMinutes" to totalMinutes,
      "pickups" to pickups,
      "shortsBlocked" to KairoRulesStore.getShortsBlockedCount(context),
      "perAppMinutes" to perApp
    )
  }
}
