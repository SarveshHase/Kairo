import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import {
  Check,
  Minus,
  Play,
  Plus,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import {
  Card,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SettingSwitchRow,
} from '@/components/ui';
import { ambientAudio } from '@/services/ambientAudio';
import { hapticSelection } from '@/services/haptics';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE } from '@/theme/themes';
import type { BlockAlertSoundId, BlockSoundId } from '@/types/kairo';

const MEME_ALERT_OPTIONS: {
  id: BlockAlertSoundId;
  label: string;
  subtitle: string;
}[] = [
  {
    id: 'stopGetHelp',
    label: 'Stop It, Get Some Help',
    subtitle: 'Classic intervention meme — put the phone down',
  },
  {
    id: 'caughtIn4k',
    label: 'Caught in 4K',
    subtitle: 'Ladies and gentlemen, we got him trying to doomscroll',
  },
  {
    id: 'emotionalDamage',
    label: 'Emotional Damage',
    subtitle: 'Your future self is crying right now — close this app',
  },
  {
    id: 'bonkFocus',
    label: 'Focus Jail Bonk',
    subtitle: 'Bonk! Straight to focus jail — hands off the reels',
  },
  {
    id: 'missionFailed',
    label: 'Mission Failed',
    subtitle: 'Mission failed — just kidding, get back to work',
  },
  {
    id: 'roast',
    label: 'Chala Jaa Roast',
    subtitle: 'Desi anti-scroll voice roast on loop',
  },
];

