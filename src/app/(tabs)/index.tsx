import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  Flame,
  Lock,
  Moon,
  Play,
  Settings,
  ShieldAlert,
  Sparkles,
  Wind,
  Zap,
} from 'lucide-react-native';
import { MindfulPauseModal } from '@/components/MindfulPauseModal';
import { ProgressRing } from '@/components/ProgressRing';
import { Card, Chip, PrimaryButton, ScreenContainer, SectionHeader } from '@/components/ui';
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

  return (
    <ScreenContainer>
      {/* Top Header */}
      <View style={styles.topRow}>
        <View>
          <Text style={[styles.brandEyebrow, { color: theme.colors.accent }]}>
            KAIRO • OPEN SOURCE
          </Text>
          <Text style={[styles.heroTitle, { color: theme.colors.text }]}>
            Reclaim your time
          </Text>
        </View>
        <Pressable
          onPress={() => router.push('/settings')}
          style={[
            styles.iconBtn,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}>
          <Settings size={20} color={theme.colors.text} />
        </Pressable>
      </View>

      {/* Active Protection Status Strip */}
      <View style={styles.pillRow}>
        <Chip
          label={`${streak}d Focus Streak`}
          selected
          tone="warning"
          onPress={() => router.push('/(tabs)/analytics')}
        />
        <Chip
          label={`${blockedShortFormCount} Feeds Shielded`}
          selected={blockedShortFormCount > 0}
          tone="success"
          onPress={() => router.push('/(tabs)/blocker')}
        />
        {youtubeStudyMode.enabled ? (
          <Chip
            label="YT Study Mode"
            selected
            tone="accent"
            onPress={() => router.push('/(tabs)/blocker')}
          />
        ) : null}
        {strictActive ? (
          <Chip
            label="Strict Lock Active"
            selected
            tone="danger"
            onPress={() => router.push('/(tabs)/focus')}
          />
        ) : null}
        {sleepActive ? (
          <Chip
            label="Sleep Mode Active"
            selected
            tone="warning"
            onPress={() => router.push('/(tabs)/schedules')}
          />
        ) : null}
      </View>

      {/* Clear Sleep Mode Banner when active so users are never surprised */}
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
            <Text style={[styles.sleepBannerTitle, { color: theme.colors.text }]}>
              Sleep Mode is locking {sleepMode.blockedAppIds.length} apps
            </Text>
            <Text style={[styles.sleepBannerSub, { color: theme.colors.textSecondary }]}>
              Apps in your bedtime list stay blocked until wake time.
            </Text>
          </View>
          <Pressable
            onPress={() => updateSleepMode({ enabled: false })}
            style={[styles.sleepOffBtn, { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.sleepOffText, { color: theme.colors.text }]}>Turn Off</Text>
          </Pressable>
        </Card>
      ) : null}

      {/* Hero Focus Score & Daily Metrics Card */}
      <Card style={styles.heroCard}>
        <View style={styles.heroInner}>
          <ProgressRing
            size={128}
            strokeWidth={11}
            progress={focusScore / 100}
            color={theme.colors.accent}
            trackColor={theme.colors.surfaceElevated}>
            <Text style={[styles.scoreVal, { color: theme.colors.text }]}>{focusScore}</Text>
            <Text style={[styles.scoreLabel, { color: theme.colors.textMuted }]}>FOCUS SCORE</Text>
          </ProgressRing>

          <View style={styles.heroStats}>
            <View style={styles.metricLine}>
              <Flame size={16} color={theme.colors.success} />
              <View>
                <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                  {formatMinutesToHours(todayData.focusMinutes)}{' '}
                  <Text style={{ color: theme.colors.textMuted, fontSize: 13 }}>
                    / {formatMinutesToHours(dailyFocusGoalMinutes)}
                  </Text>
                </Text>
                <Text style={[styles.metricCaption, { color: theme.colors.textSecondary }]}>
                  Deep focus today
                </Text>
              </View>
            </View>

            <View style={styles.metricLine}>
              <ShieldAlert size={16} color={theme.colors.accent} />
              <View>
                <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                  {todayData.shortsBlocked} blocked
                </Text>
                <Text style={[styles.metricCaption, { color: theme.colors.textSecondary }]}>
                  Shorts & Reels stopped
                </Text>
              </View>
            </View>

            <View style={styles.metricLine}>
              <Zap size={16} color={theme.colors.warning} />
              <View>
                <Text style={[styles.metricValue, { color: theme.colors.text }]}>
                  {formatMinutesToHours(todayData.screenMinutes)} • {todayData.pickups} pickups
                </Text>
                <Text style={[styles.metricCaption, { color: theme.colors.textSecondary }]}>
                  Total screen time
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.heroButtons}>
          <PrimaryButton
            label="Start Focus Session"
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

      {/* Active Automations Card */}
      <Card style={styles.sectionCard}>
        <SectionHeader
          title="Active Protections"
          subtitle={
            activeSchedules.length > 0
              ? `${activeSchedules.map((s) => s.name).join(', ')} running`
              : 'All rules free • No subscription paywalls'
          }
          right={
            <Pressable onPress={() => router.push('/(tabs)/schedules')}>
              <Text style={[styles.linkText, { color: theme.colors.accent }]}>Manage</Text>
            </Pressable>
          }
        />
        <View style={styles.autoGrid}>
          <Pressable
            onPress={() => router.push('/(tabs)/blocker')}
            style={[
              styles.autoTile,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}>
            <Lock size={18} color={strictMode.enabled ? theme.colors.danger : theme.colors.accent} />
            <Text style={[styles.autoTileTitle, { color: theme.colors.text }]}>Strict Mode</Text>
            <Text style={[styles.autoTileSub, { color: theme.colors.textSecondary }]}>
              {strictActive ? 'Locked' : strictMode.enabled ? 'Armed' : 'Off'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/schedules')}
            style={[
              styles.autoTile,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}>
            <Moon size={18} color={sleepActive ? theme.colors.warning : theme.colors.accent} />
            <Text style={[styles.autoTileTitle, { color: theme.colors.text }]}>Sleep Mode</Text>
            <Text style={[styles.autoTileSub, { color: theme.colors.textSecondary }]}>
              {sleepActive ? 'Active now' : sleepMode.enabled ? 'Scheduled' : 'Off'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/settings')}
            style={[
              styles.autoTile,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}>
            <Sparkles size={18} color={theme.colors.success} />
            <Text style={[styles.autoTileTitle, { color: theme.colors.text }]}>Theme</Text>
            <Text style={[styles.autoTileSub, { color: theme.colors.textSecondary }]}>
              {theme.name.split(' ')[0]}
            </Text>
          </Pressable>
        </View>
      </Card>

      {/* Quick App Guard */}
      <Card style={styles.sectionCard}>
        <SectionHeader
          title="Quick App Limits"
          subtitle="Tap to instantly block or unblock apps"
          right={
            <Pressable onPress={() => router.push('/(tabs)/blocker')}>
              <Text style={[styles.linkText, { color: theme.colors.accent }]}>All Apps</Text>
            </Pressable>
          }
        />
        <View style={styles.appList}>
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
              <View key={app.id} style={styles.appRow}>
                <View style={styles.appRowLeft}>
                  <Text style={[styles.appName, { color: theme.colors.text }]}>
                    {app.displayName}
                  </Text>
                  <Text style={[styles.appSub, { color: theme.colors.textSecondary }]}>
                    {app.usedMinutesToday}m used
                    {app.dailyLimitMinutes > 0 ? ` / ${app.dailyLimitMinutes}m limit` : ''}
                  </Text>
                  <View
                    style={[
                      styles.progressTrack,
                      { backgroundColor: theme.colors.surfaceElevated },
                    ]}>
                    <View
                      style={[
                        styles.progressFill,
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
                  onPress={() => {
                    if (!app.isBlocked && status.reasons.length === 1 && status.reasons[0] === 'Sleep Mode') {
                      toggleSleepModeApp(app.id);
                    } else {
                      toggleAppBlocked(app.id);
                    }
                  }}
                  style={[
                    styles.blockBadge,
                    {
                      backgroundColor: status.isEffectivelyBlocked
                        ? theme.colors.dangerSoft
                        : theme.colors.surfaceElevated,
                      borderColor: status.isEffectivelyBlocked
                        ? theme.colors.danger
                        : theme.colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.blockBadgeText,
                      {
                        color: status.isEffectivelyBlocked
                          ? theme.colors.danger
                          : theme.colors.textSecondary,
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
        </View>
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
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: 2,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sleepBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sleepBannerTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  sleepBannerSub: {
    fontSize: 12,
    marginTop: 2,
  },
  sleepOffBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  sleepOffText: {
    fontSize: 12,
    fontWeight: '700',
  },
  heroCard: {
    gap: 16,
  },
  heroInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  scoreVal: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -1,
  },
  scoreLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 2,
  },
  heroStats: {
    flex: 1,
    gap: 12,
  },
  metricLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metricValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  metricCaption: {
    fontSize: 12,
  },
  heroButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  sectionCard: {
    gap: 14,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  autoGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  autoTile: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  autoTileTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  autoTileSub: {
    fontSize: 12,
  },
  appList: {
    gap: 14,
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  appRowLeft: {
    flex: 1,
    gap: 4,
  },
  appName: {
    fontSize: 15,
    fontWeight: '700',
  },
  appSub: {
    fontSize: 12,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 2,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  blockBadge: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  blockBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
