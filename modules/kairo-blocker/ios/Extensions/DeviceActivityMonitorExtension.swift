import Foundation

#if canImport(DeviceActivity) && canImport(ManagedSettings) && canImport(FamilyControls)
import DeviceActivity
import FamilyControls
import ManagedSettings

/**
 * iOS DeviceActivityMonitor App Extension target template.
 * Attach this file to your `KairoDeviceActivityMonitor` Xcode App Extension target
 * sharing the `group.app.kairo.focus` App Group.
 */
@available(iOS 16.0, *)
class KairoDeviceActivityMonitorExtension: DeviceActivityMonitor {
  private let store = ManagedSettingsStore()
  private let defaults = UserDefaults(suiteName: "group.app.kairo.focus")

  override func intervalDidStart(for activity: DeviceActivityName) {
    super.intervalDidStart(for: activity)
    guard let data = defaults?.data(forKey: "kairo_family_activity_selection"),
          let selection = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) else {
      return
    }
    store.shield.applications = selection.applicationTokens
    if !selection.categoryTokens.isEmpty {
      store.shield.applicationCategories = .specific(selection.categoryTokens)
    }
  }

  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    store.shield.applications = nil
    store.shield.applicationCategories = nil
  }

  override func eventDidReachThreshold(_ event: DeviceActivityEvent.Name, activity: DeviceActivityName) {
    super.eventDidReachThreshold(event, activity: activity)
    intervalDidStart(for: activity)
  }
}
#endif
