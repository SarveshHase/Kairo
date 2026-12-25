import { create } from 'zustand';
import { KairoBlocker, type InstalledAppInfo } from '@kairo/blocker';
import {
  buildNativeBlockerPayload,
  isSleepModeCurrentlyActive,
  toDateKey,
} from '@/services/rulesEngine';
import { KAIRO_THEMES } from '@/theme/themes';
import { kairoStorage } from '@/services/storage';
import type {
  ActiveTimerState,
  AppBlockRule,
  AppCategory,
  BlockSoundConfig,
  DailyUsagePoint,
  FocusMode,
  FocusSessionRecord,
  MindfulPauseConfig,
  NativePermissionsStatus,
  ScheduleRule,
  ShortFormRules,
  SleepModeConfig,
  SoundTrackId,
  SoundTrackState,
  StrictModeConfig,
  ThemeId,
  WittyNudgesConfig,
  YoutubeStudyMode,
} from '@/types/kairo';
import { syncWittyNudgeSchedules } from '@/services/wittyNotifications';

const STORAGE_KEY = 'kairo_state_v2';

function buildSeedHistory(): DailyUsagePoint[] {
  const points: DailyUsagePoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    points.push({
      date: toDateKey(d),
      screenMinutes: 0,
      focusMinutes: 0,
      pickups: 0,
      shortsBlocked: 0,
    });
  }
  return points;
}

export const DEFAULT_APPS: AppBlockRule[] = [
  {
    id: 'app-instagram',
    packageName: 'com.instagram.android',
    displayName: 'Instagram',
    category: 'social',
    dailyLimitMinutes: 0,
    usedMinutesToday: 0,
    isBlocked: false,
    enableMindfulPause: false,
  },
  {
    id: 'app-youtube',
    packageName: 'com.google.android.youtube',
    displayName: 'YouTube',
    category: 'video',
    dailyLimitMinutes: 0,
    usedMinutesToday: 0,
    isBlocked: false,
    enableMindfulPause: false,
  },
  {
    id: 'app-tiktok',
    packageName: 'com.zhiliaoapp.musically',
    displayName: 'TikTok',
    category: 'video',
    dailyLimitMinutes: 0,
    usedMinutesToday: 0,
    isBlocked: false,
    enableMindfulPause: false,
  },
  {
    id: 'app-x',
    packageName: 'com.twitter.android',
    displayName: 'X (Twitter)',
    category: 'social',
    dailyLimitMinutes: 0,
    usedMinutesToday: 0,
    isBlocked: false,
    enableMindfulPause: false,
  },
  {
    id: 'app-reddit',
    packageName: 'com.reddit.frontpage',
    displayName: 'Reddit',
    category: 'social',
    dailyLimitMinutes: 0,
    usedMinutesToday: 0,
    isBlocked: false,
    enableMindfulPause: false,
  },
  {
    id: 'app-snapchat',
    packageName: 'com.snapchat.android',
    displayName: 'Snapchat',
    category: 'messaging',
    dailyLimitMinutes: 0,
    usedMinutesToday: 0,
    isBlocked: false,
    enableMindfulPause: false,
  },
];

export const DEFAULT_SCHEDULES: ScheduleRule[] = [
  {
    id: 'sched-morning-deep',
    name: 'Morning Deep Work',
    days: [1, 2, 3, 4, 5],
    startMinutes: 8 * 60 + 30,
    endMinutes: 12 * 60,
    enabled: false,
    strictMode: false,
    blockedAppIds: ['app-instagram', 'app-tiktok', 'app-x', 'app-reddit'],
  },
  {
    id: 'sched-evening-study',
    name: 'Evening Study Block',
    days: [0, 1, 2, 3, 4, 5, 6],
    startMinutes: 18 * 60,
    endMinutes: 20 * 60 + 30,
    enabled: false,
    strictMode: false,
    blockedAppIds: ['app-instagram', 'app-youtube', 'app-tiktok', 'app-snapchat'],
  },
];

export const DEFAULT_SOUNDS: SoundTrackState[] = [
  {
    id: 'rain',
    label: 'Soft Rain',
    subtitle: 'Steady window rain & gentle droplets',
    enabled: true,
    volume: 0.7,
  },
  {
    id: 'forest',
    label: 'Forest & Birds',
    subtitle: 'Swaying treetop breeze & morning songbirds',
    enabled: false,
    volume: 0.6,
  },
  {
    id: 'whiteNoise',
    label: 'Ocean Waves',
    subtitle: 'Rhythmic coastal surf rolling ashore',
    enabled: false,
    volume: 0.55,
  },
  {
    id: 'brownNoise',
    label: 'Deep Brown Hum',
    subtitle: 'Warm low-frequency cabin rumble',
    enabled: false,
    volume: 0.55,
  },
  {
    id: 'binauralAlpha',
    label: 'Alpha Focus Pad',
    subtitle: 'Warm harmonic chords with 10 Hz binaural beat',
    enabled: false,
    volume: 0.5,
  },
];

