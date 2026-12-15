import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { CalendarClock, Minus, Moon, Plus, Trash2 } from 'lucide-react-native';
import {
  Card,
  Chip,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SettingSwitchRow,
} from '@/components/ui';
import { hapticSelection } from '@/services/haptics';
import {
  WEEKDAY_SHORT,
  formatTimeOfDay,
  isScheduleCurrentlyActive,
  isSleepModeCurrentlyActive,
} from '@/services/rulesEngine';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE } from '@/theme/themes';

export default function SchedulesScreen() {
  const theme = useKairoTheme();
  const schedules = useKairoStore((s) => s.schedules);
  const sleepMode = useKairoStore((s) => s.sleepMode);
  const apps = useKairoStore((s) => s.apps);

  const toggleSchedule = useKairoStore((s) => s.toggleSchedule);
  const toggleScheduleStrict = useKairoStore((s) => s.toggleScheduleStrict);
  const toggleScheduleApp = useKairoStore((s) => s.toggleScheduleApp);
  const addSchedule = useKairoStore((s) => s.addSchedule);
  const deleteSchedule = useKairoStore((s) => s.deleteSchedule);
  const updateSleepMode = useKairoStore((s) => s.updateSleepMode);
  const toggleSleepModeApp = useKairoStore((s) => s.toggleSleepModeApp);

  const [composerOpen, setComposerOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftStart, setDraftStart] = useState(9 * 60);
  const [draftEnd, setDraftEnd] = useState(11 * 60);
  const [draftDays, setDraftDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [draftStrict, setDraftStrict] = useState(false);
  const [draftAppIds, setDraftAppIds] = useState<string[]>(() => apps.map((a) => a.id));

  const sleepActive = isSleepModeCurrentlyActive(sleepMode);

  const toggleDraftDay = (day: number) => {
    setDraftDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  };

  const toggleDraftApp = (appId: string) => {
    setDraftAppIds((prev) =>
      prev.includes(appId) ? prev.filter((id) => id !== appId) : [...prev, appId]
    );
  };

  const handleSaveSchedule = () => {
    const cleanName = draftName.trim() || 'Focus block';
    addSchedule({
      name: cleanName,
      days: draftDays.length > 0 ? draftDays : [1, 2, 3, 4, 5],
      startMinutes: draftStart,
      endMinutes: draftEnd,
      enabled: true,
      strictMode: draftStrict,
      blockedAppIds: draftAppIds,
    });
    setDraftName('');
    setComposerOpen(false);
  };

  const shiftMinutes = (current: number, delta: number) =>
    (((current + delta) % 1440) + 1440) % 1440;

  return (
    <ScreenContainer>
      <View>
        <Text style={[styles.title, { color: theme.colors.text }]}>Schedules</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          Automated focus blocks and bedtime locks
        </Text>
      </View>

      {/* Sleep Mode */}
      <Card style={styles.listCard}>
        <View style={styles.cardHeadPad}>
          <SectionHeader
            title="Sleep mode"
            subtitle={
              sleepActive
                ? `Active now until ${formatTimeOfDay(sleepMode.wakeMinutes)}`
                : 'Locks selected apps overnight on your schedule'
            }
            right={
              <Moon
                size={20}
                color={sleepActive ? theme.colors.warning : theme.colors.accent}
              />
            }
          />
          <SettingSwitchRow
            title="Bedtime lock"
            subtitle={`${formatTimeOfDay(sleepMode.bedtimeMinutes)} – ${formatTimeOfDay(sleepMode.wakeMinutes)}`}
            value={sleepMode.enabled}
            onValueChange={(enabled) => updateSleepMode({ enabled })}
          />
        </View>

        {/* Bedtime / Wake up split band */}
        <View style={[styles.timeSplit, { borderTopColor: theme.colors.border }]}>
          <View style={[styles.timeCol, { borderRightColor: theme.colors.border, borderRightWidth: 1 }]}>
            <Text style={[styles.timeLabel, { color: theme.colors.textSecondary }]}>Bedtime</Text>
            <Text style={[styles.timeVal, { color: theme.colors.text }]}>
              {formatTimeOfDay(sleepMode.bedtimeMinutes)}
            </Text>
            <View style={styles.stepperRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Earlier bedtime"
                onPress={() => {
                  hapticSelection();
                  updateSleepMode({
                    bedtimeMinutes: shiftMinutes(sleepMode.bedtimeMinutes, -15),
                  });
                }}
                style={[
                  styles.stepBtn,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                  },
                ]}>
                <Minus size={15} color={theme.colors.text} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Later bedtime"
                onPress={() => {
                  hapticSelection();
                  updateSleepMode({
                    bedtimeMinutes: shiftMinutes(sleepMode.bedtimeMinutes, 15),
                  });
                }}
                style={[
                  styles.stepBtn,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                  },
                ]}>
                <Plus size={15} color={theme.colors.text} />
              </Pressable>
            </View>
          </View>

          <View style={styles.timeCol}>
            <Text style={[styles.timeLabel, { color: theme.colors.textSecondary }]}>Wake up</Text>
            <Text style={[styles.timeVal, { color: theme.colors.text }]}>
              {formatTimeOfDay(sleepMode.wakeMinutes)}
            </Text>
            <View style={styles.stepperRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Earlier wake up"
                onPress={() => {
                  hapticSelection();
                  updateSleepMode({
                    wakeMinutes: shiftMinutes(sleepMode.wakeMinutes, -15),
                  });
                }}
                style={[
                  styles.stepBtn,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                  },
                ]}>
                <Minus size={15} color={theme.colors.text} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Later wake up"
                onPress={() => {
                  hapticSelection();
                  updateSleepMode({
                    wakeMinutes: shiftMinutes(sleepMode.wakeMinutes, 15),
                  });
                }}
                style={[
                  styles.stepBtn,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                  },
                ]}>
                <Plus size={15} color={theme.colors.text} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Apps locked during sleep */}
        <View style={[styles.bandPad, { borderTopColor: theme.colors.border }]}>
          <Text style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}>
            Apps locked overnight
          </Text>
          <View style={styles.chipsRow}>
            {apps.map((app) => (
              <Chip
                key={app.id}
                label={app.displayName}
                selected={sleepMode.blockedAppIds.includes(app.id)}
                onPress={() => toggleSleepModeApp(app.id)}
              />
            ))}
          </View>
        </View>

        <View style={[styles.bandPad, { borderTopColor: theme.colors.border }]}>
          <SettingSwitchRow
            title="Warm night theme"
            subtitle="Switches to Amber Night during sleep hours"
            value={sleepMode.autoAmberTheme}
            onValueChange={(autoAmberTheme) => updateSleepMode({ autoAmberTheme })}
          />
          <SettingSwitchRow
            borderTop
            title="Strict bedtime lock"
            subtitle="Prevents unlocking apps before wake time"
            value={sleepMode.strictLock}
            onValueChange={(strictLock) => updateSleepMode({ strictLock })}
          />
        </View>
      </Card>

      {/* Recurring Smart Schedules */}
      <Card style={styles.listCard}>
        <View style={styles.cardHeadPad}>
          <SectionHeader
            title="Smart schedules"
            subtitle="Recurring blocks for lectures, deep work, and study"
            right={
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  hapticSelection();
                  if (!composerOpen) {
                    setDraftAppIds(apps.map((a) => a.id));
                  }
                  setComposerOpen((prev) => !prev);
                }}
                style={[
                  styles.newBtn,
                  {
                    backgroundColor: composerOpen
                      ? theme.colors.surfaceElevated
                      : theme.colors.accentSoft,
                    borderColor: composerOpen ? theme.colors.border : theme.colors.accent,
                  },
                ]}>
                {!composerOpen ? <Plus size={15} color={theme.colors.accent} /> : null}
                <Text
                  style={[
                    styles.newBtnText,
                    { color: composerOpen ? theme.colors.text : theme.colors.accent },
                  ]}>
                  {composerOpen ? 'Close' : 'New'}
                </Text>
              </Pressable>
            }
          />
        </View>

        {composerOpen ? (
          <View
            style={[
              styles.composerBand,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderTopColor: theme.colors.border,
              },
            ]}>
            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Schedule name (e.g. Morning lectures)"
              placeholderTextColor={theme.colors.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  color: theme.colors.text,
                },
              ]}
            />

            <View style={styles.draftTimeRow}>
              <View style={styles.draftTimeCol}>
                <Text style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}>Start</Text>
                <View style={styles.stepperRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Earlier start time"
                    onPress={() => {
                      hapticSelection();
                      setDraftStart((m) => shiftMinutes(m, -30));
                    }}
                    style={[
                      styles.stepBtnSmall,
                      { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                    ]}>
                    <Minus size={14} color={theme.colors.text} />
                  </Pressable>
                  <Text style={[styles.draftTimeVal, { color: theme.colors.text }]}>
                    {formatTimeOfDay(draftStart)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Later start time"
                    onPress={() => {
                      hapticSelection();
                      setDraftStart((m) => shiftMinutes(m, 30));
                    }}
                    style={[
                      styles.stepBtnSmall,
                      { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                    ]}>
                    <Plus size={14} color={theme.colors.text} />
                  </Pressable>
                </View>
              </View>

              <View style={styles.draftTimeCol}>
                <Text style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}>End</Text>
                <View style={styles.stepperRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Earlier end time"
                    onPress={() => {
                      hapticSelection();
                      setDraftEnd((m) => shiftMinutes(m, -30));
                    }}
                    style={[
                      styles.stepBtnSmall,
                      { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                    ]}>
                    <Minus size={14} color={theme.colors.text} />
                  </Pressable>
                  <Text style={[styles.draftTimeVal, { color: theme.colors.text }]}>
                    {formatTimeOfDay(draftEnd)}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Later end time"
                    onPress={() => {
                      hapticSelection();
                      setDraftEnd((m) => shiftMinutes(m, 30));
                    }}
                    style={[
                      styles.stepBtnSmall,
                      { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                    ]}>
                    <Plus size={14} color={theme.colors.text} />
                  </Pressable>
                </View>
              </View>
            </View>

            <View style={styles.chipsRow}>
              {WEEKDAY_SHORT.map((label, idx) => (
                <Chip
                  key={label}
                  label={label}
                  selected={draftDays.includes(idx)}
                  onPress={() => toggleDraftDay(idx)}
                />
              ))}
            </View>

            <View style={{ gap: SPACE.sm }}>
              <Text style={[styles.fieldLabel, { color: theme.colors.textSecondary }]}>
                Apps to block
              </Text>
              <View style={styles.chipsRow}>
                {apps.map((app) => (
                  <Chip
                    key={app.id}
                    label={app.displayName}
                    selected={draftAppIds.includes(app.id)}
                    onPress={() => toggleDraftApp(app.id)}
                  />
                ))}
              </View>
            </View>

            <SettingSwitchRow
              title="Enforce strict mode"
              subtitle="Prevents editing or turning off during active hours"
              value={draftStrict}
              onValueChange={setDraftStrict}
            />

            <PrimaryButton
              label="Save schedule"
              icon={<CalendarClock size={16} color={theme.colors.accentText} />}
              onPress={handleSaveSchedule}
            />
          </View>
        ) : null}

        {schedules.map((sc) => {
          const active = isScheduleCurrentlyActive(sc);
          return (
            <View
              key={sc.id}
              style={[styles.scheduleRow, { borderTopColor: theme.colors.border }]}>
              <View style={styles.scheduleTop}>
                <View style={{ flex: 1 }}>
                  <View style={styles.scheduleTitleRow}>
                    <Text style={[styles.scheduleName, { color: theme.colors.text }]}>
                      {sc.name}
                    </Text>
                    {active ? <Chip label="Active" selected tone="success" /> : null}
                    <Chip
                      label={sc.strictMode ? 'Strict' : 'Normal'}
                      selected={sc.strictMode}
                      tone="danger"
                      onPress={() => toggleScheduleStrict(sc.id)}
                    />
                  </View>
                  <Text style={[styles.scheduleTime, { color: theme.colors.textSecondary }]}>
                    {formatTimeOfDay(sc.startMinutes)} – {formatTimeOfDay(sc.endMinutes)}
                  </Text>
                  <Text style={[styles.scheduleDays, { color: theme.colors.textMuted }]}>
                    {sc.days.map((d) => WEEKDAY_SHORT[d]).join(', ')} · {sc.blockedAppIds.length}{' '}
                    apps
                  </Text>
                </View>

                <Switch
                  value={sc.enabled}
                  onValueChange={() => {
                    hapticSelection();
                    toggleSchedule(sc.id);
                  }}
                  trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
                  thumbColor="#FFFFFF"
                />

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${sc.name}`}
                  onPress={() => {
                    hapticSelection();
                    deleteSchedule(sc.id);
                  }}
                  style={styles.deleteBtn}>
                  <Trash2 size={16} color={theme.colors.textMuted} />
                </Pressable>
              </View>

              <View style={styles.chipsRow}>
                {apps.map((app) => (
                  <Chip
                    key={app.id}
                    label={app.displayName}
                    selected={sc.blockedAppIds.includes(app.id)}
                    onPress={() => toggleScheduleApp(sc.id, app.id)}
                  />
                ))}
              </View>
            </View>
          );
        })}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 2,
    lineHeight: 20,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  cardHeadPad: {
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  bandPad: {
    borderTopWidth: 1,
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  timeSplit: {
    flexDirection: 'row',
    borderTopWidth: 1,
  },
  timeCol: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACE.lg,
    paddingHorizontal: SPACE.md,
    gap: SPACE.sm,
  },
  timeLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  timeVal: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnSmall: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  newBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  newBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  composerBand: {
    borderTopWidth: 1,
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  input: {
    minHeight: 46,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  draftTimeRow: {
    flexDirection: 'row',
    gap: SPACE.md,
  },
  draftTimeCol: {
    flex: 1,
    alignItems: 'center',
    gap: SPACE.sm,
  },
  draftTimeVal: {
    fontSize: 14,
    fontWeight: '700',
    minWidth: 68,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  scheduleRow: {
    borderTopWidth: 1,
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  scheduleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  scheduleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  scheduleName: {
    fontSize: 16,
    fontWeight: '700',
  },
  scheduleTime: {
    fontSize: 14,
    marginTop: 4,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  scheduleDays: {
    fontSize: 13,
    marginTop: 2,
  },
  deleteBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
