import ExpoModulesCore
import Foundation
import SwiftUI
import UIKit

#if canImport(FamilyControls)
import FamilyControls
#endif

#if canImport(ManagedSettings)
import ManagedSettings
#endif

#if canImport(DeviceActivity)
import DeviceActivity
#endif

private let kAppGroupId = "group.app.kairo.focus"
private let kRulesKey = "kairo_rules_json"
private let kStrictUntilKey = "kairo_strict_until_ms"
private let kSelectionDataKey = "kairo_family_activity_selection"

public class KairoBlockerModule: Module {
  private var sharedDefaults: UserDefaults {
    UserDefaults(suiteName: kAppGroupId) ?? UserDefaults.standard
  }

  public func definition() -> ModuleDefinition {
    Name("KairoBlocker")

    AsyncFunction("getPermissionsStatus") { () -> [String: Any] in
      var authorized = false
      #if canImport(FamilyControls)
      if #available(iOS 16.0, *) {
        authorized = AuthorizationCenter.shared.authorizationStatus == .approved
      }
      #endif
      return [
        "platform": "ios",
        "accessibilityService": false,
        "usageStats": authorized,
        "overlayPermission": authorized,
        "deviceAdmin": authorized,
        "iosFamilyControls": authorized
      ]
    }

    AsyncFunction("requestUsageStatsPermission") { false }
    AsyncFunction("openAccessibilitySettings") { false }
    AsyncFunction("requestOverlayPermission") { false }
    AsyncFunction("requestDeviceAdminPermission") { false }

    AsyncFunction("requestIOSFamilyControlsAuth") { () async -> Bool in
      #if canImport(FamilyControls)
      if #available(iOS 16.0, *) {
        do {
          try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
          return AuthorizationCenter.shared.authorizationStatus == .approved
        } catch {
          return false
        }
      }
      #endif
      return false
    }

    AsyncFunction("presentIOSAppPicker") { () async -> [String] in
      #if canImport(FamilyControls)
      if #available(iOS 16.0, *) {
        return await MainActor.run {
          guard let rootVC = UIApplication.shared.connectedScenes
            .compactMap({ $0 as? UIWindowScene })
            .flatMap({ $0.windows })
            .first(where: { $0.isKeyWindow })?.rootViewController else {
            return []
          }
          let pickerView = KairoFamilyPickerContainer(defaults: self.sharedDefaults)
          let hosting = UIHostingController(rootView: pickerView)
          rootVC.present(hosting, animated: true)
          return ["presented"]
        }
      }
      #endif
      return []
    }

    AsyncFunction("getInstalledApps") { () -> [[String: String]] in
      // Apple privacy rules require using FamilyActivityPicker tokens rather than listing apps directly.
      return []
    }

    AsyncFunction("getDailyUsageStats") { (_: String) -> [String: Any] in
      return [
        "totalScreenMinutes": 0,
        "pickups": 0,
        "shortsBlocked": 0,
        "perAppMinutes": [:]
      ]
    }

    AsyncFunction("syncBlockingRules") { (payloadJson: String) -> Bool in
      self.sharedDefaults.set(payloadJson, forKey: kRulesKey)
      self.applyManagedSettingsShields(payloadJson: payloadJson)
      return true
    }

    AsyncFunction("startStrictSession") { (durationSeconds: Int, preventUninstall: Bool) -> Bool in
      let untilMs = Int64(Date().timeIntervalSince1970 * 1000) + Int64(durationSeconds) * 1000
      self.sharedDefaults.set(untilMs, forKey: kStrictUntilKey)
      #if canImport(ManagedSettings)
      if #available(iOS 16.0, *) {
        let store = ManagedSettingsStore()
        store.application.denyAppRemoval = preventUninstall
      }
      #endif
      return true
    }

    AsyncFunction("stopStrictSession") { () -> Bool in
      let nowMs = Int64(Date().timeIntervalSince1970 * 1000)
      let lockedUntil = self.sharedDefaults.object(forKey: kStrictUntilKey) as? Int64 ?? 0
      guard nowMs >= lockedUntil else { return false }
      self.sharedDefaults.set(Int64(0), forKey: kStrictUntilKey)
      #if canImport(ManagedSettings)
      if #available(iOS 16.0, *) {
        let store = ManagedSettingsStore()
        store.application.denyAppRemoval = false
        store.shield.applications = nil
        store.shield.applicationCategories = nil
      }
      #endif
      return true
    }

    AsyncFunction("isStrictSessionLocked") { () -> Bool in
      let nowMs = Int64(Date().timeIntervalSince1970 * 1000)
      let lockedUntil = self.sharedDefaults.object(forKey: kStrictUntilKey) as? Int64 ?? 0
      return nowMs < lockedUntil
    }
  }

  private func applyManagedSettingsShields(payloadJson: String) {
    #if canImport(FamilyControls) && canImport(ManagedSettings)
    guard #available(iOS 16.0, *) else { return }
    guard let data = payloadJson.data(using: .utf8),
          let parsed = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
      return
    }
    let blockedCount = (parsed["blockedPackages"] as? [String])?.count ?? 0
    let store = ManagedSettingsStore()

    if blockedCount == 0 {
      store.shield.applications = nil
      store.shield.applicationCategories = nil
      return
    }

    if let selectionData = sharedDefaults.data(forKey: kSelectionDataKey),
       let selection = try? JSONDecoder().decode(FamilyActivitySelection.self, from: selectionData) {
      store.shield.applications = selection.applicationTokens.isEmpty ? nil : selection.applicationTokens
      if !selection.categoryTokens.isEmpty {
        store.shield.applicationCategories = .specific(selection.categoryTokens)
      }
    }
    #endif
  }
}

#if canImport(FamilyControls)
@available(iOS 16.0, *)
private struct KairoFamilyPickerContainer: View {
  let defaults: UserDefaults
  @Environment(\.dismiss) private var dismiss
  @State private var selection = FamilyActivitySelection()

  var body: some View {
    NavigationView {
      FamilyActivityPicker(selection: $selection)
        .navigationTitle("Select Apps to Guard")
        .toolbar {
          ToolbarItem(placement: .confirmationAction) {
            Button("Save") {
              if let encoded = try? JSONEncoder().encode(selection) {
                defaults.set(encoded, forKey: kSelectionDataKey)
              }
              dismiss()
            }
          }
          ToolbarItem(placement: .cancellationAction) {
            Button("Cancel") { dismiss() }
          }
        }
    }
    .onAppear {
      if let data = defaults.data(forKey: kSelectionDataKey),
         let decoded = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) {
        selection = decoded
      }
    }
  }
}
#endif
