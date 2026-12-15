import React, { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  BellRing,
  Check,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldOff,
} from 'lucide-react-native';
import {
  Card,
  Chip,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SettingSwitchRow,
} from '@/components/ui';
import { hapticSelection } from '@/services/haptics';
import { formatMinutesToHours } from '@/services/rulesEngine';
import { sendTestWittyNudge } from '@/services/wittyNotifications';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE, THEME_LIST } from '@/theme/themes';
import type { NudgeTone } from '@/types/kairo';

export default function SettingsScreen() {
  const theme = useKairoTheme();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const themeId = useKairoStore((s) => s.themeId);
  const dailyFocusGoalMinutes = useKairoStore((s) => s.dailyFocusGoalMinutes);
  const wittyNudges = useKairoStore((s) => s.wittyNudges);
  const setTheme = useKairoStore((s) => s.setTheme);
  const setDailyFocusGoal = useKairoStore((s) => s.setDailyFocusGoal);
  const updateWittyNudges = useKairoStore((s) => s.updateWittyNudges);
  const resetAllData = useKairoStore((s) => s.resetAllData);
  const syncToNative = useKairoStore((s) => s.syncToNative);
  const emergencyUnblockAll = useKairoStore((s) => s.emergencyUnblockAll);

  const showNotice = (msg: string) => {
    setStatusMessage(msg);
    if (Platform.OS !== 'web') {
      Alert.alert('Kairo', msg);
    }
  };

  return (
    <ScreenContainer>
      {statusMessage ? (
        <Card
          style={{
            backgroundColor: theme.colors.successSoft,
            borderColor: theme.colors.success,
          }}>
          <Text style={{ color: theme.colors.success, fontWeight: '600', fontSize: 14, lineHeight: 20 }}>
            {statusMessage}
          </Text>
        </Card>
      ) : null}

      {/* Witty Nudges (Zomato / Duolingo style) */}
      <Card style={styles.card}>
        <SectionHeader
          title="Witty nudges"
          subtitle="Playful reminders that pull you back when you drift"
          right={<BellRing size={18} color={theme.colors.warning} />}
        />

        <SettingSwitchRow
          title="Daily reminders"
          subtitle="Morning kickoff, afternoon rescue, streak saver, and late-night check"
          value={wittyNudges.enabled}
          onValueChange={(enabled) => updateWittyNudges({ enabled })}
        />

        <View style={styles.chipsRow}>
          {(
            [
              { id: 'gentle', label: 'Gentle ☀️' },
              { id: 'playful', label: 'Zomato playful 🛵' },
              { id: 'roast', label: 'Duolingo roast 🦉' },
            ] as { id: NudgeTone; label: string }[]
          ).map((item) => (
            <Chip
              key={item.id}
              label={item.label}
              tone="warning"
              selected={wittyNudges.tone === item.id}
              onPress={() => updateWittyNudges({ tone: item.id, enabled: true })}
            />
          ))}
        </View>

        <PrimaryButton
          label="Send test nudge"
          variant="secondary"
          icon={<BellRing size={16} color={theme.colors.text} />}
          onPress={async () => {
            const msg = await sendTestWittyNudge(wittyNudges.tone);
            showNotice(`Scheduled in 2s:\n"${msg.title}"\n${msg.body}`);
          }}
        />
      </Card>

      {/* Theme Gallery — flat hairline rows */}
      <Card style={styles.listCard}>
        <View style={styles.cardHeadPad}>
          <SectionHeader
            title="Appearance"
            subtitle="Every dark, daylight, and low-glare theme unlocked"
          />
        </View>
        {THEME_LIST.map((item) => {
          const active = item.id === themeId;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                hapticSelection();
                setTheme(item.id);
              }}
              style={[
                styles.themeRow,
                {
                  borderTopColor: theme.colors.border,
                  backgroundColor: active ? theme.colors.accentSoft : 'transparent',
                },
              ]}>
              <View style={styles.swatchRow}>
                <View
                  style={[
                    styles.swatch,
                    { backgroundColor: item.colors.bg, borderColor: item.colors.border },
                  ]}
                />
                <View
                  style={[
                    styles.swatch,
                    { backgroundColor: item.colors.accent, borderColor: item.colors.accent },
                  ]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.themeName, { color: theme.colors.text }]}>{item.name}</Text>
                <Text style={[styles.themeDesc, { color: theme.colors.textSecondary }]}>
                  {item.description}
                </Text>
              </View>
              {active ? <Check size={18} color={theme.colors.accent} /> : null}
            </Pressable>
          );
        })}
      </Card>

      {/* Daily Focus Target */}
      <Card style={styles.card}>
        <SectionHeader
          title="Daily focus target"
          subtitle="Sets the goal used for your daily Focus score"
        />
        <View style={styles.goalRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Decrease daily focus target"
            onPress={() => {
              hapticSelection();
              setDailyFocusGoal(dailyFocusGoalMinutes - 15);
            }}
            style={[
              styles.stepBtn,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}>
            <Minus size={18} color={theme.colors.text} />
          </Pressable>
          <Text style={[styles.goalVal, { color: theme.colors.text }]}>
            {formatMinutesToHours(dailyFocusGoalMinutes)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Increase daily focus target"
            onPress={() => {
              hapticSelection();
              setDailyFocusGoal(dailyFocusGoalMinutes + 15);
            }}
            style={[
              styles.stepBtn,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}>
            <Plus size={18} color={theme.colors.text} />
          </Pressable>
        </View>
      </Card>

      {/* Shield Controls */}
      <Card style={styles.card}>
        <SectionHeader
          title="Shield controls"
          subtitle="Push active rules to the background service or pause unlocked blocks"
        />
        <PrimaryButton
          label="Sync native shield"
          variant="secondary"
          icon={<RefreshCw size={16} color={theme.colors.text} />}
          onPress={async () => {
            await syncToNative();
            showNotice('Native blocking rules and alert sound synced.');
          }}
        />
        <PrimaryButton
          label="Unblock all apps"
          variant="danger"
          icon={<ShieldOff size={16} color={theme.colors.danger} />}
          onPress={async () => {
            await emergencyUnblockAll();
            showNotice('Unblocked all non-strict apps and paused schedules.');
          }}
        />
      </Card>

      {/* About Kairo */}
      <Card style={styles.card}>
        <SectionHeader
          title="About Kairo"
          subtitle="MIT licensed · Local-first · No ads or tracking"
        />
        <Text style={[styles.aboutText, { color: theme.colors.textSecondary }]}>
          Kairo is an open-source focus timer and app blocker for Android and iOS. Strict locks,
          short-form feed shields, YouTube Study Mode, schedules, themes, and offline soundscapes
          stay free forever.
        </Text>
        <PrimaryButton
          label="Reset local data"
          variant="danger"
          icon={<RotateCcw size={16} color={theme.colors.danger} />}
          onPress={async () => {
            await resetAllData();
            showNotice('All local data reset to defaults.');
          }}
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: SPACE.md,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  cardHeadPad: {
    padding: SPACE.lg,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    minHeight: 62,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    borderTopWidth: 1,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 5,
  },
  swatch: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
  },
  themeName: {
    fontSize: 15,
    fontWeight: '600',
  },
  themeDesc: {
    fontSize: 13,
    marginTop: 2,
    lineHeight: 18,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.lg,
    paddingVertical: SPACE.xs,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalVal: {
    fontSize: 28,
    fontWeight: '700',
    minWidth: 100,
    textAlign: 'center',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  aboutText: {
    fontSize: 14,
    lineHeight: 20,
  },
});
