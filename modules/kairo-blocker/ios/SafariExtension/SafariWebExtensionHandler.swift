import Foundation
import SafariServices

private let kAppGroupId = "group.app.kairo.focus"
private let kRulesKey = "kairo_rules_json"

/**
 * Native Safari Web Extension bridge that returns Kairo's live JSON blocking rules
 * from the shared iOS App Group (`group.app.kairo.focus`) to Mobile Safari.
 */
class KairoSafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
  func beginRequest(with context: NSExtensionContext) {
    let defaults = UserDefaults(suiteName: kAppGroupId) ?? UserDefaults.standard
    var parsedRules: Any = [:]

    if let raw = defaults.string(forKey: kRulesKey),
       let data = raw.data(using: .utf8),
       let obj = try? JSONSerialization.jsonObject(with: data) {
      parsedRules = obj
    }

    let response = NSExtensionItem()
    response.userInfo = [
      SFExtensionMessageKey: [
        "rules": parsedRules
      ]
    ]
    context.completeRequest(returningItems: [response], completionHandler: nil)
  }
}
