import React, { useMemo, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { Download, Flame, RefreshCw, Share2, ShieldCheck, Smartphone, Upload, X } from 'lucide-react-native';
import { Card, PrimaryButton, ScreenContainer, SectionHeader } from '@/components/ui';
import {
  WEEKDAY_SHORT,
  computeFocusStreak,
  formatMinutesToHours,
} from '@/services/rulesEngine';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';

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

  const chartHeight = 150;
  const chartWidth = 310;
  const slotWidth = chartWidth / Math.max(1, last7.length);

  const handleShareExport = async () => {
    try {
      await Share.share({
        title: 'Kairo Backup JSON',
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
          <Text style={[styles.title, { color: theme.colors.text }]}>Insights & Reports</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            100% local analytics • Synced from device Usage Stats
          </Text>
        </View>
        <Pressable
          onPress={() => {
            syncNativeUsageStats().catch(() => {});
          }}
          style={[
            styles.refreshBtn,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}>
          <RefreshCw size={18} color={theme.colors.text} />
        </Pressable>
      </View>

      {/* Summary 2x2 Grid */}
      <View style={styles.statsGrid}>
        <Card style={styles.statCard}>
          <Flame size={18} color={theme.colors.success} />
          <Text style={[styles.statVal, { color: theme.colors.text }]}>
            {formatMinutesToHours(totals.focusMin)}
          </Text>
          <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
            7-day Focus Time
          </Text>
        </Card>

        <Card style={styles.statCard}>
          <ShieldCheck size={18} color={theme.colors.accent} />
          <Text style={[styles.statVal, { color: theme.colors.text }]}>
            {totals.shortsBlocked}
          </Text>
          <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
            Shorts/Reels Blocked
          </Text>
        </Card>

        <Card style={styles.statCard}>
          <Smartphone size={18} color={theme.colors.warning} />
          <Text style={[styles.statVal, { color: theme.colors.text }]}>
            {formatMinutesToHours(totals.avgScreenMin)}
          </Text>
          <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
            Avg Daily Screen
          </Text>
        </Card>

        <Card style={styles.statCard}>
          <Flame size={18} color={theme.colors.danger} />
          <Text style={[styles.statVal, { color: theme.colors.text }]}>{streak} days</Text>
          <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>
            Current Streak
          </Text>
        </Card>
      </View>

      {/* 7-Day Focus vs Screen Time Chart */}
      <Card style={styles.card}>
        <SectionHeader
          title="7-Day Focus vs. Screen Time"
          subtitle="Track distraction decline alongside deep work growth"
        />

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: theme.colors.accent }]} />
            <Text style={[styles.legendText, { color: theme.colors.textSecondary }]}>
              Deep Focus
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: theme.colors.border }]} />
            <Text style={[styles.legendText, { color: theme.colors.textSecondary }]}>
              Screen Time
            </Text>
          </View>
        </View>

        <View style={styles.chartWrap}>
          <Svg width="100%" height={chartHeight + 28} viewBox={`0 0 ${chartWidth} ${chartHeight + 28}`}>
            {last7.map((point, idx) => {
              const xBase = idx * slotWidth + 6;
              const barW = Math.max(10, (slotWidth - 16) / 2);
              const screenH = Math.max(6, (point.screenMinutes / maxMinutes) * (chartHeight - 16));
              const focusH = Math.max(6, (point.focusMinutes / maxMinutes) * (chartHeight - 16));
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
                    y={chartHeight + 18}
                    fontSize={10}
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

      {/* Top Distracting Apps Breakdown */}
      <Card style={styles.card}>
        <SectionHeader
          title="App Usage Breakdown"
          subtitle="Today's tracked usage vs daily caps"
        />
        {sortedApps.map((app) => {
          const maxApp = Math.max(1, sortedApps[0]?.usedMinutesToday ?? 1);
          const pct = Math.round((app.usedMinutesToday / maxApp) * 100);
          return (
            <View key={app.id} style={styles.appBarRow}>
              <View style={styles.appBarTop}>
                <Text style={[styles.appName, { color: theme.colors.text }]}>
                  {app.displayName}
                </Text>
                <Text style={[styles.appMinutes, { color: theme.colors.textSecondary }]}>
                  {app.usedMinutesToday}m
                  {app.dailyLimitMinutes > 0 ? ` / ${app.dailyLimitMinutes}m` : ''}
                </Text>
              </View>
              <View
                style={[styles.barTrack, { backgroundColor: theme.colors.surfaceElevated }]}>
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

      {/* Open Data Export & Import */}
      <Card style={styles.card}>
        <SectionHeader
          title="Backup & Restore (Open JSON)"
          subtitle="Back up your rules, schedules, whitelists & history — or restore on a new phone"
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
            label="Share Backup"
            icon={<Share2 size={16} color={theme.colors.accentText} />}
            onPress={handleShareExport}
            style={{ flex: 1 }}
          />
        </View>
        <PrimaryButton
          label="Import / Restore JSON Backup"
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
                Restore Kairo Backup
              </Text>
              <Pressable onPress={() => setImportModalOpen(false)}>
                <X size={20} color={theme.colors.text} />
              </Pressable>
            </View>
            <Text style={{ color: theme.colors.textSecondary, fontSize: 12 }}>
              Paste a previously exported Kairo JSON backup below to restore your apps, schedules,
              whitelisted channels, themes, and focus history.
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
              <Text style={{ color: theme.colors.warning, fontSize: 12, fontWeight: '700' }}>
                {importStatus}
              </Text>
            ) : null}
            <PrimaryButton
              label="Restore Backup"
              onPress={() => {
                const res = importDataJson(importDraft);
                if (res.ok) {
                  setImportDraft('');
                  setImportModalOpen(false);
                  if (Platform.OS !== 'web') {
                    Alert.alert('Kairo', 'Backup restored and synced to native shield!');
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
              <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                Kairo JSON Export
              </Text>
              <Pressable onPress={() => setExportModalOpen(false)}>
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
    gap: 12,
  },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48.3%',
    gap: 6,
  },
  statVal: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  statLabel: {
    fontSize: 12,
  },
  card: {
    gap: 12,
  },
  legendRow: {
    flexDirection: 'row',
    gap: 16,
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
    fontSize: 12,
    fontWeight: '600',
  },
  chartWrap: {
    width: '100%',
    alignItems: 'center',
  },
  appBarRow: {
    gap: 6,
  },
  appBarTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  appName: {
    fontSize: 14,
    fontWeight: '700',
  },
  appMinutes: {
    fontSize: 12,
    fontWeight: '600',
  },
  barTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  exportBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.72)',
    padding: 20,
  },
  modalCard: {
    maxHeight: '78%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  jsonScroll: {
    maxHeight: 420,
  },
  jsonText: {
    fontSize: 11,
    lineHeight: 16,
  },
  importInput: {
    minHeight: 160,
    maxHeight: 260,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    fontSize: 12,
    textAlignVertical: 'top',
  },
});
