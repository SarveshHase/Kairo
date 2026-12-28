# Contributing to Kairo

Thank you for your interest in contributing to **Kairo**! Whether you're fixing a bug, improving Android/iOS native blocking, adding translations, writing tests, or polishing the UI, every contribution is welcome.

---

## Core Principles

Before opening a PR, please keep Kairo's non-negotiable rules in mind:

1. **100% FOSS & Zero Trackers:** Do **not** add Firebase, Google Play Services (`com.google.android.gms`), ad SDKs, telemetry, or proprietary analytics. Kairo must remain cleanly buildable for F-Droid.
2. **All Features Free Forever:** No paywalls, license checks, or cloud-account gates.
3. **Expo Continuous Native Generation (CNG):** Do **not** commit generated `android/` or `ios/` folders. Native permissions, services, and resources live in `app.json` and `modules/kairo-blocker/`.
4. **Mobile-First & Cross-Platform:** Keep UI accessible, clean, and compatible across Android, iOS, and Web preview.

---

## Getting Started Locally

### Prerequisites
- [Bun](https://bun.sh) (preferred package manager; `bun.lock` is the source of truth)
- Node.js 22+ (avoid Node 27 alpha with Expo prebuild)
- For Android native builds: JDK 21 + Android SDK (`ANDROID_HOME`)
- For iOS native builds: macOS + Xcode 16+

### 1. Fork & Clone
```bash
git clone https://github.com/<your-username>/Kairo.git
cd Kairo
bun install
```

### 2. Run & Preview
```bash
# Instant web UI preview (fastest for UI/store/rules work)
bun run web

# Generate native android/ project & run on connected Android device/emulator
bunx expo prebuild --platform android --clean
bun run android
```

---

## Project Layout

- `src/app/` — Expo Router screens (`(tabs)/`, `settings.tsx`, `browser.tsx`)
- `src/components/` — Reusable UI primitives, `ProgressRing`, `MindfulPauseModal`, `SoundMixerModal`
- `src/services/` — Rules engine, Web Shield engine, SQLite/Web storage, ambient audio, FOSS notifications
- `src/store/` — Zustand state (`useKairoStore.ts`) + native shield synchronization
- `src/theme/` — 6 unlocked color palettes (default: Ember Carbon)
- `modules/kairo-blocker/` — Local Expo native module:
  - `android/` — Kotlin `UsageStatsManager` monitor, scoped `AccessibilityService`, system overlay, native Focus Browser, `AlarmManager` local notifications, `DeviceAdminReceiver`
  - `ios/` — Swift `FamilyControls` / `ManagedSettings`, `UNUserNotificationCenter`, and Safari Web Extension
  - `app.plugin.js` — Expo config plugin wiring manifests, XML configs, raw alert audio, and R8/packaging flags
- `tests/` — Bun unit tests (`rulesEngine.test.ts`, `webShieldEngine.test.ts`)

---

## Adding Dependencies

Always use Expo's version-aware installer so packages stay compatible with the current Expo SDK:
```bash
bunx expo install <package-name>
```
Check that any new Android native dependency introduces **zero** `com.google.firebase` or `com.google.android.gms` artifacts.

---

## Verification Before Submitting a PR

Every pull request must pass all checks locally (and passes `Kairo CI` on GitHub Actions):

```bash
bun run typecheck   # TypeScript strict check (tsc --noEmit)
bun test            # Unit tests
bun run lint        # Expo ESLint check
```

If you changed `app.json` or `modules/kairo-blocker/`, also verify config introspection:
```bash
bunx expo config --type introspect > /dev/null
```

---

## Pull Request Process

1. Create a focused branch from `main` (e.g. `fix/youtube-study-whitelist` or `feat/hindi-translation`).
2. Keep commits clean and scoped to one change.
3. Fill out the PR template checklist and attach before/after screenshots for UI changes.
4. For large architectural changes, open an Issue or Discussion first so we can align on the design.

---

## Looking for Ideas?

Check open issues labeled `good first issue` or `help wanted` — great starting points include:
- Translations / i18n support
- Android home-screen widgets
- Additional unit tests for rules, schedules, and web shields
- iOS Safari Web Extension packaging & Screen Time polish
- Accessibility (TalkBack / VoiceOver) improvements