export const FOCUS_TAGS = [
  'Deep Work',
  'Study',
  'Coding',
  'Exam Prep',
  'Reading',
  'Writing',
] as const;

interface PersistedSlice {
  themeId: ThemeId;
  themeMigratedToEmber?: boolean;
  dailyFocusGoalMinutes: number;
  apps: AppBlockRule[];
  shortForm: ShortFormRules;
  youtubeStudyMode: YoutubeStudyMode;
  mindfulPause: MindfulPauseConfig;
  strictMode: StrictModeConfig;
  schedules: ScheduleRule[];
  sleepMode: SleepModeConfig;
  sessions: FocusSessionRecord[];
  dailyHistory: DailyUsagePoint[];
  sounds: SoundTrackState[];
  blockSound: BlockSoundConfig;
  wittyNudges: WittyNudgesConfig;
  pomodoroWorkMinutes: number;
  pomodoroBreakMinutes: number;
  countdownMinutes: number;
  focusTag: string;
  activeTimer: ActiveTimerState | null;
}

interface KairoStore extends PersistedSlice {
  hydrated: boolean;
  isFocusSessionRunning: boolean;
  activeFocusMode: FocusMode;
  permissions: NativePermissionsStatus;
  installedApps: InstalledAppInfo[];

  // Hydration & native sync
  hydrate: () => Promise<void>;
  refreshPermissions: () => Promise<void>;
  syncNativeUsageStats: () => Promise<void>;
  loadInstalledApps: () => Promise<InstalledAppInfo[]>;
  syncToNative: () => Promise<void>;
  emergencyUnblockAll: () => Promise<void>;

  // Theme & preferences
  setTheme: (id: ThemeId) => void;
  setDailyFocusGoal: (minutes: number) => void;

  // App blocker
  toggleAppBlocked: (appId: string) => void;
  toggleAppMindfulPause: (appId: string) => void;
  setAppDailyLimit: (appId: string, minutes: number) => void;
  addCustomApp: (
    displayName: string,
    packageName: string,
    dailyLimitMinutes: number,
    category?: AppCategory,
    startBlocked?: boolean
  ) => void;
  removeApp: (appId: string) => void;

  // Short-form & YouTube Study Mode
  toggleShortForm: (key: keyof ShortFormRules) => void;
  updateYoutubeStudyMode: (patch: Partial<YoutubeStudyMode>) => void;
  addYoutubeWhitelistChannel: (channel: string) => void;
  removeYoutubeWhitelistChannel: (channel: string) => void;

  // Mindful pause & Strict mode
  updateMindfulPause: (patch: Partial<MindfulPauseConfig>) => void;
  updateStrictMode: (patch: Partial<StrictModeConfig>) => void;
  startStrictLock: (durationSeconds: number) => void;
  clearStrictLock: () => void;

  // Schedules & Sleep Mode
  toggleSchedule: (id: string) => void;
  toggleScheduleStrict: (id: string) => void;
  toggleScheduleApp: (scheduleId: string, appId: string) => void;
  addSchedule: (schedule: Omit<ScheduleRule, 'id'>) => void;
  deleteSchedule: (id: string) => void;
  updateSleepMode: (patch: Partial<SleepModeConfig>) => void;
  toggleSleepModeApp: (appId: string) => void;

  // Focus timer & sessions (persisted across app kills & phone reboots!)
  setFocusRunning: (running: boolean, mode?: FocusMode) => void;
  startTimerSession: (params: {
    mode: FocusMode;
    targetSeconds: number;
    tag: string;
    strictMode: boolean;
  }) => void;
  pauseTimerSession: () => void;
  resumeTimerSession: () => void;
  advanceToPomodoroBreak: (breakSeconds: number) => void;
  clearActiveTimer: () => void;
  setFocusConfig: (patch: {
    pomodoroWorkMinutes?: number;
    pomodoroBreakMinutes?: number;
    countdownMinutes?: number;
    focusTag?: string;
    activeFocusMode?: FocusMode;
  }) => void;
  recordFocusSession: (session: Omit<FocusSessionRecord, 'id'>) => void;
  incrementShortsBlocked: (count?: number) => void;

  // Ambient focus sounds & Block alert audio
  toggleSoundTrack: (id: SoundTrackId) => void;
  setSoundVolume: (id: SoundTrackId, volume: number) => void;
  updateBlockSound: (patch: Partial<BlockSoundConfig>) => void;

