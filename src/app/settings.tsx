import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check, Minus, Plus, RotateCcw, Sparkles } from 'lucide-react-native';
import { Card, PrimaryButton, ScreenContainer, SectionHeader } from '@/components/ui';
import { formatMinutesToHours } from '@/services/rulesEngine';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';
import { THEME_LIST } from '@/theme/themes';

export default function SettingsScreen() {
  const theme = useKairoTheme();
  const themeId = useKairoStore((s) => s.themeId);
  const dailyFocusGoalMinutes = useKairoStore((s) => s.dailyFocusGoalMinutes);
  const setTheme = useKairoStore((s) => s.setTheme);
  const setDailyFocusGoal = useKairoStore((s) => s.setDailyFocusGoal);
  const resetAllData = useKairoStore((s) => s.resetAllData);

  return (
    <ScreenContainer>
      {/* Theme Gallery */}
      <Card style={styles.card}>
        <SectionHeader
          title="Themes (All Free Forever)"
          subtitle="Every dark, AMOLED, light, and warm theme unlocked"
          right={<Sparkles size={18} color={theme.colors.accent} />}
        />
        <View style={styles.themeList}>
          {THEME_LIST.map((item) => {
            const active = item.id === themeId;
            return (
              <Pressable
                key={item.id}
                onPress={() => setTheme(item.id)}
                style={[
                  styles.themeRow,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: active ? theme.colors.accent : theme.colors.border,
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
                  <Text style={[styles.themeName, { color: theme.colors.text }]}>
                    {item.name}
                  </Text>
                  <Text style={[styles.themeDesc, { color: theme.colors.textSecondary }]}>
                    {item.description}
                  </Text>
                </View>
                {active ? <Check size={18} color={theme.colors.accent} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Card>

      {/* Daily Goal */}
      <Card style={styles.card}>
        <SectionHeader
          title="Daily Focus Target"
          subtitle="Used to calculate your daily Focus Score"
        />
        <View style={styles.goalRow}>
          <Pressable
            onPress={() => setDailyFocusGoal(dailyFocusGoalMinutes - 15)}
            style={[styles.stepBtn, { backgroundColor: theme.colors.surfaceElevated }]}>
            <Minus size={18} color={theme.colors.text} />
          </Pressable>
          <Text style={[styles.goalVal, { color: theme.colors.text }]}>
            {formatMinutesToHours(dailyFocusGoalMinutes)}
          </Text>
          <Pressable
            onPress={() => setDailyFocusGoal(dailyFocusGoalMinutes + 15)}
            style={[styles.stepBtn, { backgroundColor: theme.colors.surfaceElevated }]}>
            <Plus size={18} color={theme.colors.text} />
          </Pressable>
        </View>
      </Card>

      {/* Open Source Info */}
      <Card style={styles.card}>
        <SectionHeader
          title="About Kairo"
          subtitle="MIT Licensed • Local-First • Zero Ads • Zero Tracking"
        />
        <Text style={[styles.aboutText, { color: theme.colors.textSecondary }]}>
          Kairo is a free, open-source cross-platform focus & screen-time guard for Android and
          iOS. Every feature — strict locks, Shorts/Reels shields, YouTube Study Mode, custom
          themes, unlimited schedules, and offline focus soundscapes — is free forever.
        </Text>
        <PrimaryButton
          label="Reset Local Data to Defaults"
          variant="danger"
          icon={<RotateCcw size={16} color={theme.colors.danger} />}
          onPress={() => {
            resetAllData().catch(() => {});
          }}
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14,
  },
  themeList: {
    gap: 10,
  },
  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 4,
  },
  swatch: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
  },
  themeName: {
    fontSize: 15,
    fontWeight: '700',
  },
  themeDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  stepBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalVal: {
    fontSize: 26,
    fontWeight: '800',
    minWidth: 96,
    textAlign: 'center',
  },
  aboutText: {
    fontSize: 13,
    lineHeight: 20,
  },
});
