# Kairo — Open-Source Focus Timer, App Blocker & Anti-Doomscroll Shield

**Kairo** (from Greek *Kairos* — meaningful, intentional time) is a 100% free, open-source, privacy-first digital wellbeing app for **Android** and **iOS**.

Every feature normally locked behind subscriptions — **Strict Mode (no-loophole lock), Shorts & Reels blocking, YouTube Study Mode, Distraction-Free Focus Browser, Mindful Pause, unlimited Smart Schedules, Sleep Mode, Blocked App Alert Audio, offline Focus Soundscapes, and all 6 Themes** — is free forever, 100% on-device, zero-tracker, and free of Firebase / Google Play Services.

---

## Download & Install (Android)

<p>
  <a href="https://sarveshhase.github.io/Kairo/">
    <img src="https://img.shields.io/badge/F--Droid-Add%20Official%20Repo-F05A36?style=for-the-badge&logo=fdroid&logoColor=white" alt="Add Kairo F-Droid Repo" />
  </a>
  <a href="https://github.com/SarveshHase/Kairo/releases/latest">
    <img src="https://img.shields.io/badge/GitHub%20Releases-Download%20APK-1C1C18?style=for-the-badge&logo=github&logoColor=white" alt="Download APK from GitHub Releases" />
  </a>
  <a href="https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/https://github.com/SarveshHase/Kairo">
    <img src="https://img.shields.io/badge/Obtainium-Auto--Update-34C77B?style=for-the-badge&logo=android&logoColor=white" alt="Install with Obtainium" />
  </a>
  <a href="https://buymeacoffee.com/sarveshhase">
    <img src="https://img.shields.io/badge/Buy%20Me%20a%20Coffee-Support%20Kairo-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=140906" alt="Buy Me a Coffee" />
  </a>
</p>

