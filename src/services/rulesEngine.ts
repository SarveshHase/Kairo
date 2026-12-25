import type {
  AppBlockRule,
  BlockSoundConfig,
  DailyUsagePoint,
  FocusSessionRecord,
  MindfulPauseConfig,
  NativeBlockerPayload,
  NativeOverlayTheme,
  ScheduleRule,
  ShortFormRules,
  SleepModeConfig,
  StrictModeConfig,
  YoutubeStudyMode,
} from '@/types/kairo';

export function getMinutesFromMidnight(date: Date = new Date()): number {
  return date.getHours() * 60 + date.getMinutes();
}

/**
 * Evaluates whether `currentMinutes` falls inside `[startMinutes, endMinutes)`,
 * supporting overnight ranges such as 23:00 (1380) -> 07:00 (420).
 */
export function isMinuteInRange(
  currentMinutes: number,
  startMinutes: number,
  endMinutes: number
): boolean {
  if (startMinutes === endMinutes) return false;
  if (startMinutes < endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }
  // Crosses midnight
  return currentMinutes >= startMinutes || currentMinutes < endMinutes;
}

export function isScheduleCurrentlyActive(schedule: ScheduleRule, now: Date = new Date()): boolean {
  if (!schedule.enabled) return false;
  const currentMinutes = getMinutesFromMidnight(now);
  const today = now.getDay();

  if (schedule.startMinutes < schedule.endMinutes) {
    return (
      schedule.days.includes(today) &&
      isMinuteInRange(currentMinutes, schedule.startMinutes, schedule.endMinutes)
    );
  }

  // Overnight schedule: active either late on a scheduled day, or early morning after a scheduled day
  if (currentMinutes >= schedule.startMinutes) {
    return schedule.days.includes(today);
  }
  if (currentMinutes < schedule.endMinutes) {
    const yesterday = (today + 6) % 7;
    return schedule.days.includes(yesterday);
  }
  return false;
}

export function isSleepModeCurrentlyActive(
  sleepMode: SleepModeConfig,
  now: Date = new Date()
): boolean {
  if (!sleepMode.enabled) return false;
  const currentMinutes = getMinutesFromMidnight(now);
  return isMinuteInRange(currentMinutes, sleepMode.bedtimeMinutes, sleepMode.wakeMinutes);
}

export function isStrictSessionActive(
  strictMode: StrictModeConfig,
  nowMs: number = Date.now()
): boolean {
  if (!strictMode.enabled) return false;
  if (strictMode.activeUntilTimestamp === null) return false;
  return strictMode.activeUntilTimestamp > nowMs;
}

export function isYoutubeChannelAllowed(
  channelName: string,
  studyMode: YoutubeStudyMode
): boolean {
  if (!studyMode.enabled) return true;
  const normalized = channelName.trim().toLowerCase();
  if (!normalized) return false;
  return studyMode.whitelistedChannels.some((ch) => ch.trim().toLowerCase() === normalized);
}

export interface AppEffectiveBlockStatus {
  isEffectivelyBlocked: boolean;
  reasons: string[];
}

export function getAppEffectiveBlockStatus(params: {
  app: AppBlockRule;
  schedules: ScheduleRule[];
  sleepMode: SleepModeConfig;
  isFocusSessionRunning: boolean;
  now?: Date;
}): AppEffectiveBlockStatus {
  const now = params.now ?? new Date();
  const reasons: string[] = [];

  if (params.app.isBlocked) {
    reasons.push('Manual');
  }
  if (
    params.app.dailyLimitMinutes > 0 &&
    params.app.usedMinutesToday >= params.app.dailyLimitMinutes
  ) {
    reasons.push('Daily Limit');
  }
  for (const schedule of params.schedules) {
    if (
      schedule.blockedAppIds.includes(params.app.id) &&
      isScheduleCurrentlyActive(schedule, now)
    ) {
      reasons.push(schedule.name);
    }
  }
  if (
    params.sleepMode.blockedAppIds.includes(params.app.id) &&
    isSleepModeCurrentlyActive(params.sleepMode, now)
  ) {
    reasons.push('Sleep Mode');
  }
  if (params.isFocusSessionRunning) {
    reasons.push('Focus Session');
  }

  return {
    isEffectivelyBlocked: reasons.length > 0,
    reasons,
  };
}

