import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  ChevronRight,
  Lock,
  Moon,
  Play,
  Settings,
  Shield,
  Sparkles,
  Wind,
} from 'lucide-react-native';
import { MindfulPauseModal } from '@/components/MindfulPauseModal';
import { ProgressRing } from '@/components/ProgressRing';
import {
  Card,
  Hairline,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
} from '@/components/ui';
import {
  computeFocusScore,
  computeFocusStreak,
  formatMinutesToHours,
  getAppEffectiveBlockStatus,
  isScheduleCurrentlyActive,
  isSleepModeCurrentlyActive,
  isStrictSessionActive,
  toDateKey,
} from '@/services/rulesEngine';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE } from '@/theme/themes';

const KAIRO_MARK = require('../../../assets/images/splash-icon.png');

export default function TodayDashboardScreen() {
  const theme = useKairoTheme();
  const [pausePreviewOpen, setPausePreviewOpen] = useState(false);

  const apps = useKairoStore((s) => s.apps);
  const shortForm = useKairoStore((s) => s.shortForm);
  const youtubeStudyMode = useKairoStore((s) => s.youtubeStudyMode);
  const schedules = useKairoStore((s) => s.schedules);
  const sleepMode = useKairoStore((s) => s.sleepMode);
  const strictMode = useKairoStore((s) => s.strictMode);
  const isFocusSessionRunning = useKairoStore((s) => s.isFocusSessionRunning);
  const dailyHistory = useKairoStore((s) => s.dailyHistory);
  const dailyFocusGoalMinutes = useKairoStore((s) => s.dailyFocusGoalMinutes);
  const sessions = useKairoStore((s) => s.sessions);
  const toggleAppBlocked = useKairoStore((s) => s.toggleAppBlocked);
  const toggleSleepModeApp = useKairoStore((s) => s.toggleSleepModeApp);
  const updateSleepMode = useKairoStore((s) => s.updateSleepMode);

  const todayData = useMemo(() => {
    const todayKey = toDateKey(new Date());
    return (
      dailyHistory.find((d) => d.date === todayKey) ??
      dailyHistory[dailyHistory.length - 1] ?? {
        date: todayKey,
        screenMinutes: 0,
        focusMinutes: 0,
        pickups: 0,
        shortsBlocked: 0,
      }
    );
  }, [dailyHistory]);

  const focusScore = useMemo(
    () => computeFocusScore(todayData, dailyFocusGoalMinutes),
    [todayData, dailyFocusGoalMinutes]
  );
  const streak = useMemo(
    () => computeFocusStreak(dailyHistory, sessions),
    [dailyHistory, sessions]
  );
  const activeSchedules = useMemo(
    () => schedules.filter((sc) => isScheduleCurrentlyActive(sc)),
    [schedules]
  );
  const sleepActive = isSleepModeCurrentlyActive(sleepMode);
  const strictActive = isStrictSessionActive(strictMode);
  const blockedShortFormCount = Object.values(shortForm).filter(Boolean).length;

  const statusRows = [
    {
      key: 'strict',
      icon: <Lock size={18} color={strictActive ? theme.colors.danger : theme.colors.textSecondary} />,
      label: 'Strict mode',
      value: strictActive ? 'Locked' : strictMode.enabled ? 'Armed' : 'Off',
      valueColor: strictActive ? theme.colors.danger : theme.colors.textSecondary,
      route: '/(tabs)/blocker' as const,
    },
    {
      key: 'sleep',
      icon: <Moon size={18} color={sleepActive ? theme.colors.warning : theme.colors.textSecondary} />,
      label: 'Sleep mode',
      value: sleepActive ? 'Active now' : sleepMode.enabled ? 'Scheduled' : 'Off',
      valueColor: sleepActive ? theme.colors.warning : theme.colors.textSecondary,
      route: '/(tabs)/schedules' as const,
    },
    {
      key: 'feeds',
      icon: <Shield size={18} color={blockedShortFormCount > 0 ? theme.colors.accent : theme.colors.textSecondary} />,
      label: 'Short-form feeds',
      value:
        youtubeStudyMode.enabled
          ? `${blockedShortFormCount} feeds · Study mode`
          : `${blockedShortFormCount} shielded`,
      valueColor: blockedShortFormCount > 0 ? theme.colors.accent : theme.colors.textSecondary,
      route: '/(tabs)/blocker' as const,
    },
    {
      key: 'theme',
      icon: <Sparkles size={18} color={theme.colors.textSecondary} />,
      label: 'Appearance',
      value: theme.name,
      valueColor: theme.colors.textSecondary,
      route: '/settings' as const,
    },
  ];

  return (
    <ScreenContainer>
      {/* Clean Brand Header */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <Image source={KAIRO_MARK} style={styles.brandMark} resizeMode="contain" />
          <View>
            <Text style={[styles.brandName, { color: theme.colors.text }]}>Kairo</Text>
            <Text style={[styles.brandSub, { color: theme.colors.textSecondary }]}>
              {streak > 0 ? `${streak}-day focus streak` : 'Screen time & focus guard'}
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open settings"
          onPress={() => router.push('/settings')}
          style={({ pressed }) => [
            styles.iconBtn,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              opacity: pressed ? 0.78 : 1,
            },
          ]}>
          <Settings size={20} color={theme.colors.text} />
        </Pressable>
      </View>

      {/* Active Sleep Mode Banner */}
      {sleepActive ? (
        <Card
          style={[
            styles.sleepBanner,
            {
              backgroundColor: theme.colors.warningSoft,
              borderColor: theme.colors.warning,
            },
          ]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sleepTitle, { color: theme.colors.text }]}>
              Sleep mode is locking {sleepMode.blockedAppIds.length} apps
            </Text>
            <Text style={[styles.sleepSub, { color: theme.colors.textSecondary }]}>
              Bedtime schedule stays active until wake time.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => updateSleepMode({ enabled: false })}
            style={[
              styles.inlineActionBtn,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}>
            <Text style={[styles.inlineActionText, { color: theme.colors.text }]}>Turn off</Text>
          </Pressable>
        </Card>
      ) : null}

      {/* Hero Summary Panel */}
      <Card style={styles.heroCard}>
        <View style={styles.heroRow}>
          <ProgressRing
            size={132}
            strokeWidth={9}
            progress={focusScore / 100}
            color={theme.colors.accent}
            trackColor={theme.colors.surfaceElevated}>
            <Text style={[styles.scoreValue, { color: theme.colors.text }]}>{focusScore}</Text>
            <Text style={[styles.scoreCaption, { color: theme.colors.textSecondary }]}>
              Focus score
            </Text>
          </ProgressRing>

          <View style={styles.metricsCol}>
            <View style={styles.metricBlock}>
              <Text style={[styles.metricLabel, { color: theme.colors.textSecondary }]}>
                Deep focus
              </Text>
              <Text style={[styles.metricNumber, { color: theme.colors.text }]}>
                {formatMinutesToHours(todayData.focusMinutes)}{' '}
                <Text style={[styles.metricGoal, { color: theme.colors.textMuted }]}>
                  / {formatMinutesToHours(dailyFocusGoalMinutes)}
                </Text>
              </Text>
            </View>

            <Hairline />

            <View style={styles.metricSplit}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.metricLabel, { color: theme.colors.textSecondary }]}>
                  Screen time
                </Text>
                <Text style={[styles.metricNumberSmall, { color: theme.colors.text }]}>
                  {formatMinutesToHours(todayData.screenMinutes)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.metricLabel, { color: theme.colors.textSecondary }]}>
                  Blocked today
                </Text>
                <Text style={[styles.metricNumberSmall, { color: theme.colors.accent }]}>
                  {todayData.shortsBlocked}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.ctaRow}>
          <PrimaryButton
            label="Start focus session"
            icon={<Play size={16} color={theme.colors.accentText} />}
            onPress={() => router.push('/(tabs)/focus')}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            label="Pause"
            variant="secondary"
            icon={<Wind size={16} color={theme.colors.text} />}
            onPress={() => setPausePreviewOpen(true)}
          />
        </View>
      </Card>

      {/* Active Protections — Flat Hairline Rows */}
      <Card style={styles.listCard}>
        <View style={styles.cardHeadPad}>
          <SectionHeader
            title="Protections"
            subtitle={
              activeSchedules.length > 0
                ? `${activeSchedules.map((s) => s.name).join(', ')} active now`
                : 'Live blocking rules running on device'
            }
          />
        </View>

        {statusRows.map((row) => (
          <Pressable
            key={row.key}
            accessibilityRole="button"
            onPress={() => router.push(row.route)}
            style={({ pressed }) => [
              styles.navRow,
              {
                borderTopColor: theme.colors.border,
                backgroundColor: pressed ? theme.colors.surfaceElevated : 'transparent',
              },
            ]}>
            <View style={styles.navRowLeft}>
              {row.icon}
              <Text style={[styles.navRowLabel, { color: theme.colors.text }]}>{row.label}</Text>
            </View>
            <View style={styles.navRowRight}>
              <Text style={[styles.navRowValue, { color: row.valueColor }]}>{row.value}</Text>
              <ChevronRight size={16} color={theme.colors.textMuted} />
            </View>
          </Pressable>
        ))}
      </Card>

      {/* App Limits — Flat Hairline Rows */}
      <Card style={styles.listCard}>
        <View style={styles.cardHeadPad}>
          <SectionHeader
            title="App limits"
            subtitle="Daily usage against your configured caps"
            right={
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/(tabs)/blocker')}
                style={styles.textLinkHit}>
                <Text style={[styles.textLink, { color: theme.colors.accent }]}>Manage all</Text>
              </Pressable>
            }
          />
        </View>

        {apps.slice(0, 4).map((app) => {
          const status = getAppEffectiveBlockStatus({
            app,
            schedules,
            sleepMode,
            isFocusSessionRunning,
          });
          const pct =
            app.dailyLimitMinutes > 0
              ? Math.min(100, Math.round((app.usedMinutesToday / app.dailyLimitMinutes) * 100))
              : 0;

          return (
            <View
              key={app.id}
              style={[styles.appRow, { borderTopColor: theme.colors.border }]}>
              <View style={styles.appInfo}>
                <View style={styles.appTopLine}>
                  <Text style={[styles.appName, { color: theme.colors.text }]}>
                    {app.displayName}
                  </Text>
                  <Text style={[styles.appMeta, { color: theme.colors.textSecondary }]}>
                    {app.usedMinutesToday}m
                    {app.dailyLimitMinutes > 0 ? ` / ${app.dailyLimitMinutes}m` : ''}
                  </Text>
                </View>
                <View
                  style={[
                    styles.track,
                    { backgroundColor: theme.colors.surfaceElevated },
                  ]}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${pct}%`,
                        backgroundColor: status.isEffectivelyBlocked
                          ? theme.colors.danger
                          : pct > 75
                            ? theme.colors.warning
                            : theme.colors.accent,
                      },
                    ]}
                  />
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (
                    !app.isBlocked &&
                    status.reasons.length === 1 &&
                    status.reasons[0] === 'Sleep Mode'
                  ) {
                    toggleSleepModeApp(app.id);
                  } else {
                    toggleAppBlocked(app.id);
                  }
                }}
                style={({ pressed }) => [
                  styles.statusBtn,
                  {
                    backgroundColor: status.isEffectivelyBlocked
                      ? theme.colors.dangerSoft
                      : theme.colors.surfaceElevated,
                    borderColor: status.isEffectivelyBlocked
                      ? theme.colors.danger
                      : theme.colors.border,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}>
                <Text
                  style={[
                    styles.statusBtnText,
                    {
                      color: status.isEffectivelyBlocked
                        ? theme.colors.danger
                        : theme.colors.text,
                    },
                  ]}>
                  {status.isEffectivelyBlocked
                    ? status.reasons[0] === 'Manual'
                      ? 'Blocked'
                      : status.reasons[0]
                    : 'Block'}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </Card>

      <MindfulPauseModal
        visible={pausePreviewOpen}
        appName="Instagram"
        onClose={() => setPausePreviewOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  brandMark: {
    width: 38,
    height: 38,
  },
  brandName: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  brandSub: {
    fontSize: 13,
    marginTop: 1,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sleepBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  sleepTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  sleepSub: {
    fontSize: 13,
    marginTop: 2,
  },
  inlineActionBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    justifyContent: 'center',
  },
  inlineActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  heroCard: {
    gap: SPACE.lg,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.lg,
  },
  scoreValue: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  scoreCaption: {
    fontSize: 13,
    marginTop: 2,
  },
  metricsCol: {
    flex: 1,
    gap: SPACE.md,
  },
  metricBlock: {
    gap: 2,
  },
  metricSplit: {
    flexDirection: 'row',
    gap: SPACE.md,
  },
  metricLabel: {
    fontSize: 13,
  },
  metricNumber: {
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  metricGoal: {
    fontSize: 14,
    fontWeight: '500',
  },
  metricNumberSmall: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  ctaRow: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  cardHeadPad: {
    padding: SPACE.lg,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 54,
    paddingHorizontal: SPACE.lg,
    borderTopWidth: 1,
  },
  navRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  navRowLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  navRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
  },
  navRowValue: {
    fontSize: 14,
    fontWeight: '500',
  },
  textLinkHit: {
    minHeight: 36,
    justifyContent: 'center',
    paddingLeft: SPACE.sm,
  },
  textLink: {
    fontSize: 14,
    fontWeight: '600',
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    borderTopWidth: 1,
  },
  appInfo: {
    flex: 1,
    gap: 6,
  },
  appTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  appName: {
    fontSize: 15,
    fontWeight: '600',
  },
  appMeta: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
  statusBtn: {
    minHeight: 40,
    minWidth: 82,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
