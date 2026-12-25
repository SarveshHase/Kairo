package app.kairo.blocker

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/**
 * 100% FOSS local notification receiver & scheduler using pure Android SDK APIs
 * (AlarmManager + NotificationManager) — zero Firebase Cloud Messaging or Google Play Services.
 */
class KairoNotificationReceiver : BroadcastReceiver() {

  override fun onReceive(context: Context, intent: Intent?) {
    if (intent == null) return
    val id = intent.getStringExtra(EXTRA_ID) ?: return
    val title = intent.getStringExtra(EXTRA_TITLE) ?: "Kairo"
    val body = intent.getStringExtra(EXTRA_BODY) ?: ""
    val repeatDaily = intent.getBooleanExtra(EXTRA_REPEAT_DAILY, false)
    val hour = intent.getIntExtra(EXTRA_HOUR, 9)
    val minute = intent.getIntExtra(EXTRA_MINUTE, 0)

    postNow(context, id, title, body)

    if (repeatDaily) {
      scheduleDaily(context, id, title, body, hour, minute, forceTomorrow = true)
    }
  }

  companion object {
    const val CHANNEL_ID = "kairo_alerts"
    private const val PREFS = "kairo_local_notifications"
    private const val KEY_DAILY = "daily_schedules_json"

    private const val EXTRA_ID = "kairo_notif_id"
    private const val EXTRA_TITLE = "kairo_notif_title"
    private const val EXTRA_BODY = "kairo_notif_body"
    private const val EXTRA_REPEAT_DAILY = "kairo_notif_daily"
    private const val EXTRA_HOUR = "kairo_notif_hour"
    private const val EXTRA_MINUTE = "kairo_notif_minute"

    fun ensureChannel(context: Context) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
          ?: return
        if (nm.getNotificationChannel(CHANNEL_ID) == null) {
          val ch = NotificationChannel(
            CHANNEL_ID,
            "Kairo Focus & Nudges",
            NotificationManager.IMPORTANCE_HIGH
          ).apply {
            description = "Focus timer completions and optional daily focus nudges"
            enableVibration(true)
          }
          nm.createNotificationChannel(ch)
        }
      }
    }

    fun hasPermission(context: Context): Boolean {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        if (context.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
          != PackageManager.PERMISSION_GRANTED
        ) {
          return false
        }
      }
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      return nm?.areNotificationsEnabled() ?: true
    }

    fun postNow(context: Context, id: String, title: String, body: String) {
      if (!hasPermission(context)) return
      ensureChannel(context)
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        ?: return

      val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)?.apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      }
      val contentPi = if (launchIntent != null) {
        PendingIntent.getActivity(
          context,
          id.hashCode(),
          launchIntent,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
      } else {
        null
      }

      val smallIcon = context.applicationInfo.icon.takeIf { it != 0 }
        ?: android.R.drawable.ic_lock_idle_alarm

      val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        Notification.Builder(context, CHANNEL_ID)
      } else {
        @Suppress("DEPRECATION")
        Notification.Builder(context)
      }

      builder
        .setSmallIcon(smallIcon)
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(Notification.BigTextStyle().bigText(body))
        .setAutoCancel(true)

      if (contentPi != null) {
        builder.setContentIntent(contentPi)
      }

      try {
        nm.notify(id.hashCode(), builder.build())
      } catch (_: Exception) {
        // Ignore security/channel edge cases
      }
    }

    fun scheduleOneShot(
      context: Context,
      id: String,
      title: String,
      body: String,
      triggerAtMs: Long
    ): Boolean {
      ensureChannel(context)
      val now = System.currentTimeMillis()
      if (triggerAtMs <= now + 500L) {
        postNow(context, id, title, body)
        return true
      }

      val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
      val pi = buildPendingIntent(context, id, title, body, repeatDaily = false, hour = 0, minute = 0)
      scheduleAlarm(am, triggerAtMs, pi)
      return true
    }

    fun scheduleDaily(
      context: Context,
      id: String,
      title: String,
      body: String,
      hour: Int,
      minute: Int,
      forceTomorrow: Boolean = false
    ): Boolean {
      ensureChannel(context)
      persistDailyEntry(context, id, title, body, hour, minute)

      val cal = Calendar.getInstance().apply {
        set(Calendar.HOUR_OF_DAY, hour.coerceIn(0, 23))
        set(Calendar.MINUTE, minute.coerceIn(0, 59))
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
        if (forceTomorrow || timeInMillis <= System.currentTimeMillis() + 5_000L) {
          add(Calendar.DAY_OF_YEAR, 1)
        }
      }

      val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
      val pi = buildPendingIntent(context, id, title, body, repeatDaily = true, hour = hour, minute = minute)
      scheduleAlarm(am, cal.timeInMillis, pi)
      return true
    }

    fun cancel(context: Context, id: String) {
      removeDailyEntry(context, id)
      val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
      val intent = Intent(context, KairoNotificationReceiver::class.java)
      val pi = PendingIntent.getBroadcast(
        context,
        id.hashCode(),
        intent,
        PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
      )
      if (pi != null) {
        am?.cancel(pi)
        pi.cancel()
      }
      val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      nm?.cancel(id.hashCode())
    }

    fun rescheduleAllDaily(context: Context) {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val raw = prefs.getString(KEY_DAILY, null) ?: return
      try {
        val arr = JSONArray(raw)
        for (i in 0 until arr.length()) {
          val obj = arr.optJSONObject(i) ?: continue
          val id = obj.optString("id")
          if (id.isBlank()) continue
          scheduleDaily(
            context = context,
            id = id,
            title = obj.optString("title", "Kairo"),
            body = obj.optString("body", ""),
            hour = obj.optInt("hour", 9),
            minute = obj.optInt("minute", 30),
            forceTomorrow = false
          )
        }
      } catch (_: Exception) {
        // Ignore malformed cache
      }
    }

    private fun scheduleAlarm(am: AlarmManager, triggerAtMs: Long, pi: PendingIntent) {
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          if (am.canScheduleExactAlarms()) {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
          } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
          }
        } else {
          am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
        }
      } catch (_: SecurityException) {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
      }
    }

    private fun buildPendingIntent(
      context: Context,
      id: String,
      title: String,
      body: String,
      repeatDaily: Boolean,
      hour: Int,
      minute: Int
    ): PendingIntent {
      val intent = Intent(context, KairoNotificationReceiver::class.java).apply {
        putExtra(EXTRA_ID, id)
        putExtra(EXTRA_TITLE, title)
        putExtra(EXTRA_BODY, body)
        putExtra(EXTRA_REPEAT_DAILY, repeatDaily)
        putExtra(EXTRA_HOUR, hour)
        putExtra(EXTRA_MINUTE, minute)
      }
      return PendingIntent.getBroadcast(
        context,
        id.hashCode(),
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    }

    private fun persistDailyEntry(
      context: Context,
      id: String,
      title: String,
      body: String,
      hour: Int,
      minute: Int
    ) {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val next = JSONArray()
      try {
        val prev = JSONArray(prefs.getString(KEY_DAILY, "[]") ?: "[]")
        for (i in 0 until prev.length()) {
          val obj = prev.optJSONObject(i) ?: continue
          if (obj.optString("id") != id) {
            next.put(obj)
          }
        }
      } catch (_: Exception) {
      }
      next.put(
        JSONObject().apply {
          put("id", id)
          put("title", title)
          put("body", body)
          put("hour", hour)
          put("minute", minute)
        }
      )
      prefs.edit().putString(KEY_DAILY, next.toString()).apply()
    }

    private fun removeDailyEntry(context: Context, id: String) {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val next = JSONArray()
      try {
        val prev = JSONArray(prefs.getString(KEY_DAILY, "[]") ?: "[]")
        for (i in 0 until prev.length()) {
          val obj = prev.optJSONObject(i) ?: continue
          if (obj.optString("id") != id) {
            next.put(obj)
          }
        }
        prefs.edit().putString(KEY_DAILY, next.toString()).apply()
      } catch (_: Exception) {
      }
    }
  }
}