export default function SoundsScreen() {
  const theme = useKairoTheme();
  const sounds = useKairoStore((s) => s.sounds);
  const blockSound = useKairoStore((s) => s.blockSound);
  const toggleSoundTrack = useKairoStore((s) => s.toggleSoundTrack);
  const setSoundVolume = useKairoStore((s) => s.setSoundVolume);
  const updateBlockSound = useKairoStore((s) => s.updateBlockSound);

  const [previewingId, setPreviewingId] = useState<BlockAlertSoundId | 'custom' | null>(null);
  const [mixPlaying, setMixPlaying] = useState(false);

  useEffect(() => {
    ambientAudio.syncTracks(sounds, mixPlaying).catch(() => {});
  }, [sounds, mixPlaying]);

  useEffect(() => {
    return () => {
      ambientAudio.stopPreview();
      ambientAudio.syncTracks([], false).catch(() => {});
    };
  }, []);

  const handlePreview = async (id: BlockAlertSoundId) => {
    hapticSelection();
    if (mixPlaying) setMixPlaying(false);
    const active = await ambientAudio.togglePreview(id, blockSound.loop);
    setPreviewingId(active);
  };

  const handlePreviewCustom = async () => {
    if (!blockSound.customUri) return;
    hapticSelection();
    if (mixPlaying) setMixPlaying(false);
    const active = await ambientAudio.toggleCustomPreview(blockSound.customUri, blockSound.loop);
    setPreviewingId(active);
  };

  const handlePickCustomAudio = async () => {
    hapticSelection();
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      const cleanName = (asset.name || 'Custom audio').replace(/\.[^.]+$/, '');
      const extMatch = (asset.name || '').match(/\.([a-zA-Z0-9]{2,5})$/);
      const ext = extMatch ? extMatch[1].toLowerCase() : 'mp3';

      let storedUri = asset.uri;
      if (Platform.OS !== 'web') {
        try {
          const destFile = new File(Paths.document, `kairo_custom_block_audio.${ext}`);
          if (destFile.exists) {
            destFile.delete();
          }
          const srcFile = new File(asset.uri);
          await srcFile.copy(destFile);
          storedUri = destFile.uri;
        } catch {
          // Keep DocumentPicker cached URI if copy fails
          storedUri = asset.uri;
        }
      }

      if (previewingId === 'custom') {
        ambientAudio.stopPreview();
        setPreviewingId(null);
      }

      updateBlockSound({
        enabled: true,
        soundId: 'custom',
        customUri: storedUri,
        customLabel: cleanName,
      });
    } catch {
      if (Platform.OS !== 'web') {
        Alert.alert('Kairo', 'Could not import that audio file. Try an MP3, WAV, or M4A file.');
      }
    }
  };

  const handleRemoveCustomAudio = () => {
    hapticSelection();
    if (previewingId === 'custom') {
      ambientAudio.stopPreview();
      setPreviewingId(null);
    }
    updateBlockSound({
      soundId: blockSound.soundId === 'custom' ? 'stopGetHelp' : blockSound.soundId,
      customUri: null,
      customLabel: null,
    });
  };

  const handleToggleMix = () => {
    hapticSelection();
    if (previewingId) {
      ambientAudio.stopPreview();
      setPreviewingId(null);
    }
    setMixPlaying((prev) => !prev);
  };

  const blockOptions: { id: BlockSoundId; label: string; subtitle: string }[] = [
    ...MEME_ALERT_OPTIONS,
    {
      id: 'none',
      label: 'Silent',
      subtitle: 'Show the block screen without playing audio',
    },
  ];

  const hasCustomAudio = Boolean(blockSound.customUri);
  const customSelected = blockSound.soundId === 'custom' && hasCustomAudio;
  const isCustomPreviewing = previewingId === 'custom';

  return (
    <ScreenContainer>
      <View>
        <Text style={[styles.title, { color: theme.colors.text }]}>Sounds</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          Looping block-screen alerts and offline focus audio
        </Text>
      </View>

      {/* Section 1: Blocked App Alert Audio */}
      <Card style={styles.listCard}>
        <View style={styles.cardHeadPad}>
          <SectionHeader
            title="Blocked app alert"
            subtitle="Plays automatically when the focus block screen appears"
          />
          <SettingSwitchRow
            title="Play audio on block screen"
            value={blockSound.enabled}
            onValueChange={(enabled) => updateBlockSound({ enabled })}
            borderTop
          />
          <SettingSwitchRow
            title="Loop until return to focus"
            subtitle="Keeps playing until you dismiss the block screen"
            value={blockSound.loop}
            disabled={!blockSound.enabled}
            onValueChange={(loop) => updateBlockSound({ loop })}
            borderTop
          />
          <PrimaryButton
            label={hasCustomAudio ? 'Change custom audio' : 'Add custom audio (MP3 / WAV / M4A)'}
            variant="secondary"
            icon={<Upload size={16} color={theme.colors.accent} />}
            onPress={handlePickCustomAudio}
          />
        </View>

        {hasCustomAudio ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              hapticSelection();
              updateBlockSound({ soundId: 'custom', enabled: true });
            }}
            style={({ pressed }) => [
              styles.soundRow,
              {
                borderTopColor: theme.colors.border,
                backgroundColor: customSelected
                  ? theme.colors.accentSoft
                  : pressed
                    ? theme.colors.surfaceElevated
                    : 'transparent',
              },
            ]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                numberOfLines={1}
                style={[
                  styles.trackName,
                  { color: customSelected ? theme.colors.accent : theme.colors.text },
                ]}>
                {blockSound.customLabel || 'Custom audio'}
              </Text>
              <Text style={[styles.trackSub, { color: theme.colors.textSecondary }]}>
                Your imported audio file
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isCustomPreviewing ? 'Stop custom audio' : 'Preview custom audio'}
              onPress={handlePreviewCustom}
              style={[
                styles.playBtn,
                {
                  backgroundColor: isCustomPreviewing
                    ? theme.colors.dangerSoft
                    : theme.colors.surfaceElevated,
                  borderColor: isCustomPreviewing ? theme.colors.danger : theme.colors.border,
                },
              ]}>
              {isCustomPreviewing ? (
                <Square size={14} color={theme.colors.danger} />
              ) : (
                <Play size={14} color={theme.colors.text} />
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove custom audio"
              onPress={handleRemoveCustomAudio}
              style={styles.removeBtn}>
              <Trash2 size={15} color={theme.colors.textMuted} />
            </Pressable>

            <View style={styles.checkSlot}>
              {customSelected ? <Check size={18} color={theme.colors.accent} /> : null}
            </View>
          </Pressable>
        ) : null}

        {blockOptions.map((opt) => {
          const selected = blockSound.soundId === opt.id;
          const isPreviewing = opt.id !== 'none' && previewingId === opt.id;

          return (
            <Pressable
              key={opt.id}
              accessibilityRole="button"
              onPress={() => {
                hapticSelection();
                updateBlockSound({ soundId: opt.id, enabled: opt.id !== 'none' });
              }}
              style={({ pressed }) => [
                styles.soundRow,
                {
                  borderTopColor: theme.colors.border,
                  backgroundColor: selected
                    ? theme.colors.accentSoft
                    : pressed
                      ? theme.colors.surfaceElevated
                      : 'transparent',
                },
              ]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={[
                    styles.trackName,
                    { color: selected ? theme.colors.accent : theme.colors.text },
                  ]}>
                  {opt.label}
                </Text>
                <Text style={[styles.trackSub, { color: theme.colors.textSecondary }]}>
                  {opt.subtitle}
                </Text>
              </View>

              {opt.id !== 'none' ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={isPreviewing ? `Stop ${opt.label}` : `Preview ${opt.label}`}
                  onPress={() => handlePreview(opt.id as BlockAlertSoundId)}
                  style={[
                    styles.playBtn,
                    {
                      backgroundColor: isPreviewing
                        ? theme.colors.dangerSoft
                        : theme.colors.surfaceElevated,
                      borderColor: isPreviewing ? theme.colors.danger : theme.colors.border,
                    },
                  ]}>
                  {isPreviewing ? (
                    <Square size={14} color={theme.colors.danger} />
                  ) : (
                    <Play size={14} color={theme.colors.text} />
                  )}
                </Pressable>
              ) : null}

              <View style={styles.checkSlot}>
                {selected ? <Check size={18} color={theme.colors.accent} /> : null}
              </View>
            </Pressable>
          );
        })}
      </Card>

      {/* Section 2: Focus Soundscape Mixer */}
      <Card style={styles.listCard}>
        <View style={styles.cardHeadPad}>
          <SectionHeader
            title="Focus soundscapes"
            subtitle="Offline ambient mixer to mask room noise while studying or working"
          />
          <PrimaryButton
            label={mixPlaying ? 'Stop focus mix' : 'Play focus mix'}
            variant={mixPlaying ? 'danger' : 'primary'}
            icon={
              mixPlaying ? (
                <VolumeX size={17} color={theme.colors.danger} />
              ) : (
                <Volume2 size={17} color={theme.colors.accentText} />
              )
            }
            onPress={handleToggleMix}
          />
        </View>

        {sounds.map((track) => {
          const pct = Math.round(track.volume * 100);
          return (
            <View
              key={track.id}
              style={[styles.mixerRow, { borderTopColor: theme.colors.border }]}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  hapticSelection();
                  toggleSoundTrack(track.id);
                }}
                style={styles.mixerHead}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.trackName, { color: theme.colors.text }]}>
                    {track.label}
                  </Text>
                  <Text style={[styles.trackSub, { color: theme.colors.textSecondary }]}>
                    {track.subtitle}
                  </Text>
                </View>
                <View
                  style={[
                    styles.toggleBadge,
                    {
                      backgroundColor: track.enabled
                        ? theme.colors.accentSoft
                        : theme.colors.surfaceElevated,
                      borderColor: track.enabled ? theme.colors.accent : theme.colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.toggleText,
                      {
                        color: track.enabled ? theme.colors.accent : theme.colors.textSecondary,
                      },
                    ]}>
                    {track.enabled ? 'On' : 'Off'}
                  </Text>
                </View>
              </Pressable>

              {track.enabled ? (
                <View style={styles.volRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Decrease ${track.label} volume`}
                    onPress={() => {
                      hapticSelection();
                      setSoundVolume(track.id, track.volume - 0.1);
                    }}
                    style={[
                      styles.stepBtn,
                      {
                        backgroundColor: theme.colors.surfaceElevated,
                        borderColor: theme.colors.border,
                      },
                    ]}>
                    <Minus size={14} color={theme.colors.text} />
                  </Pressable>
                  <View
                    style={[styles.volTrack, { backgroundColor: theme.colors.surfaceElevated }]}>
                    <View
                      style={[
                        styles.volFill,
                        { width: `${pct}%`, backgroundColor: theme.colors.accent },
                      ]}
                    />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Increase ${track.label} volume`}
                    onPress={() => {
                      hapticSelection();
                      setSoundVolume(track.id, track.volume + 0.1);
                    }}
                    style={[
                      styles.stepBtn,
                      {
                        backgroundColor: theme.colors.surfaceElevated,
                        borderColor: theme.colors.border,
                      },
                    ]}>
                    <Plus size={14} color={theme.colors.text} />
                  </Pressable>
                  <Text style={[styles.pctText, { color: theme.colors.textSecondary }]}>
                    {pct}%
                  </Text>
                </View>
              ) : null}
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
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    minHeight: 62,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    borderTopWidth: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trackName: {
    fontSize: 15,
    fontWeight: '600',
  },
  formatTag: {
    fontSize: 13,
    fontWeight: '500',
  },
  trackSub: {
    fontSize: 13,
    marginTop: 2,
    lineHeight: 18,
  },
  playBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSlot: {
    width: 22,
    alignItems: 'center',
  },
  mixerRow: {
    borderTopWidth: 1,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    gap: SPACE.md,
  },
  mixerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  toggleBadge: {
    minHeight: 36,
    minWidth: 54,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  volRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  volFill: {
    height: '100%',
    borderRadius: 3,
  },
  pctText: {
    fontSize: 13,
    fontWeight: '600',
    minWidth: 40,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
