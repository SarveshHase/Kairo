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
  Globe,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldOff,
  Smartphone,
  Trash2,
  Wind,
  X,
} from 'lucide-react-native';
import { KairoBlocker, isNativeBlockerLinked } from '@kairo/blocker';
import { FocusBrowserModal } from '@/components/FocusBrowserModal';
import { MindfulPauseModal } from '@/components/MindfulPauseModal';
import {
  Card,
  Chip,
  Hairline,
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
import { RADIUS, SPACE } from '@/theme/themes';

export default function BlockerScreen() {
  const theme = useKairoTheme();
  const [newChannel, setNewChannel] = useState('');
  const [newAppName, setNewAppName] = useState('');
  const [newAppPkg, setNewAppPkg] = useState('');
  const [pausePreviewOpen, setPausePreviewOpen] = useState(false);
  const [focusBrowserOpen, setFocusBrowserOpen] = useState(false);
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
      <View>
        <Text style={[styles.title, { color: theme.colors.text }]}>Blocker</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          App limits, short-form feeds, YouTube Study Mode, and strict locks
        </Text>
      </View>

      {/* Active Automatic Lock Banner */}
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
            title="Automatic lock active"
            subtitle={[
              sleepActive ? 'Sleep mode active' : null,
              activeSchedules.length > 0
                ? `Schedule: ${activeSchedules.map((s) => s.name).join(', ')}`
                : null,
              isFocusSessionRunning ? 'Focus session running' : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          />
          <View style={styles.bannerBtns}>
            {sleepActive ? (
              <PrimaryButton
                label="Turn off sleep"
                variant="secondary"
                onPress={() => updateSleepMode({ enabled: false })}
                style={{ flex: 1 }}
              />
            ) : null}
            <PrimaryButton
              label="Unblock all"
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

      {/* System Permissions — Flat Hairline Rows */}
      <Card style={styles.listCard}>
        <View style={styles.cardHeadPad}>
          <SectionHeader
            title="System permissions"
            subtitle={
              isNativeBlockerLinked
                ? `Connected to ${Platform.OS === 'ios' ? 'iOS Screen Time' : 'Android Shield'}`
                : 'Install native build to enforce on device'
            }
            right={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Refresh permissions"
                onPress={async () => {
                  await refreshPermissions();
                  await syncNativeUsageStats();
                }}
                style={[
                  styles.iconBtn,
                  { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                ]}>
                <RefreshCw size={16} color={theme.colors.text} />
              </Pressable>
            }
          />
        </View>

        {Platform.OS === 'ios' ? (
          <View style={[styles.iosPermPad, { borderTopColor: theme.colors.border }]}>
            <PrimaryButton
              label={
                permissions.iosFamilyControls
                  ? 'Screen Time authorized'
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
              label="Select iOS apps"
              variant="secondary"
              onPress={() => KairoBlocker.presentIOSAppPicker()}
            />
          </View>
        ) : (
          [
            {
              label: 'Usage access',
              desc: 'Blocks apps, daily limits & schedules (UPI-safe — no Accessibility needed)',
              ok: permissions.usageStats,
              action: () => KairoBlocker.requestUsageStatsPermission(),
            },
            {
              label: 'Display overlay',
              desc: 'Shows the Mindful Pause and block screen',
              ok: permissions.overlayPermission,
              action: () => KairoBlocker.requestOverlayPermission(),
            },
            {
              label: 'Accessibility service (optional)',
              desc: 'Only needed for Reels, Shorts & YouTube Study Mode. Scoped to social apps — toggle off here if your UPI app flags it',
              ok: permissions.accessibilityService,
              action: () => KairoBlocker.openAccessibilitySettings(),
            },
            {
              label: 'Device admin',
              desc: 'Prevents uninstalling Kairo during strict locks',
              ok: permissions.deviceAdmin,
              action: () => KairoBlocker.requestDeviceAdminPermission(),
            },
          ].map((perm) => (
            <Pressable
              key={perm.label}
              accessibilityRole="button"
              onPress={async () => {
                await perm.action();
                await refreshPermissions();
              }}
              style={({ pressed }) => [
                styles.permRow,
                {
                  borderTopColor: theme.colors.border,
                  backgroundColor: pressed ? theme.colors.surfaceElevated : 'transparent',
                },
              ]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.colors.text }]}>{perm.label}</Text>
                <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>
                  {perm.desc}
                </Text>
              </View>
              {perm.ok ? (
                <View style={styles.grantedWrap}>
                  <CheckCircle2 size={16} color={theme.colors.success} />
                  <Text style={[styles.grantedText, { color: theme.colors.success }]}>Active</Text>
                </View>
              ) : (
                <Text style={[styles.grantLink, { color: theme.colors.accent }]}>Grant</Text>
              )}
            </Pressable>
          ))
        )}
      </Card>

      {/* Apps & Daily Limits */}
      <Card style={styles.listCard}>
        <View style={styles.cardHeadPad}>
          <SectionHeader
            title="Apps and daily limits"
            subtitle="Block apps outright, set daily caps, or enable Mindful Pause"
            right={
              Platform.OS === 'android' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={handleOpenInstalledPicker}
                  style={[
                    styles.pickBtn,
                    { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                  ]}>
                  <Smartphone size={15} color={theme.colors.accent} />
                  <Text style={[styles.pickBtnText, { color: theme.colors.text }]}>Pick apps</Text>
                </Pressable>
              ) : null
            }
          />

          <View style={styles.inlineInputRow}>
            <TextInput
              value={newAppName}
              onChangeText={setNewAppName}
              placeholder="App name"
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
              accessibilityRole="button"
              accessibilityLabel="Add app"
              onPress={handleAddApp}
              style={[styles.addBtn, { backgroundColor: theme.colors.accent }]}>
              <Plus size={18} color={theme.colors.accentText} />
            </Pressable>
          </View>
        </View>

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
              : status.reasons[0]
            : 'Allowed';

          return (
            <View
              key={app.id}
              style={[styles.appItem, { borderTopColor: theme.colors.border }]}>
              <View style={styles.appTopRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                    {app.displayName}
                  </Text>
                  <Text style={[styles.appPkg, { color: theme.colors.textMuted }]}>
                    {app.usedMinutesToday}m today · {app.packageName}
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="button"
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
                          : theme.colors.text,
                      },
                    ]}>
                    {badgeText}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${app.displayName}`}
                  onPress={() => removeApp(app.id)}
                  style={styles.deleteBtn}>
                  <Trash2 size={16} color={theme.colors.textMuted} />
                </Pressable>
              </View>

              <View style={styles.appBottomRow}>
                <View style={styles.limitControls}>
                  <Text style={[styles.limitLabel, { color: theme.colors.textSecondary }]}>
                    Daily limit
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Decrease daily limit"
                    onPress={() => setAppDailyLimit(app.id, app.dailyLimitMinutes - 5)}
                    style={[
                      styles.miniBtn,
                      { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                    ]}>
                    <Minus size={14} color={theme.colors.text} />
                  </Pressable>
                  <Text style={[styles.limitVal, { color: theme.colors.text }]}>
                    {app.dailyLimitMinutes > 0 ? `${app.dailyLimitMinutes}m` : 'None'}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Increase daily limit"
                    onPress={() => setAppDailyLimit(app.id, app.dailyLimitMinutes + 5)}
                    style={[
                      styles.miniBtn,
                      { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                    ]}>
                    <Plus size={14} color={theme.colors.text} />
                  </Pressable>
                </View>

                <Chip
                  label="Mindful pause"
                  selected={app.enableMindfulPause}
                  onPress={() => toggleAppMindfulPause(app.id)}
                />
              </View>
            </View>
          );
        })}
      </Card>

      {/* Short-Form Feeds */}
      <Card style={styles.card}>
        <SectionHeader
          title="Short-form feeds"
          subtitle="Block vertical feeds without locking the entire app"
        />
        <SettingSwitchRow
          title="YouTube Shorts"
          subtitle="Redirects away from the Shorts shelf and player"
          value={shortForm.youtubeShorts}
          onValueChange={() => toggleShortForm('youtubeShorts')}
          borderTop
        />
        <SettingSwitchRow
          title="Instagram Reels"
          subtitle="Returns to Home feed while keeping messages usable"
          value={shortForm.instagramReels}
          onValueChange={() => toggleShortForm('instagramReels')}
          borderTop
        />
        <SettingSwitchRow
          title="TikTok"
          subtitle="Shields the short-form stream across all TikTok variants"
          value={shortForm.tiktok}
          onValueChange={() => toggleShortForm('tiktok')}
          borderTop
        />
        <SettingSwitchRow
          title="Snapchat Spotlight"
          subtitle="Switches to Chat while preserving messaging"
          value={shortForm.snapchatSpotlight}
          onValueChange={() => toggleShortForm('snapchatSpotlight')}
          borderTop
        />
        <SettingSwitchRow
          title="Reddit Popular and Home"
          subtitle="Redirects infinite feeds while keeping Search and subreddits"
          value={shortForm.redditFeed}
          onValueChange={() => toggleShortForm('redditFeed')}
          borderTop
        />
        <SettingSwitchRow
          title="X Home and For You"
          subtitle="Leaves Search and Messages open while blocking the home feed"
          value={shortForm.xFeed}
          onValueChange={() => toggleShortForm('xFeed')}
          borderTop
        />
        <Hairline />
        <PrimaryButton
          label="Open Focus browser (iOS & UPI-safe)"
          variant="secondary"
          icon={<Globe size={16} color={theme.colors.accent} />}
          onPress={() => setFocusBrowserOpen(true)}
        />
      </Card>

      {/* YouTube Study Mode */}
      <Card style={styles.card}>
        <SectionHeader
          title="YouTube Study Mode"
          subtitle="Allow only whitelisted educational channels on YouTube"
        />
        <SettingSwitchRow
          title="Enable study mode"
          subtitle="Blocks Shorts, home feed, miniplayer, and non-whitelisted channels"
          value={youtubeStudyMode.enabled}
          onValueChange={(enabled) => updateYoutubeStudyMode({ enabled })}
          borderTop
        />

        {youtubeStudyMode.enabled ? (
          <View style={styles.studySub}>
            <SettingSwitchRow
              title="Redirect home feed to search"
              value={youtubeStudyMode.blockHomeFeed}
              onValueChange={(blockHomeFeed) => updateYoutubeStudyMode({ blockHomeFeed })}
              borderTop
            />
            <SettingSwitchRow
              title="Block comments drawer"
              value={youtubeStudyMode.blockComments}
              onValueChange={(blockComments) => updateYoutubeStudyMode({ blockComments })}
              borderTop
            />
            <SettingSwitchRow
              title="Block up-next recommendations"
              value={youtubeStudyMode.blockRecommendations}
              onValueChange={(blockRecommendations) =>
                updateYoutubeStudyMode({ blockRecommendations })
              }
              borderTop
            />

            <Hairline />
            <Text style={[styles.subLabel, { color: theme.colors.textSecondary }]}>
              Whitelisted channels
            </Text>

            <View style={styles.chipsWrap}>
              {youtubeStudyMode.whitelistedChannels.map((ch) => (
                <Pressable
                  key={ch}
                  accessibilityRole="button"
                  onPress={() => removeYoutubeWhitelistChannel(ch)}
                  style={[
                    styles.removableChip,
                    {
                      backgroundColor: theme.colors.accentSoft,
                      borderColor: theme.colors.accent,
                    },
                  ]}>
                  <Text style={[styles.removableChipText, { color: theme.colors.accent }]}>
                    {ch}
                  </Text>
                  <X size={13} color={theme.colors.accent} />
                </Pressable>
              ))}
            </View>

            <View style={styles.inlineInputRow}>
              <TextInput
                value={newChannel}
                onChangeText={setNewChannel}
                placeholder="Channel name (e.g. Veritasium)"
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
                accessibilityRole="button"
                accessibilityLabel="Add whitelisted channel"
                onPress={handleAddChannel}
                style={[styles.addBtn, { backgroundColor: theme.colors.accent }]}>
                <Plus size={18} color={theme.colors.accentText} />
              </Pressable>
            </View>
          </View>
        ) : null}
      </Card>

      {/* Mindful Pause */}
      <Card style={styles.card}>
        <SectionHeader
          title="Mindful pause"
          subtitle="Adds a breathing gate before opening apps marked with Mindful pause"
        />
        <SettingSwitchRow
          title="Enable mindful pause overlay"
          value={mindfulPause.enabled}
          onValueChange={(enabled) => updateMindfulPause({ enabled })}
          borderTop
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
          placeholder="Prompt shown during pause"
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
          label="Preview mindful pause"
          variant="secondary"
          icon={<Wind size={16} color={theme.colors.text} />}
          onPress={() => setPausePreviewOpen(true)}
        />
      </Card>

      {/* Strict Mode */}
      <Card style={styles.card}>
        <SectionHeader
          title="Strict mode"
          subtitle={
            strictLockActive && strictMode.activeUntilTimestamp
              ? `Locked until ${new Date(strictMode.activeUntilTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : 'Prevents bypassing locks, changing settings, or uninstalling Kairo'
          }
        />
        <SettingSwitchRow
          title="Enable strict mode"
          subtitle="Locks Focus sessions so they cannot be paused or ended early"
          value={strictMode.enabled}
          disabled={strictLockActive}
          onValueChange={(enabled) => updateStrictMode({ enabled })}
          borderTop
        />
        <SettingSwitchRow
          title="Prevent uninstall during lock"
          subtitle="Uses Android Device Admin or iOS ManagedSettings removal lock"
          value={strictMode.preventUninstall}
          disabled={strictLockActive}
          onValueChange={(preventUninstall) => updateStrictMode({ preventUninstall })}
          borderTop
        />
        <SettingSwitchRow
          title="Block device settings tampering"
          subtitle="Blocks force-stopping Kairo or disabling Accessibility mid-lock"
          value={strictMode.blockDeviceSettings}
          disabled={strictLockActive}
          onValueChange={(blockDeviceSettings) => updateStrictMode({ blockDeviceSettings })}
          borderTop
        />

        <Hairline />
        <Text style={[styles.subLabel, { color: theme.colors.textSecondary }]}>
          Standalone strict lock
        </Text>
        <View style={styles.chipsWrap}>
          {[
            { label: 'Lock 30 min', sec: 30 * 60 },
            { label: 'Lock 1 hour', sec: 60 * 60 },
            { label: 'Lock 2 hours', sec: 120 * 60 },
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

      {/* Installed & System Apps Picker Modal */}
      <Modal visible={appPickerOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: theme.colors.bg, borderColor: theme.colors.border },
            ]}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                  Installed and system apps
                </Text>
                <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]}>
                  Play Store, Contacts, Phone, and user apps. Emergency calls stay accessible.
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close app picker"
                onPress={() => setAppPickerOpen(false)}
                style={[styles.iconBtn, { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border }]}>
                <X size={18} color={theme.colors.text} />
              </Pressable>
            </View>

            <View style={styles.chipsWrap}>
              <Chip
                label="All"
                selected={pickerFilter === 'all'}
                onPress={() => setPickerFilter('all')}
              />
              <Chip
                label="User apps"
                selected={pickerFilter === 'user'}
                onPress={() => setPickerFilter('user')}
              />
              <Chip
                label="System apps"
                selected={pickerFilter === 'system'}
                onPress={() => setPickerFilter('system')}
              />
            </View>

            <View
              style={[
                styles.searchWrap,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}>
              <Search size={16} color={theme.colors.textMuted} />
              <TextInput
                value={pickerQuery}
                onChangeText={setPickerQuery}
                placeholder="Search apps or package name"
                placeholderTextColor={theme.colors.textMuted}
                style={[styles.searchInput, { color: theme.colors.text }]}
              />
            </View>

            {pickerLoading ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator color={theme.colors.accent} />
                <Text style={{ color: theme.colors.textSecondary, fontSize: 14 }}>
                  Loading installed apps
                </Text>
              </View>
            ) : (
              <ScrollView contentContainerStyle={styles.pickerList}>
                {filteredInstalledApps.length === 0 ? (
                  <Text style={{ color: theme.colors.textSecondary, textAlign: 'center', fontSize: 14 }}>
                    No matching apps found.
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
                          { borderTopColor: theme.colors.border },
                        ]}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.rowTitle, { color: theme.colors.text }]}>
                            {item.displayName}{' '}
                            {item.isSystemApp ? (
                              <Text style={{ color: theme.colors.warning, fontSize: 13 }}>
                                · System
                              </Text>
                            ) : null}
                          </Text>
                          <Text style={[styles.appPkg, { color: theme.colors.textMuted }]}>
                            {item.packageName}
                          </Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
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
                              fontSize: 13,
                            }}>
                            {isAlreadyBlocked ? 'Blocked' : 'Block app'}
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

      <FocusBrowserModal
        visible={focusBrowserOpen}
        onClose={() => setFocusBrowserOpen(false)}
      />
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
  card: {
    gap: SPACE.md,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  cardHeadPad: {
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  bannerBtns: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iosPermPad: {
    padding: SPACE.lg,
    borderTopWidth: 1,
    gap: SPACE.sm,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
    minHeight: 58,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    borderTopWidth: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 13,
    marginTop: 2,
    lineHeight: 18,
  },
  grantedWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  grantedText: {
    fontSize: 13,
    fontWeight: '700',
  },
  grantLink: {
    fontSize: 14,
    fontWeight: '700',
  },
  pickBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  pickBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  studySub: {
    gap: SPACE.md,
  },
  subLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  removableChip: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  removableChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  inlineInputRow: {
    flexDirection: 'row',
    gap: SPACE.sm,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  addBtn: {
    width: 44,
    height: 44,
    flexShrink: 0,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appItem: {
    borderTopWidth: 1,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  appTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  appPkg: {
    fontSize: 13,
    marginTop: 2,
  },
  blockPill: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  deleteBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  limitControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  limitLabel: {
    fontSize: 13,
  },
  miniBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  limitVal: {
    minWidth: 42,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(5, 8, 14, 0.72)',
  },
  modalSheet: {
    height: '84%',
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    borderTopWidth: 1,
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACE.md,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    fontSize: 14,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.md,
  },
  pickerList: {
    paddingBottom: SPACE.xl,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACE.md,
    borderTopWidth: 1,
    gap: SPACE.md,
  },
});