  // Witty notifications (Duolingo / Zomato style)
  updateWittyNudges: (patch: Partial<WittyNudgesConfig>) => void;

  // Data ownership
  exportDataJson: () => string;
  importDataJson: (rawJson: string) => { ok: boolean; error?: string };
  resetAllData: () => Promise<void>;
}

const initialPersistedState = (): PersistedSlice => ({
  themeId: 'ember',
  themeMigratedToEmber: true,
  dailyFocusGoalMinutes: 120,
  apps: DEFAULT_APPS,
  shortForm: {
    youtubeShorts: true,
    instagramReels: true,
    tiktok: false,
    snapchatSpotlight: false,
    redditFeed: false,
    xFeed: false,
  },
  youtubeStudyMode: {
    enabled: false,
    blockHomeFeed: true,
    blockComments: true,
    blockRecommendations: true,
    blockShorts: true,
    whitelistedChannels: ['3Blue1Brown', 'MIT OpenCourseWare', 'Fireship', 'Khan Academy'],
  },
  mindfulPause: {
    enabled: true,
    durationSeconds: 10,
    breathingPrompt: true,
    customMessage: 'Take a slow breath. Is opening this worth your Kairos?',
    breakReminderIntervalMinutes: 30,
  },
  strictMode: {
    enabled: false,
    preventUninstall: true,
    blockDeviceSettings: true,
    allowEmergencyBreak: false,
    emergencyCooldownSeconds: 120,
    activeUntilTimestamp: null,
  },
  schedules: DEFAULT_SCHEDULES,
  sleepMode: {
    enabled: false,
    bedtimeMinutes: 23 * 60,
    wakeMinutes: 7 * 60,
    autoAmberTheme: true,
    strictLock: false,
    windDownMinutes: 30,
    blockedAppIds: ['app-instagram', 'app-youtube', 'app-tiktok', 'app-x', 'app-reddit'],
  },
  sessions: [],
  dailyHistory: buildSeedHistory(),
  sounds: DEFAULT_SOUNDS,
  blockSound: {
    enabled: true,
    soundId: 'stopGetHelp',
    loop: true,
  },
  wittyNudges: {
    enabled: true,
    tone: 'playful',
  },
  pomodoroWorkMinutes: 25,
  pomodoroBreakMinutes: 5,
  countdownMinutes: 45,
  focusTag: 'Deep Work',
  activeTimer: null,
});

function pickPersisted(state: KairoStore): PersistedSlice {
  return {
    themeId: state.themeId,
    themeMigratedToEmber: state.themeMigratedToEmber,
    dailyFocusGoalMinutes: state.dailyFocusGoalMinutes,
    apps: state.apps,
    shortForm: state.shortForm,
    youtubeStudyMode: state.youtubeStudyMode,
    mindfulPause: state.mindfulPause,
    strictMode: state.strictMode,
    schedules: state.schedules,
    sleepMode: state.sleepMode,
    sessions: state.sessions,
    dailyHistory: state.dailyHistory,
    sounds: state.sounds,
    blockSound: state.blockSound,
    wittyNudges: state.wittyNudges,
    pomodoroWorkMinutes: state.pomodoroWorkMinutes,
    pomodoroBreakMinutes: state.pomodoroBreakMinutes,
    countdownMinutes: state.countdownMinutes,
    focusTag: state.focusTag,
    activeTimer: state.activeTimer,
  };
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;

function persistAndSyncNow(get: () => KairoStore) {
  // Immediately push rules to native Android/iOS blocker so switching apps reflects changes right away
  get().syncToNative().catch(() => {});

  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    const state = get();
    kairoStorage.setItem(STORAGE_KEY, JSON.stringify(pickPersisted(state))).catch(() => {});
  }, 100);
}

