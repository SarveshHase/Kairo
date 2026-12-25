export type ThemeId = 'ember' | 'obsidian' | 'midnight' | 'matcha' | 'dawn' | 'amber';

export type AppCategory = 'social' | 'video' | 'games' | 'messaging' | 'shopping' | 'other';

export interface AppBlockRule {
  id: string;
  packageName: string;
  displayName: string;
  category: AppCategory;
  dailyLimitMinutes: number; // 0 = unlimited unless blocked
  usedMinutesToday: number;
  isBlocked: boolean;
  enableMindfulPause: boolean;
}

export interface ShortFormRules {
  youtubeShorts: boolean;
  instagramReels: boolean;
  tiktok: boolean;
  snapchatSpotlight: boolean;
  redditFeed: boolean;
  xFeed: boolean;
}

export interface YoutubeStudyMode {
  enabled: boolean;
  blockHomeFeed: boolean;
  blockComments: boolean;
  blockRecommendations: boolean;
  blockShorts: boolean;
  whitelistedChannels: string[];
}

export interface MindfulPauseConfig {
  enabled: boolean;
  durationSeconds: number;
  breathingPrompt: boolean;
  customMessage: string;
  breakReminderIntervalMinutes: number;
}

export interface StrictModeConfig {
  enabled: boolean;
  preventUninstall: boolean;
  blockDeviceSettings: boolean;
  allowEmergencyBreak: boolean;
  emergencyCooldownSeconds: number;
  activeUntilTimestamp: number | null;
}

export type FocusMode = 'pomodoro' | 'countdown' | 'stopwatch';

export interface FocusSessionRecord {
  id: string;
  mode: FocusMode;
  tag: string;
  startedAt: number;
  endedAt: number;
  durationSeconds: number;
  completed: boolean;
  strictMode: boolean;
}

export interface ScheduleRule {
  id: string;
  name: string;
  days: number[]; // 0 = Sun, 1 = Mon ... 6 = Sat
  startMinutes: number; // minutes from midnight (0..1439)
  endMinutes: number; // minutes from midnight (0..1439)
  enabled: boolean;
  strictMode: boolean;
  blockedAppIds: string[];
}

export interface SleepModeConfig {
  enabled: boolean;
  bedtimeMinutes: number; // e.g., 23 * 60 = 1380
  wakeMinutes: number; // e.g., 7 * 60 = 420
  autoAmberTheme: boolean;
  strictLock: boolean;
  windDownMinutes: number;
  blockedAppIds: string[];
}

export type SoundTrackId =
  | 'rain'
  | 'forest'
  | 'whiteNoise'
  | 'brownNoise'
  | 'binauralAlpha';

export type BlockAlertSoundId =
  | 'stopGetHelp'
  | 'caughtIn4k'
  | 'emotionalDamage'
  | 'bonkFocus'
  | 'missionFailed'
  | 'roast';

export type BlockSoundId = BlockAlertSoundId | 'custom' | 'none';

export interface BlockSoundConfig {
  enabled: boolean;
  soundId: BlockSoundId;
  loop: boolean;
  customUri?: string | null;
  customLabel?: string | null;
}

export interface NativeOverlayTheme {
  bg: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  secondaryAccent: string;
  success: string;
  danger: string;
  isDark: boolean;
}

export type NudgeTone = 'gentle' | 'playful' | 'roast';

export interface WittyNudgesConfig {
  enabled: boolean;
  tone: NudgeTone;
}

export interface SoundTrackState {
  id: SoundTrackId;
  label: string;
  subtitle: string;
  enabled: boolean;
  volume: number; // 0..1
}

export interface DailyUsagePoint {
  date: string; // YYYY-MM-DD
  screenMinutes: number;
  focusMinutes: number;
  pickups: number;
  shortsBlocked: number;
}

export interface NativePermissionsStatus {
  platform: 'android' | 'ios' | 'web';
  accessibilityService: boolean;
  usageStats: boolean;
  overlayPermission: boolean;
  deviceAdmin: boolean;
  iosFamilyControls: boolean;
}

export interface NativeSchedulePayload {
  id: string;
  name: string;
  days: number[];
  startMinutes: number;
  endMinutes: number;
  enabled: boolean;
  strictMode: boolean;
  blockedPackages: string[];
}

export interface NativeSleepModePayload {
  enabled: boolean;
  bedtimeMinutes: number;
  wakeMinutes: number;
  strictLock: boolean;
  blockedPackages: string[];
}

export interface ActiveTimerState {
  isRunning: boolean;
  isPaused: boolean;
  mode: FocusMode;
  isBreakPhase: boolean;
  tag: string;
  strictMode: boolean;
  startedAtMs: number;
  endTimestampMs: number | null;
  pausedRemainingSeconds: number | null;
  targetSeconds: number;
  stopwatchAccumulatedSeconds: number;
}

export interface NativeBlockerPayload {
  blockedPackages: string[];
  dailyLimits: Record<string, number>;
  mindfulPausePackages: string[];
  mindfulPause: MindfulPauseConfig;
  shortForm: ShortFormRules;
  youtubeStudyMode: YoutubeStudyMode;
  strictMode: StrictModeConfig;
  sleepModeActive: boolean;
  sleepMode: NativeSleepModePayload;
  schedules: NativeSchedulePayload[];
  activeScheduleNames: string[];
  focusSessionUntilMs: number | null;
  focusBlockedPackages: string[];
  blockSound: BlockSoundConfig;
  themeColors?: NativeOverlayTheme;
}
