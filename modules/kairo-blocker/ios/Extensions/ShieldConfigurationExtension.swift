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
      backgroundColor: UIColor(red: 0.04, green: 0.05, blue: 0.07, alpha: 0.96),
      title: ShieldConfiguration.Label(
        text: "Shielded by Kairo",
        color: .white
      ),
      subtitle: ShieldConfiguration.Label(
        text: "Take a slow breath. Stay aligned with your focus session.",
        color: UIColor(red: 0.66, green: 0.70, blue: 0.78, alpha: 1.0)
      ),
      primaryButtonLabel: ShieldConfiguration.Label(
        text: "Return to Focus",
        color: .white
      ),
      primaryButtonBackgroundColor: UIColor(red: 0.49, green: 0.42, blue: 1.0, alpha: 1.0)
    )
  }
}
#endif
