import { create } from 'zustand';
import { KairoBlocker } from '@kairo/blocker';
import { buildNativeBlockerPayload, toDateKey } from '@/services/rulesEngine';
import { kairoStorage } from '@/services/storage';
import type {
  AppBlockRule,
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
  YoutubeStudyMode,
} from '@/types/kairo';

const STORAGE_KEY = 'kairo_state_v1';

function buildSeedHistory(): DailyUsagePoint[] {
  const points: DailyUsagePoint[] = [];
  const sampleScreen = [195, 168, 142, 155, 128, 114, 92];
  const sampleFocus = [45, 75, 90, 60, 110, 125, 85];
  const samplePickups = [68, 54, 49, 51, 41, 36, 28];
  const sampleShorts = [14, 19, 23, 16, 27, 31, 18];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const idx = 6 - i;
    points.push({
      date: toDateKey(d),
      screenMinutes: sampleScreen[idx],
      focusMinutes: sampleFocus[idx],
      pickups: samplePickups[idx],
      shortsBlocked: sampleShorts[idx],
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
    dailyLimitMinutes: 30,
    usedMinutesToday: 24,
    isBlocked: false,
    enableMindfulPause: true,
  },
  {
    id: 'app-youtube',
    packageName: 'com.google.android.youtube',
    displayName: 'YouTube',
    category: 'video',
    dailyLimitMinutes: 45,
    usedMinutesToday: 31,
    isBlocked: false,
    enableMindfulPause: true,
  },
  {
    id: 'app-tiktok',
    packageName: 'com.zhiliaoapp.musically',
    displayName: 'TikTok',
    category: 'video',
    dailyLimitMinutes: 15,
    usedMinutesToday: 15,
    isBlocked: true,
    enableMindfulPause: true,
  },
  {
    id: 'app-x',
    packageName: 'com.twitter.android',
    displayName: 'X (Twitter)',
    category: 'social',
    dailyLimitMinutes: 20,
    usedMinutesToday: 12,
    isBlocked: false,
    enableMindfulPause: true,
  },
  {
    id: 'app-reddit',
    packageName: 'com.reddit.frontpage',
    displayName: 'Reddit',
    category: 'social',
    dailyLimitMinutes: 25,
    usedMinutesToday: 10,
    isBlocked: false,
    enableMindfulPause: true,
  },
  {
    id: 'app-snapchat',
    packageName: 'com.snapchat.android',
    displayName: 'Snapchat',
    category: 'messaging',
    dailyLimitMinutes: 20,
    usedMinutesToday: 8,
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
    enabled: true,
    strictMode: true,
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
    subtitle: 'Filtered steady rainfall',
    enabled: true,
    volume: 0.6,
  },
  {
    id: 'brownNoise',
    label: 'Brown Noise',
    subtitle: 'Deep warm focus rumble',
    enabled: false,
    volume: 0.5,
  },
  {
    id: 'binauralAlpha',
    label: 'Alpha 10 Hz',
    subtitle: 'Binaural calm focus wave',
    enabled: false,
    volume: 0.35,
  },
  {
    id: 'forest',
    label: 'Forest Wind',
    subtitle: 'Gentle pine breeze',
    enabled: false,
    volume: 0.45,
  },
  {
    id: 'whiteNoise',
    label: 'White Noise',
    subtitle: 'Crisp acoustic masking',
    enabled: false,
    volume: 0.3,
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
  pomodoroWorkMinutes: number;
  pomodoroBreakMinutes: number;
  countdownMinutes: number;
  focusTag: string;
}

interface KairoStore extends PersistedSlice {
  hydrated: boolean;
  isFocusSessionRunning: boolean;
  activeFocusMode: FocusMode;
  permissions: NativePermissionsStatus;

  // Hydration & native sync
  hydrate: () => Promise<void>;
  refreshPermissions: () => Promise<void>;
  syncToNative: () => Promise<void>;

  // Theme & preferences
  setTheme: (id: ThemeId) => void;
  setDailyFocusGoal: (minutes: number) => void;

  // App blocker
  toggleAppBlocked: (appId: string) => void;
  toggleAppMindfulPause: (appId: string) => void;
  setAppDailyLimit: (appId: string, minutes: number) => void;
  addCustomApp: (displayName: string, packageName: string, dailyLimitMinutes: number) => void;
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
  addSchedule: (schedule: Omit<ScheduleRule, 'id'>) => void;
  deleteSchedule: (id: string) => void;
  updateSleepMode: (patch: Partial<SleepModeConfig>) => void;

  // Focus timer & sessions
  setFocusRunning: (running: boolean, mode?: FocusMode) => void;
  setFocusConfig: (patch: {
    pomodoroWorkMinutes?: number;
    pomodoroBreakMinutes?: number;
    countdownMinutes?: number;
    focusTag?: string;
    activeFocusMode?: FocusMode;
  }) => void;
  recordFocusSession: (session: Omit<FocusSessionRecord, 'id'>) => void;
  incrementShortsBlocked: (count?: number) => void;

  // Ambient focus sounds
  toggleSoundTrack: (id: SoundTrackId) => void;
  setSoundVolume: (id: SoundTrackId, volume: number) => void;

  // Data ownership
  exportDataJson: () => string;
  resetAllData: () => Promise<void>;
}

const initialPersistedState = (): PersistedSlice => ({
  themeId: 'obsidian',
  dailyFocusGoalMinutes: 120,
  apps: DEFAULT_APPS,
  shortForm: {
    youtubeShorts: true,
    instagramReels: true,
    tiktok: true,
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
    enabled: true,
    bedtimeMinutes: 23 * 60, // 11:00 PM
    wakeMinutes: 7 * 60, // 7:00 AM
    autoAmberTheme: true,
    strictLock: true,
    windDownMinutes: 30,
    blockedAppIds: ['app-instagram', 'app-youtube', 'app-tiktok', 'app-x', 'app-reddit'],
  },
  sessions: [
    {
      id: 'sess-seed-1',
      mode: 'pomodoro',
      tag: 'Deep Work',
      startedAt: Date.now() - 4 * 3600 * 1000,
      endedAt: Date.now() - 3.5 * 3600 * 1000,
      durationSeconds: 1500,
      completed: true,
      strictMode: true,
    },
    {
      id: 'sess-seed-2',
      mode: 'countdown',
      tag: 'Study',
      startedAt: Date.now() - 2 * 3600 * 1000,
      endedAt: Date.now() - 1 * 3600 * 1000,
      durationSeconds: 3600,
      completed: true,
      strictMode: false,
    },
  ],
  dailyHistory: buildSeedHistory(),
  sounds: DEFAULT_SOUNDS,
  pomodoroWorkMinutes: 25,
  pomodoroBreakMinutes: 5,
  countdownMinutes: 45,
  focusTag: 'Deep Work',
});

function pickPersisted(state: KairoStore): PersistedSlice {
  return {
    themeId: state.themeId,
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
    pomodoroWorkMinutes: state.pomodoroWorkMinutes,
    pomodoroBreakMinutes: state.pomodoroBreakMinutes,
    countdownMinutes: state.countdownMinutes,
    focusTag: state.focusTag,
  };
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;

function schedulePersistAndSync(get: () => KairoStore) {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    const state = get();
    kairoStorage.setItem(STORAGE_KEY, JSON.stringify(pickPersisted(state))).catch(() => {});
    state.syncToNative().catch(() => {});
  }, 150);
}

export const useKairoStore = create<KairoStore>((set, get) => ({
  ...initialPersistedState(),
  hydrated: false,
  isFocusSessionRunning: false,
  activeFocusMode: 'pomodoro',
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
        set((prev) => ({
          ...prev,
          ...parsed,
          hydrated: true,
        }));
      } else {
        set({ hydrated: true });
      }
    } catch {
      set({ hydrated: true });
    }
    await get().refreshPermissions();
    await get().syncToNative();
  },

  refreshPermissions: async () => {
    const status = await KairoBlocker.getPermissionsStatus();
    set({ permissions: status });
  },

  syncToNative: async () => {
    const s = get();
    const payload = buildNativeBlockerPayload({
      apps: s.apps,
      schedules: s.schedules,
      sleepMode: s.sleepMode,
      shortForm: s.shortForm,
      youtubeStudyMode: s.youtubeStudyMode,
      mindfulPause: s.mindfulPause,
      strictMode: s.strictMode,
      isFocusSessionRunning: s.isFocusSessionRunning,
    });
    await KairoBlocker.syncBlockingRules(payload);
  },

  setTheme: (themeId) => {
    set({ themeId });
    schedulePersistAndSync(get);
  },

  setDailyFocusGoal: (dailyFocusGoalMinutes) => {
    set({ dailyFocusGoalMinutes: Math.max(15, Math.min(720, dailyFocusGoalMinutes)) });
    schedulePersistAndSync(get);
  },

  toggleAppBlocked: (appId) => {
    set((s) => ({
      apps: s.apps.map((a) => (a.id === appId ? { ...a, isBlocked: !a.isBlocked } : a)),
    }));
    schedulePersistAndSync(get);
  },

  toggleAppMindfulPause: (appId) => {
    set((s) => ({
      apps: s.apps.map((a) =>
        a.id === appId ? { ...a, enableMindfulPause: !a.enableMindfulPause } : a
      ),
    }));
    schedulePersistAndSync(get);
  },

  setAppDailyLimit: (appId, dailyLimitMinutes) => {
    set((s) => ({
      apps: s.apps.map((a) =>
        a.id === appId ? { ...a, dailyLimitMinutes: Math.max(0, dailyLimitMinutes) } : a
      ),
    }));
    schedulePersistAndSync(get);
  },

  addCustomApp: (displayName, packageName, dailyLimitMinutes) => {
    const cleanName = displayName.trim();
    const cleanPkg =
      packageName.trim() || `custom.${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    if (!cleanName) return;
    const rule: AppBlockRule = {
      id: `app-${Date.now()}`,
      packageName: cleanPkg,
      displayName: cleanName,
      category: 'other',
      dailyLimitMinutes: Math.max(0, dailyLimitMinutes),
      usedMinutesToday: 0,
      isBlocked: false,
      enableMindfulPause: true,
    };
    set((s) => ({ apps: [rule, ...s.apps] }));
    schedulePersistAndSync(get);
  },

  removeApp: (appId) => {
    set((s) => ({ apps: s.apps.filter((a) => a.id !== appId) }));
    schedulePersistAndSync(get);
  },

  toggleShortForm: (key) => {
    set((s) => ({
      shortForm: { ...s.shortForm, [key]: !s.shortForm[key] },
    }));
    schedulePersistAndSync(get);
  },

  updateYoutubeStudyMode: (patch) => {
    set((s) => ({
      youtubeStudyMode: { ...s.youtubeStudyMode, ...patch },
    }));
    schedulePersistAndSync(get);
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
    schedulePersistAndSync(get);
  },

  removeYoutubeWhitelistChannel: (channel) => {
    set((s) => ({
      youtubeStudyMode: {
        ...s.youtubeStudyMode,
        whitelistedChannels: s.youtubeStudyMode.whitelistedChannels.filter((c) => c !== channel),
      },
    }));
    schedulePersistAndSync(get);
  },

  updateMindfulPause: (patch) => {
    set((s) => ({ mindfulPause: { ...s.mindfulPause, ...patch } }));
    schedulePersistAndSync(get);
  },

  updateStrictMode: (patch) => {
    set((s) => ({ strictMode: { ...s.strictMode, ...patch } }));
    schedulePersistAndSync(get);
  },

  startStrictLock: (durationSeconds) => {
    const activeUntilTimestamp = Date.now() + durationSeconds * 1000;
    const preventUninstall = get().strictMode.preventUninstall;
    set((s) => ({
      strictMode: { ...s.strictMode, enabled: true, activeUntilTimestamp },
    }));
    KairoBlocker.startStrictSession(durationSeconds, preventUninstall).catch(() => {});
    schedulePersistAndSync(get);
  },

  clearStrictLock: () => {
    set((s) => ({
      strictMode: { ...s.strictMode, activeUntilTimestamp: null },
    }));
    KairoBlocker.stopStrictSession().catch(() => {});
    schedulePersistAndSync(get);
  },

  toggleSchedule: (id) => {
    set((s) => ({
      schedules: s.schedules.map((sc) => (sc.id === id ? { ...sc, enabled: !sc.enabled } : sc)),
    }));
    schedulePersistAndSync(get);
  },

  addSchedule: (schedule) => {
    const item: ScheduleRule = {
      ...schedule,
      id: `sched-${Date.now()}`,
    };
    set((s) => ({ schedules: [item, ...s.schedules] }));
    schedulePersistAndSync(get);
  },

  deleteSchedule: (id) => {
    set((s) => ({ schedules: s.schedules.filter((sc) => sc.id !== id) }));
    schedulePersistAndSync(get);
  },

  updateSleepMode: (patch) => {
    set((s) => ({ sleepMode: { ...s.sleepMode, ...patch } }));
    schedulePersistAndSync(get);
  },

  setFocusRunning: (isFocusSessionRunning, mode) => {
    set((s) => ({
      isFocusSessionRunning,
      activeFocusMode: mode ?? s.activeFocusMode,
    }));
    schedulePersistAndSync(get);
  },

  setFocusConfig: (patch) => {
    set((s) => ({ ...s, ...patch }));
    schedulePersistAndSync(get);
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
          screenMinutes: 60,
          focusMinutes: addedMinutes,
          pickups: 15,
          shortsBlocked: 0,
        });
      }
      return {
        sessions: [record, ...s.sessions].slice(0, 200),
        dailyHistory: nextHistory.slice(-30),
      };
    });
    schedulePersistAndSync(get);
  },

  incrementShortsBlocked: (count = 1) => {
    const todayKey = toDateKey(new Date());
    set((s) => ({
      dailyHistory: s.dailyHistory.map((d) =>
        d.date === todayKey ? { ...d, shortsBlocked: d.shortsBlocked + count } : d
      ),
    }));
    schedulePersistAndSync(get);
  },

  toggleSoundTrack: (id) => {
    set((s) => ({
      sounds: s.sounds.map((t) => (t.id === id ? { ...t, enabled: !t.enabled } : t)),
    }));
    schedulePersistAndSync(get);
  },

  setSoundVolume: (id, volume) => {
    const clamped = Math.max(0, Math.min(1, volume));
    set((s) => ({
      sounds: s.sounds.map((t) => (t.id === id ? { ...t, volume: clamped } : t)),
    }));
    schedulePersistAndSync(get);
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

  resetAllData: async () => {
    await kairoStorage.removeItem(STORAGE_KEY);
    set({
      ...initialPersistedState(),
      hydrated: true,
      isFocusSessionRunning: false,
    });
    await get().syncToNative();
  },
}));
