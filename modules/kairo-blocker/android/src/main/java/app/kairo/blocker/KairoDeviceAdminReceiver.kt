package app.kairo.blocker

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent

/**
 * Prevents impulsive uninstallation of Kairo during active Strict Mode sessions.
 */
class KairoDeviceAdminReceiver : DeviceAdminReceiver() {
  override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
    val locked = System.currentTimeMillis() < KairoRulesStore.getStrictUntil(context)
    return if (locked) {
      "Kairo Strict Mode is currently locked! Finish your focus session before disabling protection."
    } else {
      "Disabling Kairo Strict Mode Guard will allow uninstalling Kairo during focus locks."
    }
  }
}
