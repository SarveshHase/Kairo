import { describe, expect, test } from 'bun:test';
import {
  buildNativeBlockerPayload,
  computeFocusScore,
  formatMinutesToHours,
  formatTimeOfDay,
  formatTimerClock,
  getAppEffectiveBlockStatus,
  isMinuteInRange,
  isScheduleCurrentlyActive,
  isSleepModeCurrentlyActive,
  isStrictSessionActive,
  isYoutubeChannelAllowed,
} from '../src/services/rulesEngine';
import type {
  AppBlockRule,
  ScheduleRule,
  SleepModeConfig,
  YoutubeStudyMode,
} from '../src/types/kairo';

describe('Kairo Rules Engine', () => {
  test('handles daytime and overnight minute ranges', () => {
    // 09:00 -> 17:00
    expect(isMinuteInRange(10 * 60, 9 * 60, 17 * 60)).toBe(true);
    expect(isMinuteInRange(18 * 60, 9 * 60, 17 * 60)).toBe(false);

    // Overnight 23:00 -> 07:00
    expect(isMinuteInRange(23 * 60 + 30, 23 * 60, 7 * 60)).toBe(true);
    expect(isMinuteInRange(2 * 60, 23 * 60, 7 * 60)).toBe(true);
    expect(isMinuteInRange(12 * 60, 23 * 60, 7 * 60)).toBe(false);
  });

  test('evaluates Sleep Mode across midnight boundaries', () => {
    const sleep: SleepModeConfig = {
      enabled: true,
      bedtimeMinutes: 23 * 60,
      wakeMinutes: 7 * 60,
      autoAmberTheme: true,
      strictLock: true,
      windDownMinutes: 30,
      blockedAppIds: ['app-1'],
    };

    expect(isSleepModeCurrentlyActive(sleep, new Date('2026-12-09T23:45:00'))).toBe(true);
    expect(isSleepModeCurrentlyActive(sleep, new Date('2026-12-09T06:15:00'))).toBe(true);
    expect(isSleepModeCurrentlyActive(sleep, new Date('2026-12-09T14:00:00'))).toBe(false);
  });

  test('evaluates weekday recurring schedules accurately', () => {
    const schedule: ScheduleRule = {
      id: 's1',
      name: 'Morning Study',
      days: [3], // Wednesday (2026-12-09 is a Wednesday)
      startMinutes: 8 * 60,
      endMinutes: 12 * 60,
      enabled: true,
      strictMode: true,
      blockedAppIds: ['app-ig'],
    };

    expect(isScheduleCurrentlyActive(schedule, new Date('2026-12-09T09:30:00'))).toBe(true);
    expect(isScheduleCurrentlyActive(schedule, new Date('2026-12-09T13:00:00'))).toBe(false);
    expect(isScheduleCurrentlyActive(schedule, new Date('2026-12-10T09:30:00'))).toBe(false);
  });

  test('builds native blocker payload combining limits, schedules, and focus sessions', () => {
    const apps: AppBlockRule[] = [
      {
        id: 'app-ig',
        packageName: 'com.instagram.android',
        displayName: 'Instagram',
        category: 'social',
        dailyLimitMinutes: 30,
        usedMinutesToday: 30, // hit daily limit
        isBlocked: false,
        enableMindfulPause: true,
      },
      {
        id: 'app-yt',
        packageName: 'com.google.android.youtube',
        displayName: 'YouTube',
        category: 'video',
        dailyLimitMinutes: 60,
        usedMinutesToday: 10,
        isBlocked: false,
        enableMindfulPause: false,
      },
    ];

    const payload = buildNativeBlockerPayload({
      apps,
      schedules: [],
      sleepMode: {
        enabled: false,
        bedtimeMinutes: 1380,
        wakeMinutes: 420,
        autoAmberTheme: true,
        strictLock: true,
        windDownMinutes: 30,
        blockedAppIds: [],
      },
      shortForm: {
        youtubeShorts: true,
        instagramReels: true,
        tiktok: false,
        snapchatSpotlight: false,
        redditFeed: false,
        xFeed: false,
      },
      youtubeStudyMode: {
        enabled: true,
        blockHomeFeed: true,
        blockComments: true,
        blockRecommendations: true,
        blockShorts: true,
        whitelistedChannels: ['3Blue1Brown'],
      },
      mindfulPause: {
        enabled: true,
        durationSeconds: 10,
        breathingPrompt: true,
        customMessage: 'Breathe',
        breakReminderIntervalMinutes: 30,
      },
      strictMode: {
        enabled: true,
        preventUninstall: true,
        blockDeviceSettings: true,
        allowEmergencyBreak: false,
        emergencyCooldownSeconds: 120,
        activeUntilTimestamp: Date.now() + 60_000,
      },
      isFocusSessionRunning: false,
      now: new Date('2026-12-09T10:00:00'),
    });

    expect(payload.blockedPackages).toContain('com.instagram.android');
    expect(payload.blockedPackages).not.toContain('com.google.android.youtube');
    expect(payload.mindfulPausePackages).toEqual(['com.instagram.android']);
    expect(payload.shortForm.youtubeShorts).toBe(true);
  });

  test('validates YouTube Study Mode channel whitelist (case-insensitive)', () => {
    const study: YoutubeStudyMode = {
      enabled: true,
      blockHomeFeed: true,
      blockComments: true,
      blockRecommendations: true,
      blockShorts: true,
      whitelistedChannels: ['3Blue1Brown', 'MIT OpenCourseWare'],
    };

    expect(isYoutubeChannelAllowed('3blue1brown', study)).toBe(true);
    expect(isYoutubeChannelAllowed('Random Gaming', study)).toBe(false);
    expect(isYoutubeChannelAllowed('Anything', { ...study, enabled: false })).toBe(true);
  });

  test('validates strict session lock window and formatting helpers', () => {
    const now = Date.now();
    expect(
      isStrictSessionActive(
        {
          enabled: true,
          preventUninstall: true,
          blockDeviceSettings: true,
          allowEmergencyBreak: false,
          emergencyCooldownSeconds: 120,
          activeUntilTimestamp: now + 5000,
        },
        now
      )
    ).toBe(true);

    expect(formatMinutesToHours(135)).toBe('2h 15m');
    expect(formatMinutesToHours(45)).toBe('45m');
    expect(formatTimeOfDay(23 * 60)).toBe('11:00 PM');
    expect(formatTimeOfDay(7 * 60 + 30)).toBe('7:30 AM');
    expect(formatTimerClock(1505)).toBe('25:05');
    expect(formatTimerClock(3665)).toBe('1:01:05');
    expect(
      computeFocusScore(
        { date: '2026-12-09', screenMinutes: 90, focusMinutes: 120, pickups: 20, shortsBlocked: 10 },
        120
      )
    ).toBe(100);
  });

  test('reports exact effective block reasons (Sleep Mode vs Manual vs Allowed)', () => {
    const app: AppBlockRule = {
      id: 'app-yt',
      packageName: 'com.google.android.youtube',
      displayName: 'YouTube',
      category: 'video',
      dailyLimitMinutes: 0,
      usedMinutesToday: 0,
      isBlocked: false,
      enableMindfulPause: false,
    };
    const sleep: SleepModeConfig = {
      enabled: true,
      bedtimeMinutes: 23 * 60,
      wakeMinutes: 7 * 60,
      autoAmberTheme: true,
      strictLock: false,
      windDownMinutes: 30,
      blockedAppIds: ['app-yt'],
    };

    const at2am = getAppEffectiveBlockStatus({
      app,
      schedules: [],
      sleepMode: sleep,
      isFocusSessionRunning: false,
      now: new Date('2026-12-11T02:00:00'),
    });
    expect(at2am.isEffectivelyBlocked).toBe(true);
    expect(at2am.reasons).toEqual(['Sleep Mode']);

    const whenSleepOff = getAppEffectiveBlockStatus({
      app,
      schedules: [],
      sleepMode: { ...sleep, enabled: false },
      isFocusSessionRunning: false,
      now: new Date('2026-12-11T02:00:00'),
    });
    expect(whenSleepOff.isEffectivelyBlocked).toBe(false);
    expect(whenSleepOff.reasons).toEqual([]);

    const duringFocus = getAppEffectiveBlockStatus({
      app,
      schedules: [],
      sleepMode: { ...sleep, enabled: false },
      isFocusSessionRunning: true,
      now: new Date('2026-12-11T10:00:00'),
    });
    expect(duringFocus.isEffectivelyBlocked).toBe(true);
    expect(duringFocus.reasons).toEqual(['Focus Session']);
  });

  test('includes resolved package names for native background schedules and sleep mode', () => {
    const apps: AppBlockRule[] = [
      {
        id: 'app-ig',
        packageName: 'com.instagram.android',
        displayName: 'Instagram',
        category: 'social',
        dailyLimitMinutes: 25,
        usedMinutesToday: 10,
        isBlocked: false,
        enableMindfulPause: true,
      },
    ];
    const schedules: ScheduleRule[] = [
      {
        id: 'sc-1',
        name: 'Deep Study',
        days: [1, 2, 3, 4, 5],
        startMinutes: 9 * 60,
        endMinutes: 12 * 60,
        enabled: true,
        strictMode: true,
        blockedAppIds: ['app-ig'],
      },
    ];
    const sleepMode: SleepModeConfig = {
      enabled: true,
      bedtimeMinutes: 23 * 60,
      wakeMinutes: 7 * 60,
      autoAmberTheme: true,
      strictLock: true,
      windDownMinutes: 30,
      blockedAppIds: ['app-ig'],
    };

    const payload = buildNativeBlockerPayload({
      apps,
      schedules,
      sleepMode,
      shortForm: {
        youtubeShorts: true,
        instagramReels: true,
        tiktok: true,
        snapchatSpotlight: false,
        redditFeed: true,
        xFeed: true,
      },
      youtubeStudyMode: {
        enabled: true,
        blockHomeFeed: true,
        blockComments: true,
        blockRecommendations: true,
        blockShorts: true,
        whitelistedChannels: ['3Blue1Brown'],
      },
      mindfulPause: {
        enabled: true,
        durationSeconds: 10,
        breathingPrompt: true,
        customMessage: 'Pause',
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
      isFocusSessionRunning: false,
      now: new Date('2026-12-11T15:00:00'),
    });

    expect(payload.dailyLimits['com.instagram.android']).toBe(25);
    expect(payload.schedules[0].blockedPackages).toEqual(['com.instagram.android']);
    expect(payload.sleepMode.blockedPackages).toEqual(['com.instagram.android']);
    expect(payload.shortForm.redditFeed).toBe(true);
    expect(payload.shortForm.xFeed).toBe(true);
    expect(payload.focusSessionUntilMs).toBe(null);

    const activeEnd = Date.now() + 25 * 60 * 1000;
    const activePayload = buildNativeBlockerPayload({
      apps,
      schedules,
      sleepMode,
      shortForm: {
        youtubeShorts: true,
        instagramReels: true,
        tiktok: true,
        snapchatSpotlight: false,
        redditFeed: true,
        xFeed: true,
      },
      youtubeStudyMode: {
        enabled: true,
        blockHomeFeed: true,
        blockComments: true,
        blockRecommendations: true,
        blockShorts: true,
        whitelistedChannels: ['3Blue1Brown'],
      },
      mindfulPause: {
        enabled: true,
        durationSeconds: 10,
        breathingPrompt: true,
        customMessage: 'Pause',
        breakReminderIntervalMinutes: 30,
      },
      strictMode: {
        enabled: true,
        preventUninstall: true,
        blockDeviceSettings: true,
        allowEmergencyBreak: false,
        emergencyCooldownSeconds: 120,
        activeUntilTimestamp: activeEnd,
      },
      isFocusSessionRunning: true,
      focusSessionUntilMs: activeEnd,
      now: new Date('2026-12-11T15:00:00'),
    });
    expect(activePayload.focusSessionUntilMs).toBe(activeEnd);
    expect(activePayload.focusBlockedPackages).toEqual(['com.instagram.android']);
  });
});
