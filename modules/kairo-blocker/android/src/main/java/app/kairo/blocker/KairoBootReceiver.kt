package app.kairo.blocker

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Ensures Kairo wakes cleanly after a device reboot so persisted focus timers,
 * strict locks, schedules, and Sleep Mode rules remain active immediately.
 */
class KairoBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    val action = intent?.action ?: return
    if (
      action == Intent.ACTION_BOOT_COMPLETED ||
      action == Intent.ACTION_LOCKED_BOOT_COMPLETED ||
      action == Intent.ACTION_MY_PACKAGE_REPLACED
    ) {
      // Touch rules store to validate persisted timestamps after reboot
      val rules = KairoRulesStore.loadRules(context)
      val now = System.currentTimeMillis()
      if (rules.strictLockedUntilMs in 1..now) {
        KairoRulesStore.setStrictUntil(context, 0L)
      }
      KairoMonitorService.syncState(context)
      KairoNotificationReceiver.rescheduleAllDaily(context)
    }
  }
}
