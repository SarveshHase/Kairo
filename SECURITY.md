# Security Policy

## Privacy & Permission Design

Kairo is designed to keep **100% of user data on-device** with zero analytics, zero ad SDKs, and zero remote telemetry:

- **Usage Access (`PACKAGE_USAGE_STATS`):** Powers core app blocking, daily limits, schedules, Sleep Mode, and local Insights without requiring Accessibility Service.
- **Display Overlay (`SYSTEM_ALERT_WINDOW`):** Renders the Mindful Pause and blocked-app shield overlays.
- **Accessibility Service (optional):** User-enabled and strictly scoped via `android:packageNames` to 6 social media apps solely for in-app Shorts/Reels filtering and YouTube Study Mode. Kairo does not read passwords, notifications, banking/UPI apps, or keystrokes.
- **Device Admin (optional):** Used only for Strict Mode anti-uninstall protection while a user-initiated lock is active.

## Supported Versions

Security fixes are applied to the latest release on `main`.

| Version | Supported |
| --- | --- |
| Latest (`v1.x`) | Yes |
| Older pre-releases | No |

## Reporting a Vulnerability

If you discover a security or privacy issue (for example, an unintended permission scope, WebView/JS injection issue, overlay bypass, or local data leak):

1. **Please do not disclose it publicly** in a regular GitHub issue before maintainers can review and patch it.
2. Use GitHub's **Private Vulnerability Reporting** (**Security → Advisories → Report a vulnerability**) on `https://github.com/SarveshHase/Kairo/security/advisories/new`.
3. Include:
   - Affected Kairo version and platform (Android / iOS + OS version)
   - Clear reproduction steps or proof of concept
   - Expected impact and any suggested mitigation

We aim to acknowledge reports within **72 hours** and ship fixes promptly with credit (unless you prefer to remain anonymous).
