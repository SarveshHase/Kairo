# Kairo — Open-Source Focus Timer, App Blocker & Anti-Doomscroll Shield

**Kairo** (from Greek *Kairos* — meaningful, intentional time) is a 100% free, open-source, cross-platform digital wellbeing app for **Android** and **iOS**.

Every feature normally locked behind subscriptions — **Strict Mode (no-loophole lock), Shorts & Reels blocking, YouTube Study Mode, Mindful Pause, unlimited Smart Schedules, Sleep Mode, offline Focus Soundscapes, and all Themes** — is free forever, local-first, and ad-free.

---

## Features (All Free & Open Source)

| Feature | Android | iOS |
|---|---|---|
| **Focus Studio** (Pomodoro, Custom Timer, Stopwatch, Unlimited Sessions, Tags) | Full | Full |
| **Offline Focus Soundscapes** (Rain, Brown Noise, White Noise, Forest Wind, Alpha 10 Hz) | Full (`expo-audio` local synth) | Full (`expo-audio` local synth) |
| **App Blocker & Daily Limits** | Full (`AccessibilityService` + `UsageStatsManager`) | Full (`FamilyControls` + `ManagedSettings`) |
| **Short-Form Feed Blocker** (YouTube Shorts, Instagram Reels, TikTok, Spotlight) | Native in-app (`AccessibilityService`) | Safari Web Extension + full-app shield |
| **YouTube Study Mode** (Block Home/Shorts/Comments + Channel Whitelist) | Native in-app | Safari Web Extension |
| **Strict Mode (No-Loophole Lock)** (Anti-uninstall, block settings tampering) | `DeviceAdminReceiver` + `AccessibilityService` | `ManagedSettings` (`denyAppRemoval`) |
| **Mindful Pause Overlay** (Breathing countdown + reflection prompt) | System Overlay (`SYSTEM_ALERT_WINDOW`) | Custom `ShieldConfiguration` + In-App |
| **Smart Schedules & Sleep Mode** (Recurring rules + Auto Amber Night Theme) | Full | Full (`DeviceActivityMonitor`) |
| **Themes** (Obsidian AMOLED, Midnight Indigo, Matcha Calm, Dawn Paper, Amber Night) | All 5 Free | All 5 Free |
| **Analytics & Open Data Export** (7-day charts, focus score, streaks, JSON export) | 100% Local | 100% Local |

> **Why is iOS Shorts/Reels blocking handled via Safari Extension?**
> Apple's iOS sandbox prohibits third-party apps from inspecting UI elements inside other native apps (a platform restriction shared by every iOS blocker). Kairo combines Apple's native Screen Time API (`FamilyControls`/`ManagedSettings`/`DeviceActivity`) for app-level shields & schedules with a bundled Safari Web Extension (`modules/kairo-blocker/ios/Extensions/SafariShortsBlocker`) for mobile web Shorts/Reels blocking.

---

## Architecture

```
.
├── src/
│   ├── app/                    # Expo Router screens
│   │   ├── _layout.tsx         # Root Theme + Store hydration + Navigation
│   │   ├── settings.tsx        # Theme Gallery, Daily Goal, Reset/About modal
│   │   └── (tabs)/
│   │       ├── index.tsx       # Today Dashboard (Focus Score, Streak, Quick Block)
│   │       ├── focus.tsx       # Focus Studio (Pomodoro/Timer/Stopwatch + Sound Mixer)
│   │       ├── blocker.tsx     # App Limits, Shorts/Reels Shield, YT Study Mode, Strict Mode
│   │       ├── schedules.tsx   # Smart Schedules & Sleep Mode
│   │       └── analytics.tsx   # 7-Day SVG Charts, Breakdown, JSON Export
│   ├── components/             # Reusable UI, ProgressRing, MindfulPauseModal, SoundMixerModal
│   ├── services/               # Rules Engine, SQLite/Web Storage, Offline Ambient Audio Synth
│   ├── store/                  # Zustand state + auto persistence + native rule sync
│   └── theme/                  # 5 free themes + automatic Sleep Mode Amber theme
├── modules/kairo-blocker/      # Local Expo Native Module (Kotlin + Swift)
│   ├── app.plugin.js           # Expo Config Plugin (AndroidManifest, XML, iOS App Groups)
│   ├── src/index.ts            # Strongly typed JS bridge with graceful preview fallback
│   ├── android/                # Kotlin AccessibilityService, Overlay, UsageStats, DeviceAdmin
│   └── ios/                    # Swift FamilyControls/ManagedSettings + iOS Extensions
└── tests/                      # Bun unit tests for core domain & scheduling logic
```

---

## Getting Started

### Prerequisites
- [Bun](https://bun.sh) (or Node.js 22+)
- For **Android native builds**: Android SDK (`ANDROID_HOME`) + JDK 17/21, or **EAS Build**
- For **iOS native builds**: macOS with Xcode 16+, or **EAS Build**

### 1. Install & Preview UI Immediately (Web)
```bash
bun install
bun run web
```

### 2. Run Development Build (Android / iOS)
Because Kairo includes custom native OS-blocking modules (`modules/kairo-blocker`), run it as an **Expo Development Build** (not Expo Go):

```bash
# Generate native android/ and ios/ projects via Expo CNG
bunx expo prebuild

# Build & run on connected Android device/emulator
bun run android

# Build & run on iOS (requires macOS + Xcode)
bun run ios
```

### 3. Cloud Builds from Linux (EAS Build)
```bash
bunx eas-cli build --platform android --profile development
bunx eas-cli build --platform ios --profile development
```

### 4. Enabling Apple Family Controls Entitlement (iOS Production)
1. Request the `Family Controls (Distribution)` entitlement from Apple Developer Portal for bundle ID `app.kairo.focus`.
2. Set `KAIRO_ENABLE_FAMILY_CONTROLS=1` before running `expo prebuild` or EAS Build so `modules/kairo-blocker/app.plugin.js` adds `com.apple.developer.family-controls` to the entitlements plist.
3. Attach the Swift extension templates in `modules/kairo-blocker/ios/Extensions/` to your Xcode extension targets sharing App Group `group.app.kairo.focus`.

---

## Verification Commands
```bash
bun run typecheck   # TypeScript strict check
bun test            # Domain & rules engine unit tests
bun run lint        # Expo ESLint check
```

## License
Released under the **MIT License**. See [LICENSE](./LICENSE).
