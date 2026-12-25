import Foundation

#if canImport(ManagedSettings) && canImport(ManagedSettingsUI)
import ManagedSettings
import ManagedSettingsUI
import UIKit

/**
 * Custom Kairo Shield UI shown by iOS when the user taps a blocked app during a schedule,
 * Sleep Mode, or Focus Session.
 */
@available(iOS 16.0, *)
class KairoShieldConfigurationExtension: ShieldConfigurationDataSource {
  override func configuration(shielding application: Application) -> ShieldConfiguration {
    ShieldConfiguration(
      backgroundBlurStyle: .systemUltraThinMaterialDark,
      backgroundColor: UIColor(red: 0.071, green: 0.071, blue: 0.059, alpha: 0.96),
      title: ShieldConfiguration.Label(
        text: "Paused by Kairo",
        color: UIColor(red: 0.961, green: 0.953, blue: 0.933, alpha: 1.0)
      ),
      subtitle: ShieldConfiguration.Label(
        text: "Take a slow breath. Stay aligned with your focus session.",
        color: UIColor(red: 0.667, green: 0.651, blue: 0.612, alpha: 1.0)
      ),
      primaryButtonLabel: ShieldConfiguration.Label(
        text: "Return to focus",
        color: UIColor(red: 0.078, green: 0.035, blue: 0.024, alpha: 1.0)
      ),
      primaryButtonBackgroundColor: UIColor(red: 0.941, green: 0.353, blue: 0.212, alpha: 1.0)
    )
  }
}
#endif
