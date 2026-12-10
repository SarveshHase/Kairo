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
import {
  WEEKDAY_SHORT,
  formatTimeOfDay,
  isScheduleCurrentlyActive,
  isSleepModeCurrentlyActive,
} from '@/services/rulesEngine';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';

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
    const cleanName = draftName.trim() || 'Focus Block';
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

  const shiftMinutes = (current: number, delta: number) => ((current + delta) % 1440 + 1440) % 1440;

  return (
    <ScreenContainer>
      <View>
        <Text style={[styles.title, { color: theme.colors.text }]}>Schedules & Sleep</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          Automated study routines and zero-doomscroll bedtime locks
        </Text>
      </View>

      {/* Sleep Mode Card */}
      <Card style={styles.card}>
        <SectionHeader
          title="Sleep Mode"
          subtitle={
            sleepActive
              ? 'Active now — selected apps locked until wake time'
              : 'Automatically locks selected apps at bedtime'
          }
          right={
            <Moon
              size={22}
              color={sleepActive ? theme.colors.warning : theme.colors.accent}
            />
          }
        />

        <SettingSwitchRow
          title="Enable Bedtime Lock"
          subtitle={`${formatTimeOfDay(sleepMode.bedtimeMinutes)} → ${formatTimeOfDay(sleepMode.wakeMinutes)}`}
          value={sleepMode.enabled}
          onValueChange={(enabled) => updateSleepMode({ enabled })}
        />

        <View style={styles.timeRow}>
          <View
            style={[
              styles.timeBox,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}>
            <Text style={[styles.timeBoxLabel, { color: theme.colors.textMuted }]}>BEDTIME</Text>
            <Text style={[styles.timeBoxVal, { color: theme.colors.text }]}>
              {formatTimeOfDay(sleepMode.bedtimeMinutes)}
            </Text>
            <View style={styles.stepperRow}>
              <Pressable
                onPress={() =>
                  updateSleepMode({
                    bedtimeMinutes: shiftMinutes(sleepMode.bedtimeMinutes, -15),
                  })
                }
                style={[styles.stepBtn, { backgroundColor: theme.colors.surface }]}>
                <Minus size={14} color={theme.colors.text} />
              </Pressable>
              <Pressable
                onPress={() =>
                  updateSleepMode({
                    bedtimeMinutes: shiftMinutes(sleepMode.bedtimeMinutes, 15),
                  })
                }
                style={[styles.stepBtn, { backgroundColor: theme.colors.surface }]}>
                <Plus size={14} color={theme.colors.text} />
              </Pressable>
            </View>
          </View>

          <View
            style={[
              styles.timeBox,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}>
            <Text style={[styles.timeBoxLabel, { color: theme.colors.textMuted }]}>WAKE UP</Text>
            <Text style={[styles.timeBoxVal, { color: theme.colors.text }]}>
              {formatTimeOfDay(sleepMode.wakeMinutes)}
            </Text>
            <View style={styles.stepperRow}>
              <Pressable
                onPress={() =>
                  updateSleepMode({
                    wakeMinutes: shiftMinutes(sleepMode.wakeMinutes, -15),
                  })
                }
                style={[styles.stepBtn, { backgroundColor: theme.colors.surface }]}>
                <Minus size={14} color={theme.colors.text} />
              </Pressable>
              <Pressable
                onPress={() =>
                  updateSleepMode({
                    wakeMinutes: shiftMinutes(sleepMode.wakeMinutes, 15),
                  })
                }
                style={[styles.stepBtn, { backgroundColor: theme.colors.surface }]}>
                <Plus size={14} color={theme.colors.text} />
              </Pressable>
            </View>
          </View>
        </View>

        <Text style={[styles.subLabel, { color: theme.colors.textMuted }]}>
          APPS LOCKED DURING SLEEP MODE
        </Text>
        <View style={styles.daysRow}>
          {apps.map((app) => (
            <Chip
              key={app.id}
              label={app.displayName}
              selected={sleepMode.blockedAppIds.includes(app.id)}
              onPress={() => toggleSleepModeApp(app.id)}
            />
          ))}
        </View>

        <SettingSwitchRow
          title="Auto Amber Night Theme"
          subtitle="Switches UI to warm zero-blue-light Amber palette during Sleep Mode"
          value={sleepMode.autoAmberTheme}
          onValueChange={(autoAmberTheme) => updateSleepMode({ autoAmberTheme })}
        />
        <SettingSwitchRow
          title="Strict Bedtime Lock"
          subtitle="Prevents unlocking apps until morning alarm"
          value={sleepMode.strictLock}
          onValueChange={(strictLock) => updateSleepMode({ strictLock })}
        />
      </Card>

      {/* Recurring Smart Schedules */}
      <Card style={styles.card}>
        <SectionHeader
          title="Smart Schedules"
          subtitle="Unlimited automated study, work, and lecture routines"
          right={
            <Pressable
              onPress={() => {
                if (!composerOpen) {
                  setDraftAppIds(apps.map((a) => a.id));
                }
                setComposerOpen((prev) => !prev);
              }}
              style={[styles.newBtn, { backgroundColor: theme.colors.accentSoft }]}>
              <Plus size={15} color={theme.colors.accent} />
              <Text style={[styles.newBtnText, { color: theme.colors.accent }]}>
                {composerOpen ? 'Close' : 'New'}
              </Text>
            </Pressable>
          }
        />

        {composerOpen ? (
          <View
            style={[
              styles.composer,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}>
            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Schedule name (e.g. College Lectures)"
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

            <View style={styles.timeRow}>
              <View style={styles.inlineTime}>
                <Text style={[styles.timeBoxLabel, { color: theme.colors.textMuted }]}>START</Text>
                <View style={styles.stepperRow}>
                  <Pressable
                    onPress={() => setDraftStart((m) => shiftMinutes(m, -30))}
                    style={[styles.stepBtn, { backgroundColor: theme.colors.surface }]}>
                    <Minus size={14} color={theme.colors.text} />
                  </Pressable>
                  <Text style={[styles.inlineTimeVal, { color: theme.colors.text }]}>
                    {formatTimeOfDay(draftStart)}
                  </Text>
                  <Pressable
                    onPress={() => setDraftStart((m) => shiftMinutes(m, 30))}
                    style={[styles.stepBtn, { backgroundColor: theme.colors.surface }]}>
                    <Plus size={14} color={theme.colors.text} />
                  </Pressable>
                </View>
              </View>

              <View style={styles.inlineTime}>
                <Text style={[styles.timeBoxLabel, { color: theme.colors.textMuted }]}>END</Text>
                <View style={styles.stepperRow}>
                  <Pressable
                    onPress={() => setDraftEnd((m) => shiftMinutes(m, -30))}
                    style={[styles.stepBtn, { backgroundColor: theme.colors.surface }]}>
                    <Minus size={14} color={theme.colors.text} />
                  </Pressable>
                  <Text style={[styles.inlineTimeVal, { color: theme.colors.text }]}>
                    {formatTimeOfDay(draftEnd)}
                  </Text>
                  <Pressable
                    onPress={() => setDraftEnd((m) => shiftMinutes(m, 30))}
                    style={[styles.stepBtn, { backgroundColor: theme.colors.surface }]}>
                    <Plus size={14} color={theme.colors.text} />
                  </Pressable>
                </View>
              </View>
            </View>

            <View style={styles.daysRow}>
              {WEEKDAY_SHORT.map((label, idx) => (
                <Chip
                  key={label}
                  label={label}
                  selected={draftDays.includes(idx)}
                  onPress={() => toggleDraftDay(idx)}
                />
              ))}
            </View>

            <Text style={[styles.subLabel, { color: theme.colors.textMuted }]}>
              APPS TO BLOCK
            </Text>
            <View style={styles.daysRow}>
              {apps.map((app) => (
                <Chip
                  key={app.id}
                  label={app.displayName}
                  selected={draftAppIds.includes(app.id)}
                  onPress={() => toggleDraftApp(app.id)}
                />
              ))}
            </View>

            <SettingSwitchRow
              title="Enforce Strict Mode"
              value={draftStrict}
              onValueChange={setDraftStrict}
            />

            <PrimaryButton
              label="Save Schedule"
              icon={<CalendarClock size={16} color={theme.colors.accentText} />}
              onPress={handleSaveSchedule}
            />
          </View>
        ) : null}

        <View style={styles.scheduleList}>
          {schedules.map((sc) => {
            const active = isScheduleCurrentlyActive(sc);
            return (
              <View
                key={sc.id}
                style={[styles.scheduleItem, { borderColor: theme.colors.border }]}>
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
                      {sc.days.map((d) => WEEKDAY_SHORT[d]).join(', ')} • {sc.blockedAppIds.length}{' '}
                      apps
                    </Text>
                  </View>

                  <Switch
                    value={sc.enabled}
                    onValueChange={() => toggleSchedule(sc.id)}
                    trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
                    thumbColor="#FFFFFF"
                  />

                  <Pressable onPress={() => deleteSchedule(sc.id)} style={{ padding: 6 }}>
                    <Trash2 size={16} color={theme.colors.textMuted} />
                  </Pressable>
                </View>

                <View style={[styles.daysRow, { marginTop: 10 }]}>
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
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  card: {
    gap: 14,
  },
  subLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  timeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  timeBox: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 6,
  },
  timeBoxLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  timeBoxVal: {
    fontSize: 18,
    fontWeight: '800',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  newBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  composer: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  inlineTime: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  inlineTimeVal: {
    fontSize: 13,
    fontWeight: '700',
  },
  daysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  scheduleList: {
    gap: 12,
  },
  scheduleItem: {
    borderTopWidth: 1,
    paddingTop: 12,
  },
  scheduleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scheduleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  scheduleName: {
    fontSize: 15,
    fontWeight: '700',
  },
  scheduleTime: {
    fontSize: 13,
    marginTop: 4,
    fontWeight: '600',
  },
  scheduleDays: {
    fontSize: 12,
    marginTop: 2,
  },
});