export const useKairoStore = create<KairoStore>((set, get) => ({
  ...initialPersistedState(),
  hydrated: false,
  isFocusSessionRunning: false,
  activeFocusMode: 'pomodoro',
  installedApps: [],
  permissions: {
    platform: 'web',
    accessibilityService: false,
    usageStats: false,
    overlayPermission: false,
    deviceAdmin: false,
    iosFamilyControls: false,
  },

  hydrate: async () => {
    try {
      const raw = await kairoStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedSlice>;
        const restoredTimer = parsed.activeTimer ?? null;
        const now = Date.now();
        let resumedRunning = false;
        let finalTimer = restoredTimer;

        if (restoredTimer && restoredTimer.isRunning && !restoredTimer.isPaused) {
          if (restoredTimer.mode === 'stopwatch') {
            resumedRunning = true;
          } else if (restoredTimer.endTimestampMs && restoredTimer.endTimestampMs > now) {
            resumedRunning = true;
          } else if (restoredTimer.endTimestampMs && restoredTimer.endTimestampMs <= now) {
            // Timer finished while phone was powered off or app was closed!
            finalTimer = null;
            resumedRunning = false;
          }
        }

        // Keep Focus Soundscapes strictly to genuine ambient tracks (with updated labels/descriptions)
        const savedSounds = parsed.sounds ?? [];
        const mergedSounds = DEFAULT_SOUNDS.map((def) => {
          const existing = savedSounds.find((s) => s.id === def.id);
          return existing
            ? { ...def, enabled: existing.enabled, volume: existing.volume }
            : def;
        });

        // Migrate deprecated Diwali / ambient block alert IDs to the new Stop-Meme default
        const validAlertIds = new Set([
          'stopGetHelp',
          'caughtIn4k',
          'emotionalDamage',
          'bonkFocus',
          'missionFailed',
          'roast',
          'custom',
          'none',
        ]);
        const rawBlockSound = parsed.blockSound;
        const migratedBlockSound: BlockSoundConfig = rawBlockSound
          ? {
              ...rawBlockSound,
              soundId: validAlertIds.has(rawBlockSound.soundId)
                ? rawBlockSound.soundId
                : 'stopGetHelp',
            }
          : { enabled: true, soundId: 'stopGetHelp', loop: true };

        // One-time migration: switch existing installs from old obsidian default to Ember Carbon orange theme
        const nextThemeId: ThemeId =
          !parsed.themeMigratedToEmber && (!parsed.themeId || parsed.themeId === 'obsidian')
            ? 'ember'
            : (parsed.themeId ?? 'ember');

        set((prev) => ({
          ...prev,
          ...parsed,
          themeId: nextThemeId,
          themeMigratedToEmber: true,
          sounds: mergedSounds,
          blockSound: migratedBlockSound,
          wittyNudges: parsed.wittyNudges ?? prev.wittyNudges,
          activeTimer: finalTimer,
          isFocusSessionRunning: resumedRunning && !(finalTimer?.isBreakPhase ?? false),
          activeFocusMode: finalTimer?.mode ?? prev.activeFocusMode,
          hydrated: true,
        }));

        // If a non-break focus session completed while the phone was powered off, credit it now!
        if (
          restoredTimer &&
          restoredTimer.isRunning &&
          !restoredTimer.isPaused &&
          restoredTimer.mode !== 'stopwatch' &&
          !restoredTimer.isBreakPhase &&
          restoredTimer.endTimestampMs &&
          restoredTimer.endTimestampMs <= now
        ) {
          get().recordFocusSession({
            mode: restoredTimer.mode,
            tag: restoredTimer.tag,
            startedAt: restoredTimer.startedAtMs,
            endedAt: restoredTimer.endTimestampMs,
            durationSeconds: restoredTimer.targetSeconds,
            completed: true,
            strictMode: restoredTimer.strictMode,
          });
          get().clearStrictLock();
        }
      } else {
        set({ hydrated: true });
      }
    } catch {
      set({ hydrated: true });
    }
    await get().refreshPermissions();
    await get().syncNativeUsageStats();
    await get().syncToNative();
    syncWittyNudgeSchedules(get().wittyNudges).catch(() => {});
  },

  refreshPermissions: async () => {
    const status = await KairoBlocker.getPermissionsStatus();
    set({ permissions: status });
  },

  syncNativeUsageStats: async () => {
    const todayKey = toDateKey(new Date());
    const nativeUsage = await KairoBlocker.getDailyUsageStats(todayKey);
    if (!nativeUsage) return;

    set((s) => {
      const nextApps = s.apps.map((app) => {
        const mins = nativeUsage.perAppMinutes[app.packageName];
        return typeof mins === 'number' ? { ...app, usedMinutesToday: mins } : app;
      });

      const idx = s.dailyHistory.findIndex((d) => d.date === todayKey);
      const nextHistory = [...s.dailyHistory];
      if (idx >= 0) {
        nextHistory[idx] = {
          ...nextHistory[idx],
          screenMinutes:
            nativeUsage.totalScreenMinutes > 0
              ? nativeUsage.totalScreenMinutes
              : nextHistory[idx].screenMinutes,
          pickups: nativeUsage.pickups > 0 ? nativeUsage.pickups : nextHistory[idx].pickups,
          shortsBlocked: Math.max(nextHistory[idx].shortsBlocked, nativeUsage.shortsBlocked),
        };
      } else {
        nextHistory.push({
          date: todayKey,
          screenMinutes: nativeUsage.totalScreenMinutes,
          focusMinutes: 0,
          pickups: nativeUsage.pickups,
          shortsBlocked: nativeUsage.shortsBlocked,
        });
      }

      return { apps: nextApps, dailyHistory: nextHistory.slice(-30) };
    });
  },

  loadInstalledApps: async () => {
    const list = await KairoBlocker.getInstalledApps();
    set({ installedApps: list });
    return list;
  },

  syncToNative: async () => {
    const s = get();
    const activeEndMs =
      s.activeTimer &&
      s.activeTimer.isRunning &&
      !s.activeTimer.isPaused &&
      !s.activeTimer.isBreakPhase
        ? s.activeTimer.endTimestampMs
        : null;
    const effectiveTheme =
      s.sleepMode.autoAmberTheme && isSleepModeCurrentlyActive(s.sleepMode)
        ? KAIRO_THEMES.amber
        : (KAIRO_THEMES[s.themeId] ?? KAIRO_THEMES.ember);

    const payload = buildNativeBlockerPayload({
      apps: s.apps,
      schedules: s.schedules,
      sleepMode: s.sleepMode,
      shortForm: s.shortForm,
      youtubeStudyMode: s.youtubeStudyMode,
      mindfulPause: s.mindfulPause,
      strictMode: s.strictMode,
      isFocusSessionRunning: s.isFocusSessionRunning,
      focusSessionUntilMs: activeEndMs,
      blockSound: s.blockSound,
      themeColors: {
        bg: effectiveTheme.colors.bg,
        surface: effectiveTheme.colors.surface,
        surfaceElevated: effectiveTheme.colors.surfaceElevated,
        border: effectiveTheme.colors.border,
        text: effectiveTheme.colors.text,
        textSecondary: effectiveTheme.colors.textSecondary,
        textMuted: effectiveTheme.colors.textMuted,
        accent: effectiveTheme.colors.accent,
        accentText: effectiveTheme.colors.accentText,
        secondaryAccent: effectiveTheme.colors.secondaryAccent,
        success: effectiveTheme.colors.success,
        danger: effectiveTheme.colors.danger,
        isDark: effectiveTheme.isDark,
      },
    });
    await KairoBlocker.syncBlockingRules(payload);
  },

  emergencyUnblockAll: async () => {
    const strictLocked = Boolean(
      get().strictMode.activeUntilTimestamp && get().strictMode.activeUntilTimestamp! > Date.now()
    );
    if (strictLocked) {
      // Never allow bypassing an active Strict Lock via emergency unblock!
      return;
    }
    set((s) => ({
      isFocusSessionRunning: false,
      activeTimer: null,
      sleepMode: { ...s.sleepMode, enabled: false },
      schedules: s.schedules.map((sc) => ({ ...sc, enabled: false })),
      apps: s.apps.map((a) => ({ ...a, isBlocked: false })),
    }));
    persistAndSyncNow(get);
  },

  setTheme: (themeId) => {
    set({ themeId });
    persistAndSyncNow(get);
  },

  setDailyFocusGoal: (dailyFocusGoalMinutes) => {
    set({ dailyFocusGoalMinutes: Math.max(15, Math.min(720, dailyFocusGoalMinutes)) });
    persistAndSyncNow(get);
  },

  toggleAppBlocked: (appId) => {
    set((s) => {
      const target = s.apps.find((a) => a.id === appId);
      const nextBlocked = target ? !target.isBlocked : false;
      return {
        apps: s.apps.map((a) => (a.id === appId ? { ...a, isBlocked: nextBlocked } : a)),
      };
    });
    persistAndSyncNow(get);
  },

  toggleAppMindfulPause: (appId) => {
    set((s) => ({
      apps: s.apps.map((a) =>
        a.id === appId ? { ...a, enableMindfulPause: !a.enableMindfulPause } : a
      ),
    }));
    persistAndSyncNow(get);
  },

  setAppDailyLimit: (appId, dailyLimitMinutes) => {
    set((s) => ({
      apps: s.apps.map((a) =>
        a.id === appId ? { ...a, dailyLimitMinutes: Math.max(0, dailyLimitMinutes) } : a
      ),
    }));
    persistAndSyncNow(get);
  },

  addCustomApp: (
    displayName,
    packageName,
    dailyLimitMinutes,
    category = 'other',
    startBlocked = false
  ) => {
    const cleanName = displayName.trim();
    const cleanPkg =
      packageName.trim() || `custom.${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    if (!cleanName) return;
    set((s) => {
      const existing = s.apps.find((a) => a.packageName === cleanPkg);
      if (existing) {
        if (startBlocked && !existing.isBlocked) {
          return {
            apps: s.apps.map((a) => (a.id === existing.id ? { ...a, isBlocked: true } : a)),
          };
        }
        return s;
      }
      const rule: AppBlockRule = {
        id: `app-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        packageName: cleanPkg,
        displayName: cleanName,
        category,
        dailyLimitMinutes: Math.max(0, dailyLimitMinutes),
        usedMinutesToday: 0,
        isBlocked: startBlocked,
        enableMindfulPause: false,
      };
      return { apps: [rule, ...s.apps] };
    });
    persistAndSyncNow(get);
  },

  removeApp: (appId) => {
    set((s) => ({
      apps: s.apps.filter((a) => a.id !== appId),
      sleepMode: {
        ...s.sleepMode,
        blockedAppIds: s.sleepMode.blockedAppIds.filter((id) => id !== appId),
      },
      schedules: s.schedules.map((sc) => ({
        ...sc,
        blockedAppIds: sc.blockedAppIds.filter((id) => id !== appId),
      })),
    }));
    persistAndSyncNow(get);
  },

  toggleShortForm: (key) => {
    set((s) => ({
      shortForm: { ...s.shortForm, [key]: !s.shortForm[key] },
    }));
    persistAndSyncNow(get);
  },

  updateYoutubeStudyMode: (patch) => {
    set((s) => ({
      youtubeStudyMode: { ...s.youtubeStudyMode, ...patch },
    }));
    persistAndSyncNow(get);
  },

  addYoutubeWhitelistChannel: (channel) => {
    const clean = channel.trim();
    if (!clean) return;
    set((s) => {
      if (s.youtubeStudyMode.whitelistedChannels.some((c) => c.toLowerCase() === clean.toLowerCase())) {
        return s;
      }
      return {
        youtubeStudyMode: {
          ...s.youtubeStudyMode,
          whitelistedChannels: [...s.youtubeStudyMode.whitelistedChannels, clean],
        },
      };
    });
    persistAndSyncNow(get);
  },

  removeYoutubeWhitelistChannel: (channel) => {
    set((s) => ({
      youtubeStudyMode: {
        ...s.youtubeStudyMode,
        whitelistedChannels: s.youtubeStudyMode.whitelistedChannels.filter((c) => c !== channel),
      },
    }));
    persistAndSyncNow(get);
  },

  updateMindfulPause: (patch) => {
    set((s) => ({ mindfulPause: { ...s.mindfulPause, ...patch } }));
    persistAndSyncNow(get);
  },

  updateStrictMode: (patch) => {
    const current = get().strictMode;
    const lockedNow = Boolean(
      current.activeUntilTimestamp && current.activeUntilTimestamp > Date.now()
    );
    if (lockedNow) {
      // No-loophole enforcement: while a Standalone or Focus Strict Lock is active,
      // prevent turning off strict mode, anti-uninstall, or settings tamper lock!
      const safePatch: Partial<StrictModeConfig> = { ...patch };
      if (safePatch.enabled === false) delete safePatch.enabled;
      if (safePatch.preventUninstall === false) delete safePatch.preventUninstall;
      if (safePatch.blockDeviceSettings === false) delete safePatch.blockDeviceSettings;
      if (Object.keys(safePatch).length === 0) return;
      set((s) => ({
        strictMode: { ...s.strictMode, ...safePatch },
      }));
      persistAndSyncNow(get);
      return;
    }

    set((s) => ({
      strictMode: { ...s.strictMode, ...patch },
      activeTimer:
        s.activeTimer && s.activeTimer.isPaused && typeof patch.enabled === 'boolean'
          ? { ...s.activeTimer, strictMode: patch.enabled }
          : s.activeTimer,
    }));
    persistAndSyncNow(get);
  },

  startStrictLock: (durationSeconds) => {
    const activeUntilTimestamp = Date.now() + durationSeconds * 1000;
    const preventUninstall = get().strictMode.preventUninstall;
    set((s) => ({
      strictMode: { ...s.strictMode, enabled: true, activeUntilTimestamp },
    }));
    KairoBlocker.startStrictSession(durationSeconds, preventUninstall).catch(() => {});
    persistAndSyncNow(get);
  },

  clearStrictLock: () => {
    set((s) => ({
      strictMode: { ...s.strictMode, activeUntilTimestamp: null },
    }));
    KairoBlocker.stopStrictSession().catch(() => {});
    persistAndSyncNow(get);
  },

  toggleSchedule: (id) => {
    set((s) => ({
      schedules: s.schedules.map((sc) => (sc.id === id ? { ...sc, enabled: !sc.enabled } : sc)),
    }));
    persistAndSyncNow(get);
  },

  toggleScheduleStrict: (id) => {
    set((s) => ({
      schedules: s.schedules.map((sc) =>
        sc.id === id ? { ...sc, strictMode: !sc.strictMode } : sc
      ),
    }));
    persistAndSyncNow(get);
  },

  toggleScheduleApp: (scheduleId, appId) => {
    set((s) => ({
      schedules: s.schedules.map((sc) => {
        if (sc.id !== scheduleId) return sc;
        const exists = sc.blockedAppIds.includes(appId);
        return {
          ...sc,
          blockedAppIds: exists
            ? sc.blockedAppIds.filter((id) => id !== appId)
            : [...sc.blockedAppIds, appId],
        };
      }),
    }));
    persistAndSyncNow(get);
  },

  addSchedule: (schedule) => {
    const item: ScheduleRule = {
      ...schedule,
      id: `sched-${Date.now()}`,
    };
    set((s) => ({ schedules: [item, ...s.schedules] }));
    persistAndSyncNow(get);
  },

  deleteSchedule: (id) => {
    set((s) => ({ schedules: s.schedules.filter((sc) => sc.id !== id) }));
    persistAndSyncNow(get);
  },

  updateSleepMode: (patch) => {
    set((s) => ({ sleepMode: { ...s.sleepMode, ...patch } }));
    persistAndSyncNow(get);
  },

  toggleSleepModeApp: (appId) => {
    set((s) => {
      const exists = s.sleepMode.blockedAppIds.includes(appId);
      return {
        sleepMode: {
          ...s.sleepMode,
          blockedAppIds: exists
            ? s.sleepMode.blockedAppIds.filter((id) => id !== appId)
            : [...s.sleepMode.blockedAppIds, appId],
        },
      };
    });
    persistAndSyncNow(get);
  },

  setFocusRunning: (isFocusSessionRunning, mode) => {
    set((s) => ({
      isFocusSessionRunning,
      activeFocusMode: mode ?? s.activeFocusMode,
    }));
    persistAndSyncNow(get);
  },

  startTimerSession: ({ mode, targetSeconds, tag, strictMode }) => {
    const now = Date.now();
    const endMs = mode === 'stopwatch' ? null : now + targetSeconds * 1000;
    const timer: ActiveTimerState = {
      isRunning: true,
      isPaused: false,
      mode,
      isBreakPhase: false,
      tag,
      strictMode,
      startedAtMs: now,
      endTimestampMs: endMs,
      pausedRemainingSeconds: null,
      targetSeconds,
      stopwatchAccumulatedSeconds: 0,
    };
    set({
      activeTimer: timer,
      isFocusSessionRunning: true,
      activeFocusMode: mode,
    });
    if (strictMode && mode !== 'stopwatch') {
      get().startStrictLock(targetSeconds);
    } else {
      persistAndSyncNow(get);
    }
  },

  pauseTimerSession: () => {
    const current = get().activeTimer;
    if (!current || !current.isRunning) return;
    const now = Date.now();
    const pausedRemaining =
      current.mode === 'stopwatch'
        ? null
        : current.endTimestampMs
          ? Math.max(0, Math.ceil((current.endTimestampMs - now) / 1000))
          : current.targetSeconds;
    const stopwatchAcc =
      current.mode === 'stopwatch'
        ? current.stopwatchAccumulatedSeconds + Math.max(0, Math.floor((now - current.startedAtMs) / 1000))
        : 0;

    set({
      activeTimer: {
        ...current,
        isRunning: false,
        isPaused: true,
        endTimestampMs: null,
        pausedRemainingSeconds: pausedRemaining,
        stopwatchAccumulatedSeconds: stopwatchAcc,
      },
      isFocusSessionRunning: false,
    });
    persistAndSyncNow(get);
  },

  resumeTimerSession: () => {
    const current = get().activeTimer;
    if (!current || !current.isPaused) return;
    const now = Date.now();
    const remaining = current.pausedRemainingSeconds ?? current.targetSeconds;
    const endMs = current.mode === 'stopwatch' ? null : now + remaining * 1000;

    set({
      activeTimer: {
        ...current,
        isRunning: true,
        isPaused: false,
        startedAtMs: now,
        endTimestampMs: endMs,
        pausedRemainingSeconds: null,
      },
      isFocusSessionRunning: !current.isBreakPhase,
    });
    if (current.strictMode && !current.isBreakPhase && current.mode !== 'stopwatch') {
      get().startStrictLock(remaining);
    } else {
      persistAndSyncNow(get);
    }
  },

  advanceToPomodoroBreak: (breakSeconds) => {
    const current = get().activeTimer;
    const now = Date.now();
    set({
      activeTimer: {
        isRunning: true,
        isPaused: false,
        mode: 'pomodoro',
        isBreakPhase: true,
        tag: current?.tag ?? get().focusTag,
        strictMode: false,
        startedAtMs: now,
        endTimestampMs: now + breakSeconds * 1000,
        pausedRemainingSeconds: null,
        targetSeconds: breakSeconds,
        stopwatchAccumulatedSeconds: 0,
      },
      isFocusSessionRunning: false,
    });
    persistAndSyncNow(get);
  },

  clearActiveTimer: () => {
    set({
      activeTimer: null,
      isFocusSessionRunning: false,
    });
    persistAndSyncNow(get);
  },

  setFocusConfig: (patch) => {
    set((s) => ({ ...s, ...patch }));
    persistAndSyncNow(get);
  },

  recordFocusSession: (session) => {
    const record: FocusSessionRecord = {
      ...session,
      id: `sess-${Date.now()}`,
    };
    const todayKey = toDateKey(new Date(session.endedAt));
    const addedMinutes = Math.max(1, Math.round(session.durationSeconds / 60));

    set((s) => {
      const existingIdx = s.dailyHistory.findIndex((d) => d.date === todayKey);
      const nextHistory = [...s.dailyHistory];
      if (existingIdx >= 0) {
        nextHistory[existingIdx] = {
          ...nextHistory[existingIdx],
          focusMinutes: nextHistory[existingIdx].focusMinutes + addedMinutes,
        };
      } else {
        nextHistory.push({
          date: todayKey,
          screenMinutes: 0,
          focusMinutes: addedMinutes,
          pickups: 0,
          shortsBlocked: 0,
        });
      }
      return {
        sessions: [record, ...s.sessions].slice(0, 200),
        dailyHistory: nextHistory.slice(-30),
      };
    });
    persistAndSyncNow(get);
  },

  incrementShortsBlocked: (count = 1) => {
    const todayKey = toDateKey(new Date());
    set((s) => ({
      dailyHistory: s.dailyHistory.map((d) =>
        d.date === todayKey ? { ...d, shortsBlocked: d.shortsBlocked + count } : d
      ),
    }));
    persistAndSyncNow(get);
  },

  toggleSoundTrack: (id) => {
    set((s) => ({
      sounds: s.sounds.map((t) => (t.id === id ? { ...t, enabled: !t.enabled } : t)),
    }));
    persistAndSyncNow(get);
  },

  setSoundVolume: (id, volume) => {
    const clamped = Math.max(0, Math.min(1, volume));
    set((s) => ({
      sounds: s.sounds.map((t) => (t.id === id ? { ...t, volume: clamped } : t)),
    }));
    persistAndSyncNow(get);
  },

  updateBlockSound: (patch) => {
    set((s) => ({
      blockSound: { ...s.blockSound, ...patch },
    }));
    persistAndSyncNow(get);
  },

  updateWittyNudges: (patch) => {
    set((s) => ({
      wittyNudges: { ...s.wittyNudges, ...patch },
    }));
    const next = get().wittyNudges;
    syncWittyNudgeSchedules(next).catch(() => {});
    persistAndSyncNow(get);
  },

  exportDataJson: () => {
    const snapshot = {
      app: 'Kairo',
      exportedAt: new Date().toISOString(),
      license: 'MIT',
      data: pickPersisted(get()),
    };
    return JSON.stringify(snapshot, null, 2);
  },

  importDataJson: (rawJson) => {
    try {
      const parsed = JSON.parse(rawJson) as { app?: string; data?: Partial<PersistedSlice> };
      const data = parsed.data ?? (parsed as unknown as Partial<PersistedSlice>);
      if (!data || typeof data !== 'object' || !Array.isArray(data.apps)) {
        return { ok: false, error: 'Invalid Kairo backup JSON format.' };
      }
      const savedSounds = data.sounds ?? [];
      const mergedSounds = DEFAULT_SOUNDS.map(
        (def) => savedSounds.find((s) => s.id === def.id) ?? def
      );
      set((s) => ({
        ...s,
        ...data,
        sounds: mergedSounds,
        blockSound: data.blockSound ?? s.blockSound,
        wittyNudges: data.wittyNudges ?? s.wittyNudges,
      }));
      persistAndSyncNow(get);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse JSON. Check that you pasted the full backup.' };
    }
  },

  resetAllData: async () => {
    await kairoStorage.removeItem(STORAGE_KEY);
    set({
      ...initialPersistedState(),
      hydrated: true,
      isFocusSessionRunning: false,
    });
    await get().syncNativeUsageStats();
    await get().syncToNative();
  },
}));
