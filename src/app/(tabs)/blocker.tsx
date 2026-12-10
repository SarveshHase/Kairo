import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  CheckCircle2,
  GraduationCap,
  Lock,
  Minus,
  Plus,
  ShieldAlert,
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
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';

export default function BlockerScreen() {
  const theme = useKairoTheme();
  const [newChannel, setNewChannel] = useState('');
  const [newAppName, setNewAppName] = useState('');
  const [newAppPkg, setNewAppPkg] = useState('');
  const [pausePreviewOpen, setPausePreviewOpen] = useState(false);

  const apps = useKairoStore((s) => s.apps);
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
  const refreshPermissions = useKairoStore((s) => s.refreshPermissions);

  const handleAddChannel = () => {
    if (!newChannel.trim()) return;
    addYoutubeWhitelistChannel(newChannel);
    setNewChannel('');
  };

  const handleAddApp = () => {
    if (!newAppName.trim()) return;
    addCustomApp(newAppName, newAppPkg, 30);
    setNewAppName('');
    setNewAppPkg('');
  };

  return (
    <ScreenContainer>
      <View>
        <Text style={[styles.title, { color: theme.colors.text }]}>App & Feed Blocker</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          Granular Shorts/Reels shields, YouTube Study Mode, limits & strict locks
        </Text>
      </View>

      {/* Native Engine Permissions Card */}
      <Card style={styles.card}>
        <SectionHeader
          title="Native Shield Engine"
          subtitle={
            isNativeBlockerLinked
              ? `Connected to ${Platform.OS.toUpperCase()} system blocker`
              : 'Rules synced locally — build with `expo run:android` / `expo run:ios` to activate OS shield'
          }
          right={
            <Chip
              label={isNativeBlockerLinked ? 'Linked' : 'Preview'}
              selected
              tone={isNativeBlockerLinked ? 'success' : 'warning'}
            />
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
                    <CheckCircle2 size={16} color={theme.colors.success} />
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
          title="X (Twitter) For You"
          subtitle="Blocks algorithmic timeline"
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
          subtitle="Hides recommendations & comments; allows whitelisted educational channels"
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

      {/* App Limits & Block Rules */}
      <Card style={styles.card}>
        <SectionHeader
          title="App Limits & Instant Block"
          subtitle="Set daily usage caps or lock apps outright"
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
          {apps.map((app) => (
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
                  onPress={() => toggleAppBlocked(app.id)}
                  style={[
                    styles.blockPill,
                    {
                      backgroundColor: app.isBlocked
                        ? theme.colors.dangerSoft
                        : theme.colors.surfaceElevated,
                      borderColor: app.isBlocked ? theme.colors.danger : theme.colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.blockPillText,
                      {
                        color: app.isBlocked ? theme.colors.danger : theme.colors.textSecondary,
                      },
                    ]}>
                    {app.isBlocked ? 'Blocked' : 'Allowed'}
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
          ))}
        </View>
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
          subtitle="Hardens Kairo against impulsive bypassing during locks"
          right={<Lock size={20} color={theme.colors.danger} />}
        />
        <SettingSwitchRow
          title="Prevent Uninstall During Lock"
          subtitle="Requires Android Device Admin or iOS ManagedSettings app removal lock"
          value={strictMode.preventUninstall}
          onValueChange={(preventUninstall) => updateStrictMode({ preventUninstall })}
        />
        <SettingSwitchRow
          title="Block Device Settings Tampering"
          subtitle="Prevents force-stopping AccessibilityService mid-session"
          value={strictMode.blockDeviceSettings}
          onValueChange={(blockDeviceSettings) => updateStrictMode({ blockDeviceSettings })}
        />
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
  permEnable: {
    fontSize: 13,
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
});