- **F-Droid / Droid-ify / Neo Store (auto-updates):** Open [Kairo F-Droid Repo](https://sarveshhase.github.io/Kairo/) on your phone and tap **Add to F-Droid** (or scan the QR code).
- **Obtainium (auto-updates from GitHub Releases):** Tap the **Obtainium** badge above or add `https://github.com/SarveshHase/Kairo`.
- **Direct APK:** Grab `Kairo-v*-arm64-v8a.apk` (most modern phones) or `Kairo-v*-armeabi-v7a.apk` (older 32-bit phones) from [GitHub Releases](https://github.com/SarveshHase/Kairo/releases/latest).

---

## Screenshots

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/01-today.png" alt="Today Dashboard" width="240" /><br />
      <b>1. Today Dashboard</b><br />
      <sub>Focus score, daily goal & live shields</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/02-focus-timer.png" alt="Focus Timer" width="240" /><br />
      <b>2. Focus Timer</b><br />
      <sub>Pomodoro, custom timer & stopwatch</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/03-apps-and-limits.png" alt="Apps & Daily Limits" width="240" /><br />
      <b>3. Apps &amp; Daily Limits</b><br />
      <sub>Per-app blocks, daily caps &amp; pause</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/04-short-form-blocker.png" alt="Short-Form Feed Blocker" width="240" /><br />
      <b>4. Short-Form Shield &amp; Browser</b><br />
      <sub>Shorts, Reels, TikTok, Reddit &amp; X</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/05-mindful-pause-strict-mode.png" alt="Mindful Pause & Strict Mode" width="240" /><br />
      <b>5. Mindful Pause &amp; Strict Mode</b><br />
      <sub>Breathing gate &amp; anti-uninstall lock</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/06-sounds-and-alerts.png" alt="Blocked App Alerts & Sounds" width="240" /><br />
      <b>6. Alerts &amp; Focus Sounds</b><br />
      <sub>Meme/custom alerts &amp; ambient loops</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/07-schedules-sleep-mode.png" alt="Sleep Mode & Smart Schedules" width="240" /><br />
      <b>7. Schedules &amp; Sleep Mode</b><br />
      <sub>Bedtime locks &amp; recurring blocks</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/08-insights.png" alt="Local Usage Insights" width="240" /><br />
      <b>8. Local Insights</b><br />
      <sub>7-day focus vs. screen time &amp; JSON export</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/09-settings-themes.png" alt="Themes & Settings" width="240" /><br />
      <b>9. Themes &amp; Settings</b><br />
      <sub>6 unlocked palettes synced to overlays</sub>
    </td>
  </tr>
</table>

---

## Features (All Free & Open Source)

| Feature | Android | iOS |
|---|---|---|
| **Focus Timer** (Pomodoro, Custom Timer, Stopwatch, Reboot-Persistent, Session Tags) | Full | Full |
| **App Blocker & Daily Limits** | UPI-Safe `UsageStatsManager` (no Accessibility needed) | `FamilyControls` + `ManagedSettings` |
| **Short-Form Feed Blocker** (YouTube Shorts, Instagram Reels, TikTok, Spotlight, Reddit, X) | Scoped `AccessibilityService` + Native Focus Browser | Built-in Focus Browser + Safari Web Extension |
| **YouTube Study Mode** (Channel Whitelist, Block Home/Shorts/Comments/Recommendations & Miniplayer) | Native in-app + Focus Browser | Built-in Focus Browser + Safari Web Extension |
| **Distraction-Free Focus Browser** (Full-screen mode, search bar, live CSS/JS feed filters) | Native `WebView` Activity | In-app `WKWebView` |
| **Strict Mode (No-Loophole Lock)** (Anti-uninstall, block settings tampering) | `DeviceAdminReceiver` + `AccessibilityService` | `ManagedSettings` (`denyAppRemoval`) |
| **Mindful Pause Overlay** (Breathing countdown + reflection prompt) | System Overlay (`SYSTEM_ALERT_WINDOW`) | In-App Mindful Pause + Shield |
| **Blocked App Alert Audio & Offline Focus Soundscapes** (Meme alerts, custom MP3/WAV/M4A upload, Rain, Ocean, Forest, Brown Noise, Alpha 10 Hz) | Native looping alert audio + `expo-audio` | `expo-audio` |
| **Smart Schedules & Sleep Mode** (Recurring blocks + Auto Amber Night Theme) | Full (reboot-persistent) | Full (`DeviceActivityMonitor`) |
| **Themes** (Ember Carbon, Kairo Deep, Nordic Slate, Pine Ink, Paper Daylight, Amber Night) | All 6 Free (synced to native overlays) | All 6 Free |
| **Analytics & Open Data Export** (7-day charts, focus score, streaks, JSON export) | 100% Local SQLite | 100% Local SQLite |
| **100% FOSS & Privacy-First** (Zero Firebase, zero Google Play Services, zero trackers) | Native `AlarmManager` + `NotificationManager` | Native `UNUserNotificationCenter` |

> **Why is iOS Shorts/Reels blocking handled via Focus Browser & Safari Extension?**
> Apple's iOS sandbox prohibits third-party apps from inspecting UI elements inside other native apps (a platform restriction shared by every iOS blocker). Kairo pairs Apple's Screen Time API (`FamilyControls`/`ManagedSettings`/`DeviceActivity`) with a built-in distraction-free Focus Browser and a bundled Safari Web Extension (`modules/kairo-blocker/ios/SafariExtension/`).

---

## Architecture

```
.
├── src/
│   ├── app/                      # Expo Router screens
│   │   ├── _layout.tsx           # Root Theme + Store hydration + Navigation
│   │   ├── settings.tsx          # Themes, Daily Focus Target, Witty Nudges, Shield Controls
│   │   ├── browser.tsx           # Cross-platform Focus Browser (iOS/Web)
│   │   └── (tabs)/
│   │       ├── index.tsx         # Today Dashboard (Focus Score, Protections, App Limits)
│   │       ├── focus.tsx         # Focus Timer (Pomodoro/Timer/Stopwatch + Sound Controls)
│   │       ├── blocker.tsx       # App Limits, Short-Form Feeds, YT Study Mode, Mindful Pause, Strict Mode
│   │       ├── sounds.tsx        # Blocked App Alert Audio (Meme + Custom) & Focus Soundscapes
│   │       ├── schedules.tsx     # Sleep Mode & Recurring Smart Schedules
│   │       └── analytics.tsx     # 7-Day Focus vs. Screen Time Charts, Streaks & JSON Export
│   ├── components/               # Reusable UI, ProgressRing, MindfulPauseModal, SoundMixerModal
│   ├── services/                 # Rules Engine, Web Shield Engine, SQLite Storage, Audio & Notifications
│   ├── store/                    # Zustand state + auto persistence + native shield sync
│   └── theme/                    # 6 free themes (Ember Carbon default) + Sleep Mode Amber theme
├── modules/kairo-blocker/        # Local Expo Native Module (Kotlin + Swift, 100% FOSS)
│   ├── app.plugin.js             # Expo Config Plugin (AndroidManifest, XML, raw audio, iOS App Groups)
│   ├── src/index.ts              # Typed JS bridge with graceful fallback
│   ├── android/                  # UsageStats Monitor, Scoped Accessibility, Overlay, Focus Browser, Local Notifications, DeviceAdmin
│   └── ios/                      # Swift FamilyControls/ManagedSettings, UNUserNotificationCenter & Safari Extension
├── fastlane/metadata/android/    # F-Droid & IzzyOnDroid store listing metadata & screenshots
├── docs/fdroid/                  # Ready-to-submit F-Droid build recipe (app.kairo.focus.yml)
└── tests/                        # Bun unit tests for rules engine & web shield engine
```

---

## Getting Started

### Prerequisites
- [Bun](https://bun.sh) (or Node.js 22+)
- For **Android native builds**: Android SDK (`ANDROID_HOME`) + JDK 21 (or GitHub Actions)
- For **iOS native builds**: macOS with Xcode 16+ (or GitHub Actions)

### 1. Install & Preview UI (Web)
```bash
bun install
bun run web
```

### 2. Build Android APK Locally
```bash
# Generate native android/ project via Expo CNG
bunx expo prebuild --platform android --clean

# Build & install on connected Android device/emulator
bun run android
```

### 3. Automated Cloud Builds (GitHub Actions)
- **Every push to `main`** builds a release APK in `.github/workflows/android-apk.yml`.
- **Every `v*` git tag** (e.g. `v1.0.0`) builds a universal signed APK (`arm64-v8a` + `armeabi-v7a`) and publishes a GitHub Release via `.github/workflows/release-apk.yml`.

### 4. Verification Commands
```bash
bun run typecheck   # TypeScript strict check
bun test            # Rules & Web Shield unit tests
bun run lint        # Expo ESLint check
```

---

## Contributing

Contributions of all kinds — bug fixes, native Android/iOS improvements, translations, tests, and docs — are welcome!

- Read [CONTRIBUTING.md](./CONTRIBUTING.md) for local setup, architecture notes, and PR checks.
- Browse open [`good first issue`](https://github.com/SarveshHase/Kairo/labels/good%20first%20issue) tickets or start a conversation in [GitHub Discussions](https://github.com/SarveshHase/Kairo/discussions).
- Please follow our [Code of Conduct](./CODE_OF_CONDUCT.md) and review [SECURITY.md](./SECURITY.md) for vulnerability reports.

## Support Kairo

Kairo is and will always remain **100% free, open-source, and ad-free**. If it helps you reclaim your focus, you can optionally support ongoing development here:

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-sarveshhase-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=140906)](https://buymeacoffee.com/sarveshhase)

## License
Released under the **MIT License**. See [LICENSE](./LICENSE).
