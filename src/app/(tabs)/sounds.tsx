import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Check,
  Minus,
  Play,
  Plus,
  Square,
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
import type { BlockSoundId, SoundTrackId } from '@/types/kairo';

export default function SoundsScreen() {
  const theme = useKairoTheme();
  const sounds = useKairoStore((s) => s.sounds);
  const blockSound = useKairoStore((s) => s.blockSound);
  const toggleSoundTrack = useKairoStore((s) => s.toggleSoundTrack);
  const setSoundVolume = useKairoStore((s) => s.setSoundVolume);
  const updateBlockSound = useKairoStore((s) => s.updateBlockSound);

  const [previewingId, setPreviewingId] = useState<SoundTrackId | null>(null);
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

  const handlePreview = async (id: SoundTrackId) => {
    hapticSelection();
    if (mixPlaying) setMixPlaying(false);
    const active = await ambientAudio.togglePreview(id, blockSound.loop);
    setPreviewingId(active);
  };

  const handleToggleMix = () => {
    hapticSelection();
    if (previewingId) {
      ambientAudio.stopPreview();
      setPreviewingId(null);
    }
    setMixPlaying((prev) => !prev);
  };

  const blockOptions: { id: BlockSoundId; label: string; subtitle: string; tag?: string }[] = [
    ...sounds.map((s) => ({
      id: s.id as BlockSoundId,
      label: s.label,
      subtitle: s.subtitle,
      tag: s.id === 'roast' ? 'WAV' : s.id === 'diwaliRoast' ? 'MP3' : undefined,
    })),
    {
      id: 'none',
      label: 'Silent',
      subtitle: 'Show the block screen without playing audio',
    },
  ];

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
            subtitle="Plays automatically when a blocked app opens"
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
        </View>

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
                <View style={styles.nameRow}>
                  <Text
                    style={[
                      styles.trackName,
                      { color: selected ? theme.colors.accent : theme.colors.text },
                    ]}>
                    {opt.label}
                  </Text>
                  {opt.tag && !opt.label.includes(opt.tag) ? (
                    <Text style={[styles.formatTag, { color: theme.colors.textMuted }]}>
                      · {opt.tag}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.trackSub, { color: theme.colors.textSecondary }]}>
                  {opt.subtitle}
                </Text>
              </View>

              {opt.id !== 'none' ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={isPreviewing ? `Stop ${opt.label}` : `Preview ${opt.label}`}
                  onPress={() => handlePreview(opt.id as SoundTrackId)}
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
            subtitle="Layer offline ambient tracks during deep work"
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
              <SettingSwitchRow
                title={track.label}
                subtitle={track.subtitle}
                value={track.enabled}
                onValueChange={() => toggleSoundTrack(track.id)}
              />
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
                      { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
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
                      { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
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
    gap: SPACE.md,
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
  checkSlot: {
    width: 22,
    alignItems: 'center',
  },
  mixerRow: {
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    borderTopWidth: 1,
    gap: SPACE.sm,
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
    width: 42,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
