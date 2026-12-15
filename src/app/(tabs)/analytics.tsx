import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import {
  Download,
  Flame,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  Upload,
  X,
} from 'lucide-react-native';
import { Card, PrimaryButton, ScreenContainer, SectionHeader } from '@/components/ui';
import { hapticSelection } from '@/services/haptics';
import {
  WEEKDAY_SHORT,
  computeFocusStreak,
  formatMinutesToHours,
} from '@/services/rulesEngine';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE } from '@/theme/themes';

export default function AnalyticsScreen() {
  const theme = useKairoTheme();
  const dailyHistory = useKairoStore((s) => s.dailyHistory);
  const apps = useKairoStore((s) => s.apps);
  const sessions = useKairoStore((s) => s.sessions);
  const exportDataJson = useKairoStore((s) => s.exportDataJson);
  const importDataJson = useKairoStore((s) => s.importDataJson);
  const syncNativeUsageStats = useKairoStore((s) => s.syncNativeUsageStats);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importDraft, setImportDraft] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const last7 = useMemo(() => dailyHistory.slice(-7), [dailyHistory]);
  const totals = useMemo(() => {
    const focusMin = last7.reduce((acc, d) => acc + d.focusMinutes, 0);
    const screenMin = last7.reduce((acc, d) => acc + d.screenMinutes, 0);
    const pickups = last7.reduce((acc, d) => acc + d.pickups, 0);
    const shortsBlocked = last7.reduce((acc, d) => acc + d.shortsBlocked, 0);
    return {
      focusMin,
      avgScreenMin: last7.length > 0 ? Math.round(screenMin / last7.length) : 0,
      pickups,
      shortsBlocked,
    };
  }, [last7]);

  const streak = useMemo(
    () => computeFocusStreak(dailyHistory, sessions),
    [dailyHistory, sessions]
  );

  const maxMinutes = useMemo(() => {
    return Math.max(60, ...last7.map((d) => Math.max(d.screenMinutes, d.focusMinutes)));
  }, [last7]);

  const sortedApps = useMemo(
    () => [...apps].sort((a, b) => b.usedMinutesToday - a.usedMinutesToday),
    [apps]
  );

  const chartHeight = 152;
  const chartWidth = 310;
  const slotWidth = chartWidth / Math.max(1, last7.length);

  const handleShareExport = async () => {
    try {
      await Share.share({
        title: 'Kairo backup JSON',
        message: exportDataJson(),
      });
    } catch {
      setExportModalOpen(true);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.colors.text }]}>Insights</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            On-device usage synced from system stats
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh device usage stats"
          onPress={() => {
            hapticSelection();
            syncNativeUsageStats().catch(() => {});
          }}
          style={[
            styles.refreshBtn,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}>
          <RefreshCw size={18} color={theme.colors.text} />
        </Pressable>
      </View>

      {/* Unified 2x2 hairline metrics table */}
      <Card style={styles.metricsCard}>
        <View style={styles.metricsRow}>
          <View
            style={[
              styles.metricCell,
              { borderRightWidth: 1, borderRightColor: theme.colors.border },
            ]}>
            <View style={styles.metricHead}>
              <Flame size={15} color={theme.colors.accent} />
              <Text style={[styles.metricLabel, { color: theme.colors.textSecondary }]}>
                7-day focus
              </Text>
            </View>
            <Text style={[styles.metricVal, { color: theme.colors.text }]}>
              {formatMinutesToHours(totals.focusMin)}
            </Text>
          </View>

          <View style={styles.metricCell}>
            <View style={styles.metricHead}>
              <ShieldCheck size={15} color={theme.colors.success} />
              <Text style={[styles.metricLabel, { color: theme.colors.textSecondary }]}>
                Feeds blocked
              </Text>
            </View>
            <Text style={[styles.metricVal, { color: theme.colors.text }]}>
              {totals.shortsBlocked}
            </Text>
          </View>
        </View>

        <View style={[styles.metricsRow, { borderTopWidth: 1, borderTopColor: theme.colors.border }]}>
          <View
            style={[
              styles.metricCell,
              { borderRightWidth: 1, borderRightColor: theme.colors.border },
            ]}>
            <View style={styles.metricHead}>
              <Smartphone size={15} color={theme.colors.warning} />
              <Text style={[styles.metricLabel, { color: theme.colors.textSecondary }]}>
                Daily screen avg
              </Text>
            </View>
            <Text style={[styles.metricVal, { color: theme.colors.text }]}>
              {formatMinutesToHours(totals.avgScreenMin)}
            </Text>
          </View>

          <View style={styles.metricCell}>
            <View style={styles.metricHead}>
              <Flame size={15} color={theme.colors.warning} />
              <Text style={[styles.metricLabel, { color: theme.colors.textSecondary }]}>
                Current streak
              </Text>
            </View>
            <Text style={[styles.metricVal, { color: theme.colors.text }]}>
              {streak} {streak === 1 ? 'day' : 'days'}
            </Text>
          </View>
        </View>
      </Card>

      {/* 7-day focus vs screen time chart */}
      <Card style={styles.card}>
        <SectionHeader
          title="7-day focus vs. screen time"
          subtitle="Compare daily deep focus against tracked screen time"
        />

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: theme.colors.accent }]} />
            <Text style={[styles.legendText, { color: theme.colors.textSecondary }]}>
              Deep focus
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: theme.colors.border }]} />
            <Text style={[styles.legendText, { color: theme.colors.textSecondary }]}>
              Screen time
            </Text>
          </View>
        </View>

        <View style={styles.chartWrap}>
          <Svg
            width="100%"
            height={chartHeight + 28}
            viewBox={`0 0 ${chartWidth} ${chartHeight + 28}`}>
            {last7.map((point, idx) => {
              const xBase = idx * slotWidth + 6;
              const barW = Math.max(10, (slotWidth - 16) / 2);
              const screenH = Math.max(
                6,
                (point.screenMinutes / maxMinutes) * (chartHeight - 16)
              );
              const focusH = Math.max(
                6,
                (point.focusMinutes / maxMinutes) * (chartHeight - 16)
              );
              const d = new Date(`${point.date}T12:00:00`);
              const dayLabel = WEEKDAY_SHORT[d.getDay()] ?? point.date.slice(-2);

              return (
                <React.Fragment key={point.date}>
                  <Rect
                    x={xBase}
                    y={chartHeight - screenH}
                    width={barW}
                    height={screenH}
                    rx={4}
                    fill={theme.colors.border}
                  />
                  <Rect
                    x={xBase + barW + 3}
                    y={chartHeight - focusH}
                    width={barW}
                    height={focusH}
                    rx={4}
                    fill={theme.colors.accent}
                  />
                  <SvgText
                    x={xBase + barW + 1}
                    y={chartHeight + 19}
                    fontSize={11}
                    fill={theme.colors.textMuted}
                    textAnchor="middle">
                    {dayLabel}
                  </SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
        </View>
      </Card>

      {/* App usage breakdown */}
      <Card style={styles.listCard}>
        <View style={styles.cardHeadPad}>
          <SectionHeader
            title="App usage today"
            subtitle="Tracked time against your daily limits"
          />
        </View>
        {sortedApps.map((app) => {
          const maxApp = Math.max(1, sortedApps[0]?.usedMinutesToday ?? 1);
          const pct = Math.round((app.usedMinutesToday / maxApp) * 100);
          return (
            <View
              key={app.id}
              style={[styles.appBarRow, { borderTopColor: theme.colors.border }]}>
              <View style={styles.appBarTop}>
                <Text style={[styles.appName, { color: theme.colors.text }]}>
                  {app.displayName}
                </Text>
                <Text style={[styles.appMinutes, { color: theme.colors.textSecondary }]}>
                  {app.usedMinutesToday}m
                  {app.dailyLimitMinutes > 0 ? ` / ${app.dailyLimitMinutes}m` : ''}
                </Text>
              </View>
              <View style={[styles.barTrack, { backgroundColor: theme.colors.surfaceElevated }]}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${pct}%`,
                      backgroundColor: app.isBlocked
                        ? theme.colors.danger
                        : theme.colors.accent,
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </Card>

      {/* Open JSON Backup & Restore */}
      <Card style={styles.card}>
        <SectionHeader
          title="Backup & restore"
          subtitle="Export rules, schedules, whitelists, and history as plain JSON"
        />
        <View style={styles.exportBtns}>
          <PrimaryButton
            label="View JSON"
            variant="secondary"
            icon={<Download size={16} color={theme.colors.text} />}
            onPress={() => setExportModalOpen(true)}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            label="Share backup"
            icon={<Share2 size={16} color={theme.colors.accentText} />}
            onPress={handleShareExport}
            style={{ flex: 1 }}
          />
        </View>
        <PrimaryButton
          label="Restore from JSON"
          variant="secondary"
          icon={<Upload size={16} color={theme.colors.text} />}
          onPress={() => {
            setImportStatus(null);
            setImportModalOpen(true);
          }}
        />
      </Card>

      <Modal visible={importModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.colors.bg, borderColor: theme.colors.border },
            ]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                Restore backup
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close restore dialog"
                onPress={() => setImportModalOpen(false)}
                style={styles.closeBtn}>
                <X size={20} color={theme.colors.text} />
              </Pressable>
            </View>
            <Text style={[styles.modalSub, { color: theme.colors.textSecondary }]}>
              Paste a Kairo JSON export to restore your apps, schedules, YouTube channels, theme,
              and history.
            </Text>
            <TextInput
              value={importDraft}
              onChangeText={setImportDraft}
              multiline
              placeholder='{"app":"Kairo","data":{...}}'
              placeholderTextColor={theme.colors.textMuted}
              style={[
                styles.importInput,
                {
                  backgroundColor: theme.colors.surfaceElevated,
                  borderColor: theme.colors.border,
                  color: theme.colors.text,
                },
              ]}
            />
            {importStatus ? (
              <Text style={{ color: theme.colors.warning, fontSize: 13, fontWeight: '600' }}>
                {importStatus}
              </Text>
            ) : null}
            <PrimaryButton
              label="Restore backup"
              onPress={() => {
                const res = importDataJson(importDraft);
                if (res.ok) {
                  setImportDraft('');
                  setImportModalOpen(false);
                  if (Platform.OS !== 'web') {
                    Alert.alert('Kairo', 'Backup restored and synced to native shield.');
                  }
                } else {
                  setImportStatus(res.error ?? 'Invalid JSON');
                }
              }}
            />
          </View>
        </View>
      </Modal>

      <Modal visible={exportModalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.colors.bg, borderColor: theme.colors.border },
            ]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.colors.text }]}>JSON export</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close export dialog"
                onPress={() => setExportModalOpen(false)}
                style={styles.closeBtn}>
                <X size={20} color={theme.colors.text} />
              </Pressable>
            </View>
            <ScrollView style={styles.jsonScroll}>
              <Text selectable style={[styles.jsonText, { color: theme.colors.textSecondary }]}>
                {exportDataJson()}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACE.md,
  },
  refreshBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  metricsCard: {
    padding: 0,
    overflow: 'hidden',
  },
  metricsRow: {
    flexDirection: 'row',
  },
  metricCell: {
    flex: 1,
    padding: SPACE.lg,
    gap: SPACE.sm,
  },
  metricHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metricLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  metricVal: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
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
  legendRow: {
    flexDirection: 'row',
    gap: SPACE.lg,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 13,
    fontWeight: '600',
  },
  chartWrap: {
    width: '100%',
    alignItems: 'center',
  },
  appBarRow: {
    borderTopWidth: 1,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.sm,
  },
  appBarTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  appName: {
    fontSize: 15,
    fontWeight: '600',
  },
  appMinutes: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
  exportBtns: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(6, 10, 18, 0.78)',
    padding: SPACE.lg,
  },
  modalCard: {
    maxHeight: '80%',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  modalSub: {
    fontSize: 14,
    lineHeight: 20,
  },
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jsonScroll: {
    maxHeight: 420,
  },
  jsonText: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  importInput: {
    minHeight: 160,
    maxHeight: 260,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACE.md,
    fontSize: 13,
    textAlignVertical: 'top',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
});
