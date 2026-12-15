import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  CheckCircle2,
  GraduationCap,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldOff,
  Smartphone,
  Trash2,
  Wind,
  X,
} from 'lucide-react-native';
import { KairoBlocker, isNativeBlockerLinked } from '@kairo/blocker';
import { MindfulPauseModal } from '@/components/MindfulPauseModal';
import {
  Card,
  Chip,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SettingSwitchRow,
} from '@/components/ui';
import {
  getAppEffectiveBlockStatus,
  isScheduleCurrentlyActive,
  isSleepModeCurrentlyActive,
} from '@/services/rulesEngine';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';

export default function BlockerScreen() {
  const theme = useKairoTheme();
  const [newChannel, setNewChannel] = useState('');
  const [newAppName, setNewAppName] = useState('');
  const [newAppPkg, setNewAppPkg] = useState('');
  const [pausePreviewOpen, setPausePreviewOpen] = useState(false);
  const [appPickerOpen, setAppPickerOpen] = useState(false);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerFilter, setPickerFilter] = useState<'all' | 'user' | 'system'>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const apps = useKairoStore((s) => s.apps);
  const installedApps = useKairoStore((s) => s.installedApps);
  const schedules = useKairoStore((s) => s.schedules);
  const sleepMode = useKairoStore((s) => s.sleepMode);
  const isFocusSessionRunning = useKairoStore((s) => s.isFocusSessionRunning);
  const shortForm = useKairoStore((s) => s.shortForm);
  const youtubeStudyMode = useKairoStore((s) => s.youtubeStudyMode);
  const mindfulPause = useKairoStore((s) => s.mindfulPause);
  const strictMode = useKairoStore((s) => s.strictMode);
  const permissions = useKairoStore((s) => s.permissions);

  const toggleAppBlocked = useKairoStore((s) => s.toggleAppBlocked);
  const toggleAppMindfulPause = useKairoStore((s) => s.toggleAppMindfulPause);
  const setAppDailyLimit = useKairoStore((s) => s.setAppDailyLimit);
  const addCustomApp = useKairoStore((s) => s.addCustomApp);
  const removeApp = useKairoStore((s) => s.removeApp);
  const toggleShortForm = useKairoStore((s) => s.toggleShortForm);
  const updateYoutubeStudyMode = useKairoStore((s) => s.updateYoutubeStudyMode);
  const addYoutubeWhitelistChannel = useKairoStore((s) => s.addYoutubeWhitelistChannel);
  const removeYoutubeWhitelistChannel = useKairoStore((s) => s.removeYoutubeWhitelistChannel);
  const updateMindfulPause = useKairoStore((s) => s.updateMindfulPause);
  const updateStrictMode = useKairoStore((s) => s.updateStrictMode);
  const startStrictLock = useKairoStore((s) => s.startStrictLock);
  const updateSleepMode = useKairoStore((s) => s.updateSleepMode);
  const toggleSleepModeApp = useKairoStore((s) => s.toggleSleepModeApp);
  const toggleScheduleApp = useKairoStore((s) => s.toggleScheduleApp);
  const refreshPermissions = useKairoStore((s) => s.refreshPermissions);
  const syncNativeUsageStats = useKairoStore((s) => s.syncNativeUsageStats);
  const loadInstalledApps = useKairoStore((s) => s.loadInstalledApps);
  const emergencyUnblockAll = useKairoStore((s) => s.emergencyUnblockAll);

  const sleepActive = isSleepModeCurrentlyActive(sleepMode);
  const strictLockActive = Boolean(
    strictMode.activeUntilTimestamp && strictMode.activeUntilTimestamp > nowMs
  );

  useEffect(() => {
    if (!strictMode.activeUntilTimestamp) return;
    const id = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(id);
  }, [strictMode.activeUntilTimestamp]);
  const activeSchedules = useMemo(
    () => schedules.filter((sc) => isScheduleCurrentlyActive(sc)),
    [schedules]
  );

  const filteredInstalledApps = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return installedApps.filter((a) => {
      if (pickerFilter === 'system' && !a.isSystemApp) return false;
      if (pickerFilter === 'user' && a.isSystemApp) return false;
      if (!q) return true;
      return (
        a.displayName.toLowerCase().includes(q) ||
        a.packageName.toLowerCase().includes(q)
      );
    });
  }, [installedApps, pickerQuery, pickerFilter]);

  const handleOpenInstalledPicker = async () => {
    setAppPickerOpen(true);
    setPickerLoading(true);
    try {
      await loadInstalledApps();
    } finally {
      setPickerLoading(false);
    }
  };

  const handleAddChannel = () => {
    if (!newChannel.trim()) return;
    addYoutubeWhitelistChannel(newChannel);
    setNewChannel('');
  };

  const handleAddApp = () => {
    if (!newAppName.trim()) return;
    addCustomApp(newAppName, newAppPkg, 0);
    setNewAppName('');
    setNewAppPkg('');
  };

  const handleAppTogglePress = (appId: string, reasons: string[], isManuallyBlocked: boolean) => {
    if (isManuallyBlocked) {
      toggleAppBlocked(appId);
      return;
    }
    if (reasons.length === 1 && reasons[0] === 'Sleep Mode') {
      toggleSleepModeApp(appId);
      return;
    }
    if (reasons.length === 1 && reasons[0] === 'Daily Limit') {
      const app = apps.find((a) => a.id === appId);
      if (app) {
        setAppDailyLimit(appId, app.usedMinutesToday + 15);
      }
      return;
    }
    const matchingSchedule = activeSchedules.find((sc) => reasons.includes(sc.name));
    if (reasons.length === 1 && matchingSchedule) {
      toggleScheduleApp(matchingSchedule.id, appId);
      return;
    }
    toggleAppBlocked(appId);
  };

  return (
    <ScreenContainer>
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.colors.text }]}>App & Feed Blocker</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Granular Shorts/Reels shields, YouTube Study Mode, limits & strict locks
          </Text>
        </View>
      </View>

      {/* Active Global Lock Banner (so user always knows WHY apps are blocked) */}
      {sleepActive || activeSchedules.length > 0 || isFocusSessionRunning ? (
        <Card
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.warningSoft,
              borderColor: theme.colors.warning,
            },
          ]}>
          <SectionHeader
            title="Active Automatic Lock"
            subtitle={[
              sleepActive ? 'Sleep Mode is active right now' : null,
              activeSchedules.length > 0
                ? `Schedule active: ${activeSchedules.map((s) => s.name).join(', ')}`
                : null,
              isFocusSessionRunning ? 'Focus Session is locking tracked apps' : null,
            ]
              .filter(Boolean)
              .join(' • ')}
          />
          <View style={styles.bannerBtns}>
            {sleepActive ? (
              <PrimaryButton
                label="Turn Off Sleep Mode"
                variant="secondary"
                onPress={() => updateSleepMode({ enabled: false })}
                style={{ flex: 1 }}
              />
            ) : null}
            <PrimaryButton
              label="Unblock All Apps"
              variant="danger"
              icon={<ShieldOff size={15} color={theme.colors.danger} />}
              onPress={() => {
                emergencyUnblockAll().catch(() => {});
              }}
              style={{ flex: 1 }}
            />
          </View>
        </Card>
      ) : null}

      {/* Native Engine Permissions Card */}
      <Card style={styles.card}>
        <SectionHeader
          title="Native Shield Engine"
          subtitle={
            isNativeBlockerLinked
              ? `Connected to ${Platform.OS.toUpperCase()} system blocker`
              : 'Rules synced locally — install native build to activate OS shield'
          }
          right={
            <View style={styles.permRight}>
              <Pressable
                onPress={async () => {
                  await refreshPermissions();
                  await syncNativeUsageStats();
                }}
                style={[
                  styles.refreshBtn,
                  { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                ]}>
                <RefreshCw size={14} color={theme.colors.text} />
              </Pressable>
              <Chip
                label={isNativeBlockerLinked ? 'Linked' : 'Preview'}
                selected
                tone={isNativeBlockerLinked ? 'success' : 'warning'}
              />
            </View>
          }
        />

        {Platform.OS === 'ios' ? (
          <View style={styles.permActions}>
            <PrimaryButton
              label={
                permissions.iosFamilyControls
                  ? 'Screen Time Authorized'
                  : 'Authorize Apple Screen Time'
              }
              variant={permissions.iosFamilyControls ? 'secondary' : 'primary'}
              icon={<Smartphone size={16} color={theme.colors.accentText} />}
              onPress={async () => {
                await KairoBlocker.requestIOSFamilyControlsAuth();
                await refreshPermissions();
              }}
            />
            <PrimaryButton
              label="Select iOS Apps (FamilyActivityPicker)"
              variant="secondary"
              onPress={() => KairoBlocker.presentIOSAppPicker()}
            />
          </View>
        ) : (
          <View style={styles.permGrid}>
            {[
              {
                label: 'Accessibility (Shorts/Block)',
                ok: permissions.accessibilityService,
                action: () => KairoBlocker.openAccessibilitySettings(),
              },
              {
                label: 'Usage Access (Timers)',
                ok: permissions.usageStats,
                action: () => KairoBlocker.requestUsageStatsPermission(),
              },
              {
                label: 'Display Overlay (Pause)',
                ok: permissions.overlayPermission,
                action: () => KairoBlocker.requestOverlayPermission(),
              },
              {
                label: 'Device Admin (Anti-Uninstall)',
                ok: permissions.deviceAdmin,
                action: () => KairoBlocker.requestDeviceAdminPermission(),
              },
            ].map((perm) => (
              <Pressable
                key={perm.label}
                onPress={async () => {
                  await perm.action();
                  await refreshPermissions();
                }}
                style={[
                  styles.permRow,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: perm.ok ? theme.colors.success : theme.colors.border,
                  },
                ]}>
                <Text style={[styles.permLabel, { color: theme.colors.text }]}>
                  {perm.label}
                </Text>
                <View style={styles.permStatus}>
                  {perm.ok ? (
                    <View style={styles.grantedWrap}>
                      <CheckCircle2 size={15} color={theme.colors.success} />
                      <Text style={[styles.grantedText, { color: theme.colors.success }]}>
                        Active
                      </Text>
                    </View>
                  ) : (
                    <Text style={[styles.permEnable, { color: theme.colors.accent }]}>
                      Grant
                    </Text>
                  )}
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      {/* App Limits & Block Rules */}
      <Card style={styles.card}>
        <SectionHeader
          title="App Limits & Instant Block"
          subtitle="Block apps immediately, set daily caps, or add installed apps"
          right={
            Platform.OS === 'android' ? (
              <Pressable
                onPress={handleOpenInstalledPicker}
                style={[styles.pickBtn, { backgroundColor: theme.colors.accentSoft }]}>
                <Smartphone size={14} color={theme.colors.accent} />
                <Text style={[styles.pickBtnText, { color: theme.colors.accent }]}>
                  Pick Apps
                </Text>
              </Pressable>
            ) : null
          }
        />

        <View style={styles.inlineInputRow}>
          <TextInput
            value={newAppName}
            onChangeText={setNewAppName}
            placeholder="App name (e.g. Discord)"
            placeholderTextColor={theme.colors.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
                color: theme.colors.text,
              },
            ]}
          />
          <TextInput
            value={newAppPkg}
            onChangeText={setNewAppPkg}
            placeholder="Package (optional)"
            placeholderTextColor={theme.colors.textMuted}
            autoCapitalize="none"
            style={[
              styles.input,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
                color: theme.colors.text,
              },
            ]}
          />
          <Pressable
            onPress={handleAddApp}
            style={[styles.addBtn, { backgroundColor: theme.colors.accent }]}>
            <Plus size={18} color={theme.colors.accentText} />
          </Pressable>
        </View>

        <View style={styles.appsList}>
          {apps.map((app) => {
            const status = getAppEffectiveBlockStatus({
              app,
              schedules,
              sleepMode,
              isFocusSessionRunning,
            });
            const badgeText = status.isEffectivelyBlocked
              ? status.reasons[0] === 'Manual'
                ? 'Blocked'
                : `Blocked (${status.reasons[0]})`
              : 'Allowed';

            return (
              <View
                key={app.id}
                style={[styles.appItem, { borderColor: theme.colors.border }]}>
                <View style={styles.appTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.appName, { color: theme.colors.text }]}>
                      {app.displayName}
                    </Text>
                    <Text style={[styles.appPkg, { color: theme.colors.textMuted }]}>
                      {app.packageName} • {app.usedMinutesToday}m today
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => handleAppTogglePress(app.id, status.reasons, app.isBlocked)}
                    style={[
                      styles.blockPill,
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
                        styles.blockPillText,
                        {
                          color: status.isEffectivelyBlocked
                            ? theme.colors.danger
                            : theme.colors.textSecondary,
                        },
                      ]}>
                      {badgeText}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => removeApp(app.id)} style={{ padding: 4 }}>
                    <Trash2 size={16} color={theme.colors.textMuted} />
                  </Pressable>
                </View>

                <View style={styles.appBottomRow}>
                  <View style={styles.limitControls}>
                    <Text style={[styles.limitLabel, { color: theme.colors.textSecondary }]}>
                      Daily limit:
                    </Text>
                    <Pressable
                      onPress={() => setAppDailyLimit(app.id, app.dailyLimitMinutes - 5)}
                      style={[styles.miniBtn, { backgroundColor: theme.colors.surfaceElevated }]}>
                      <Minus size={13} color={theme.colors.text} />
                    </Pressable>
                    <Text style={[styles.limitVal, { color: theme.colors.text }]}>
                      {app.dailyLimitMinutes > 0 ? `${app.dailyLimitMinutes}m` : 'None'}
                    </Text>
                    <Pressable
                      onPress={() => setAppDailyLimit(app.id, app.dailyLimitMinutes + 5)}
                      style={[styles.miniBtn, { backgroundColor: theme.colors.surfaceElevated }]}>
                      <Plus size={13} color={theme.colors.text} />
                    </Pressable>
                  </View>

                  <Chip
                    label="Mindful Pause"
                    selected={app.enableMindfulPause}
                    onPress={() => toggleAppMindfulPause(app.id)}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </Card>

      {/* Short-Form Video Blocker */}
      <Card style={styles.card}>
        <SectionHeader
          title="Short-Form Feed Blocker"
          subtitle="Block infinite vertical feeds without blocking the entire app"
          right={<ShieldAlert size={20} color={theme.colors.accent} />}
        />
        <SettingSwitchRow
          title="YouTube Shorts"
          subtitle="Instantly redirects away from Shorts shelf & player"
          value={shortForm.youtubeShorts}
          onValueChange={() => toggleShortForm('youtubeShorts')}
        />
        <SettingSwitchRow
          title="Instagram Reels"
          subtitle="Blocks Reels tab and Reels player while keeping DMs accessible"
          value={shortForm.instagramReels}
          onValueChange={() => toggleShortForm('instagramReels')}
        />
        <SettingSwitchRow
          title="TikTok Feed"
          subtitle="Shields the For You short-form stream"
          value={shortForm.tiktok}
          onValueChange={() => toggleShortForm('tiktok')}
        />
        <SettingSwitchRow
          title="Snapchat Spotlight"
          subtitle="Hides Spotlight while preserving chats"
          value={shortForm.snapchatSpotlight}
          onValueChange={() => toggleShortForm('snapchatSpotlight')}
        />
        <SettingSwitchRow
          title="Reddit Popular / Home"
          subtitle="Prevents endless feed scrolling"
          value={shortForm.redditFeed}
          onValueChange={() => toggleShortForm('redditFeed')}
        />
        <SettingSwitchRow
          title="X (Twitter) Home & For You Feed"
          subtitle="Blocks X Home timeline while keeping Search & DMs accessible"
          value={shortForm.xFeed}
          onValueChange={() => toggleShortForm('xFeed')}
        />
      </Card>

      {/* YouTube Study Mode */}
      <Card style={styles.card}>
        <SectionHeader
          title="YouTube Study Mode"
          subtitle="Turn YouTube into a distraction-free lecture player"
          right={<GraduationCap size={20} color={theme.colors.success} />}
        />
        <SettingSwitchRow
          title="Enable Study Mode"
          subtitle="Blocks Shorts, Home feed, miniplayer & any channel not in your whitelist"
          value={youtubeStudyMode.enabled}
          onValueChange={(enabled) => updateYoutubeStudyMode({ enabled })}
        />
        {youtubeStudyMode.enabled ? (
          <View style={styles.studySub}>
            <SettingSwitchRow
              title="Block Home Feed"
              value={youtubeStudyMode.blockHomeFeed}
              onValueChange={(blockHomeFeed) => updateYoutubeStudyMode({ blockHomeFeed })}
            />
            <SettingSwitchRow
              title="Block Comments"
              value={youtubeStudyMode.blockComments}
              onValueChange={(blockComments) => updateYoutubeStudyMode({ blockComments })}
            />
            <SettingSwitchRow
              title="Block Up-Next Recommendations"
              value={youtubeStudyMode.blockRecommendations}
              onValueChange={(blockRecommendations) =>
                updateYoutubeStudyMode({ blockRecommendations })
              }
            />

            <Text style={[styles.subLabel, { color: theme.colors.textSecondary }]}>
              WHITELISTED CHANNELS
            </Text>
            <View style={styles.chipsWrap}>
              {youtubeStudyMode.whitelistedChannels.map((ch) => (
                <Pressable
                  key={ch}
                  onPress={() => removeYoutubeWhitelistChannel(ch)}
                  style={[
                    styles.removableChip,
                    {
                      backgroundColor: theme.colors.successSoft,
                      borderColor: theme.colors.success,
                    },
                  ]}>
                  <Text style={[styles.removableChipText, { color: theme.colors.success }]}>
                    {ch}
                  </Text>
                  <X size={13} color={theme.colors.success} />
                </Pressable>
              ))}
            </View>

            <View style={styles.inlineInputRow}>
              <TextInput
                value={newChannel}
                onChangeText={setNewChannel}
                placeholder="Add channel (e.g. Veritasium)"
                placeholderTextColor={theme.colors.textMuted}
                onSubmitEditing={handleAddChannel}
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: theme.colors.border,
                    color: theme.colors.text,
                  },
                ]}
              />
              <Pressable
                onPress={handleAddChannel}
                style={[styles.addBtn, { backgroundColor: theme.colors.accent }]}>
                <Plus size={18} color={theme.colors.accentText} />
              </Pressable>
            </View>
          </View>
        ) : null}
      </Card>

      {/* Mindful Pause Settings */}
      <Card style={styles.card}>
        <SectionHeader
          title="Mindful Pause & Friction"
          subtitle="Pause impulsive app opens with a calm breathing gate"
          right={<Wind size={20} color={theme.colors.accent} />}
        />
        <SettingSwitchRow
          title="Enable Mindful Pause Overlay"
          value={mindfulPause.enabled}
          onValueChange={(enabled) => updateMindfulPause({ enabled })}
        />
        <View style={styles.chipsWrap}>
          {[5, 10, 15, 30].map((sec) => (
            <Chip
              key={sec}
              label={`${sec}s delay`}
              selected={mindfulPause.durationSeconds === sec}
              onPress={() => updateMindfulPause({ durationSeconds: sec })}
            />
          ))}
        </View>
        <TextInput
          value={mindfulPause.customMessage}
          onChangeText={(customMessage) => updateMindfulPause({ customMessage })}
          placeholder="Reflection prompt shown during pause"
          placeholderTextColor={theme.colors.textMuted}
          style={[
            styles.input,
            {
              backgroundColor: theme.colors.surfaceElevated,
              borderColor: theme.colors.border,
              color: theme.colors.text,
            },
          ]}
        />
        <PrimaryButton
          label="Test Mindful Pause Overlay"
          variant="secondary"
          icon={<Wind size={16} color={theme.colors.text} />}
          onPress={() => setPausePreviewOpen(true)}
        />
      </Card>

      {/* Strict Mode Protection */}
      <Card style={styles.card}>
        <SectionHeader
          title="Strict Mode (No-Loophole)"
          subtitle={
            strictLockActive && strictMode.activeUntilTimestamp
              ? `Locked until ${new Date(strictMode.activeUntilTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : 'Hardens Kairo against impulsive bypassing during locks'
          }
          right={<Lock size={20} color={theme.colors.danger} />}
        />
        <SettingSwitchRow
          title="Enable Strict Mode"
          subtitle="Automatically locks Focus sessions so they cannot be paused or exited early"
          value={strictMode.enabled}
          disabled={strictLockActive}
          onValueChange={(enabled) => updateStrictMode({ enabled })}
        />
        <SettingSwitchRow
          title="Prevent Uninstall During Lock"
          subtitle="Requires Android Device Admin or iOS ManagedSettings app removal lock"
          value={strictMode.preventUninstall}
          disabled={strictLockActive}
          onValueChange={(preventUninstall) => updateStrictMode({ preventUninstall })}
        />
        <SettingSwitchRow
          title="Block Device Settings Tampering"
          subtitle="Prevents force-stopping AccessibilityService mid-session"
          value={strictMode.blockDeviceSettings}
          disabled={strictLockActive}
          onValueChange={(blockDeviceSettings) => updateStrictMode({ blockDeviceSettings })}
        />
        <Text style={[styles.subLabel, { color: theme.colors.textSecondary }]}>
          QUICK STANDALONE STRICT LOCK
        </Text>
        <View style={styles.chipsWrap}>
          {[
            { label: 'Lock 30m', sec: 30 * 60 },
            { label: 'Lock 1h', sec: 60 * 60 },
            { label: 'Lock 2h', sec: 120 * 60 },
          ].map((opt) => (
            <Chip
              key={opt.label}
              label={opt.label}
              tone="danger"
              selected={strictLockActive}
              onPress={() => {
                setNowMs(Date.now());
                startStrictLock(opt.sec);
              }}
            />
          ))}
        </View>
      </Card>

      {/* Installed Android Apps Picker Modal */}
      <Modal visible={appPickerOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: theme.colors.bg, borderColor: theme.colors.border },
            ]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                  Installed & System Apps
                </Text>
                <Text style={{ color: theme.colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                  Includes Play Store, Contacts, Phone & more (emergency calls stay accessible)
                </Text>
              </View>
              <Pressable onPress={() => setAppPickerOpen(false)}>
                <X size={20} color={theme.colors.text} />
              </Pressable>
            </View>

            <View style={styles.chipsWrap}>
              <Chip
                label="All"
                selected={pickerFilter === 'all'}
                onPress={() => setPickerFilter('all')}
              />
              <Chip
                label="User Apps"
                selected={pickerFilter === 'user'}
                onPress={() => setPickerFilter('user')}
              />
              <Chip
                label="System Apps"
                selected={pickerFilter === 'system'}
                onPress={() => setPickerFilter('system')}
              />
            </View>

            <View
              style={[
                styles.searchWrap,
                {
                  backgroundColor: theme.colors.surfaceElevated,
                  borderColor: theme.colors.border,
                },
              ]}>
              <Search size={16} color={theme.colors.textMuted} />
              <TextInput
                value={pickerQuery}
                onChangeText={setPickerQuery}
                placeholder="Search installed apps..."
                placeholderTextColor={theme.colors.textMuted}
                style={[styles.searchInput, { color: theme.colors.text }]}
              />
            </View>

            {pickerLoading ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator color={theme.colors.accent} />
                <Text style={{ color: theme.colors.textSecondary }}>Loading installed apps...</Text>
              </View>
            ) : (
              <ScrollView contentContainerStyle={styles.pickerList}>
                {filteredInstalledApps.length === 0 ? (
                  <Text style={{ color: theme.colors.textSecondary, textAlign: 'center' }}>
                    No matching installed apps found.
                  </Text>
                ) : (
                  filteredInstalledApps.map((item) => {
                    const existing = apps.find((a) => a.packageName === item.packageName);
                    const isAlreadyBlocked = existing?.isBlocked ?? false;
                    return (
                      <View
                        key={item.packageName}
                        style={[
                          styles.pickerItem,
                          {
                            backgroundColor: theme.colors.surface,
                            borderColor: isAlreadyBlocked
                              ? theme.colors.danger
                              : existing
                                ? theme.colors.success
                                : theme.colors.border,
                          },
                        ]}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.appName, { color: theme.colors.text }]}>
                            {item.displayName}{' '}
                            {item.isSystemApp ? (
                              <Text style={{ color: theme.colors.warning, fontSize: 11 }}>
                                [System]
                              </Text>
                            ) : null}
                          </Text>
                          <Text style={[styles.appPkg, { color: theme.colors.textMuted }]}>
                            {item.packageName}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => {
                            if (existing) {
                              toggleAppBlocked(existing.id);
                            } else {
                              addCustomApp(item.displayName, item.packageName, 0, item.category, true);
                            }
                          }}
                          style={[
                            styles.blockPill,
                            {
                              backgroundColor: isAlreadyBlocked
                                ? theme.colors.dangerSoft
                                : theme.colors.accentSoft,
                              borderColor: isAlreadyBlocked
                                ? theme.colors.danger
                                : theme.colors.accent,
                            },
                          ]}>
                          <Text
                            style={{
                              color: isAlreadyBlocked
                                ? theme.colors.danger
                                : theme.colors.accent,
                              fontWeight: '700',
                              fontSize: 12,
                            }}>
                            {isAlreadyBlocked ? 'Blocked' : '+ Block'}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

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
    alignItems: 'center',
    justifyContent: 'space-between',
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
  card: {
    gap: 12,
  },
  bannerBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  permRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  refreshBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permActions: {
    gap: 10,
  },
  permGrid: {
    gap: 8,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  permLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  permStatus: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  grantedWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  grantedText: {
    fontSize: 12,
    fontWeight: '700',
  },
  permEnable: {
    fontSize: 13,
    fontWeight: '700',
  },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pickBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  studySub: {
    gap: 10,
    paddingTop: 6,
  },
  subLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 4,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  removableChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  removableChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  inlineInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  addBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appsList: {
    gap: 12,
  },
  appItem: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 10,
  },
  appTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  appName: {
    fontSize: 15,
    fontWeight: '700',
  },
  appPkg: {
    fontSize: 11,
    marginTop: 2,
  },
  blockPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  blockPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  appBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  limitControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  limitLabel: {
    fontSize: 12,
  },
  miniBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  limitVal: {
    minWidth: 38,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.68)',
  },
  modalSheet: {
    height: '82%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '800',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  pickerList: {
    gap: 8,
    paddingBottom: 24,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
});
