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
      backgroundColor: UIColor(red: 0.043, green: 0.063, blue: 0.102, alpha: 0.96),
      title: ShieldConfiguration.Label(
        text: "Paused by Kairo",
        color: UIColor(red: 0.933, green: 0.949, blue: 0.969, alpha: 1.0)
      ),
      subtitle: ShieldConfiguration.Label(
        text: "Take a slow breath. Stay aligned with your focus session.",
        color: UIColor(red: 0.608, green: 0.655, blue: 0.737, alpha: 1.0)
      ),
      primaryButtonLabel: ShieldConfiguration.Label(
        text: "Return to focus",
        color: UIColor(red: 0.016, green: 0.102, blue: 0.086, alpha: 1.0)
      ),
      primaryButtonBackgroundColor: UIColor(red: 0.094, green: 0.769, blue: 0.659, alpha: 1.0)
    )
  }
}
#endif