export function buildNativeBlockerPayload(params: {
  apps: AppBlockRule[];
  schedules: ScheduleRule[];
  sleepMode: SleepModeConfig;
  shortForm: ShortFormRules;
  youtubeStudyMode: YoutubeStudyMode;
  mindfulPause: MindfulPauseConfig;
  strictMode: StrictModeConfig;
  isFocusSessionRunning: boolean;
  focusSessionUntilMs?: number | null;
  blockSound?: BlockSoundConfig;
  themeColors?: NativeOverlayTheme;
  now?: Date;
}): NativeBlockerPayload {
  const now = params.now ?? new Date();
  const blockedPackages = new Set<string>();
  const dailyLimits: Record<string, number> = {};
  const mindfulPausePackages: string[] = [];

  const appById = new Map(params.apps.map((a) => [a.id, a]));

  for (const app of params.apps) {
    if (app.isBlocked) {
      blockedPackages.add(app.packageName);
    }
    if (app.dailyLimitMinutes > 0) {
      dailyLimits[app.packageName] = app.dailyLimitMinutes;
      if (app.usedMinutesToday >= app.dailyLimitMinutes) {
        blockedPackages.add(app.packageName);
      }
    }
    if (app.enableMindfulPause) {
      mindfulPausePackages.push(app.packageName);
    }
  }

  // Active schedules
  const activeSchedules = params.schedules.filter((s) => isScheduleCurrentlyActive(s, now));
  for (const schedule of activeSchedules) {
    for (const appId of schedule.blockedAppIds) {
      const app = appById.get(appId);
      if (app) blockedPackages.add(app.packageName);
    }
  }

  // Active Sleep Mode
  const sleepActive = isSleepModeCurrentlyActive(params.sleepMode, now);
  if (sleepActive) {
    for (const appId of params.sleepMode.blockedAppIds) {
      const app = appById.get(appId);
      if (app) blockedPackages.add(app.packageName);
    }
  }

  // During an active focus session, block all tracked distracting apps
  if (params.isFocusSessionRunning) {
    for (const app of params.apps) {
      blockedPackages.add(app.packageName);
    }
  }

  const nativeSchedules = params.schedules.map((sc) => ({
    id: sc.id,
    name: sc.name,
    days: sc.days,
    startMinutes: sc.startMinutes,
    endMinutes: sc.endMinutes,
    enabled: sc.enabled,
    strictMode: sc.strictMode,
    blockedPackages: sc.blockedAppIds
      .map((id) => appById.get(id)?.packageName)
      .filter((pkg): pkg is string => Boolean(pkg)),
  }));

  const nativeSleepMode = {
    enabled: params.sleepMode.enabled,
    bedtimeMinutes: params.sleepMode.bedtimeMinutes,
    wakeMinutes: params.sleepMode.wakeMinutes,
    strictLock: params.sleepMode.strictLock,
    blockedPackages: params.sleepMode.blockedAppIds
      .map((id) => appById.get(id)?.packageName)
      .filter((pkg): pkg is string => Boolean(pkg)),
  };

  return {
    blockedPackages: Array.from(blockedPackages),
    dailyLimits,
    mindfulPausePackages,
    mindfulPause: params.mindfulPause,
    shortForm: params.shortForm,
    youtubeStudyMode: params.youtubeStudyMode,
    strictMode: params.strictMode,
    sleepModeActive: sleepActive,
    sleepMode: nativeSleepMode,
    schedules: nativeSchedules,
    activeScheduleNames: activeSchedules.map((s) => s.name),
    focusSessionUntilMs: params.isFocusSessionRunning
      ? (params.focusSessionUntilMs ?? null)
      : null,
    focusBlockedPackages: params.apps.map((a) => a.packageName),
    blockSound: params.blockSound ?? {
      enabled: true,
      soundId: 'diwaliRoast',
      loop: true,
    },
    themeColors: params.themeColors,
  };
}

export function computeFocusScore(today: DailyUsagePoint, dailyGoalMinutes: number): number {
  if (dailyGoalMinutes <= 0) return 100;
  const focusRatio = Math.min(1, today.focusMinutes / dailyGoalMinutes);
  const distractionPenalty = Math.min(0.45, Math.max(0, (today.screenMinutes - 120) / 360));
  const raw = Math.round((focusRatio * 0.7 + (1 - distractionPenalty) * 0.3) * 100);
  return Math.max(5, Math.min(100, raw));
}

export function computeFocusStreak(
  history: DailyUsagePoint[],
  sessions: FocusSessionRecord[]
): number {
  const activeDays = new Set<string>();
  for (const day of history) {
    if (day.focusMinutes >= 15) activeDays.add(day.date);
  }
  for (const session of sessions) {
    if (session.completed && session.durationSeconds >= 300) {
      activeDays.add(toDateKey(new Date(session.endedAt)));
    }
  }

  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i++) {
    const key = toDateKey(cursor);
    if (activeDays.has(key)) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      // Today hasn't reached threshold yet; check yesterday so streak isn't prematurely broken
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMinutesToHours(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatTimeOfDay(minutesFromMidnight: number): string {
  const normalized = ((minutesFromMidnight % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
