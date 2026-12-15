import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  CheckCircle2,
  Minus,
  Music,
  Play,
  Plus,
  ShieldAlert,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import {
  Card,
  Chip,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SettingSwitchRow,
} from '@/components/ui';
import { ambientAudio } from '@/services/ambientAudio';
import { hapticSelection } from '@/services/haptics';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';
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

  // Sync multi-track ambient mixer when toggled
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
    if (mixPlaying) {
      setMixPlaying(false);
    }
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

  const blockOptions: { id: BlockSoundId; label: string; subtitle: string }[] = [
    ...sounds.map((s) => ({
      id: s.id as BlockSoundId,
      label: s.label,
      subtitle: s.subtitle,
    })),
    {
      id: 'none',
      label: 'Silent (No Audio)',
      subtitle: 'Show block overlay silently without audio',
    },
  ];

  return (
    <ScreenContainer>
      <View>
        <Text style={[styles.title, { color: theme.colors.text }]}>Sounds & Alerts</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
          Block-screen wake-up audio on loop + offline Focus Soundscapes
        </Text>
      </View>

      {/* Section 1: Blocked App Alert Sound */}
      <Card style={styles.card}>
        <SectionHeader
          title="Blocked App Alert Sound"
          subtitle="Plays automatically when you open a blocked app"
          right={<ShieldAlert size={20} color={theme.colors.danger} />}
        />

        <SettingSwitchRow
          title="Play Audio on Blocked App"
          subtitle="Triggers automatically when Kairo shields a blocked app"
          value={blockSound.enabled}
          onValueChange={(enabled) => updateBlockSound({ enabled })}
        />

        <SettingSwitchRow
          title="Loop Audio Until You Leave"
          subtitle="Keeps looping until you tap Return to Focus"
          value={blockSound.loop}
          disabled={!blockSound.enabled}
          onValueChange={(loop) => updateBlockSound({ loop })}
        />

        <Text style={[styles.subLabel, { color: theme.colors.textMuted }]}>
          SELECT BLOCK SCREEN SOUND
        </Text>

        <View style={styles.list}>
          {blockOptions.map((opt) => {
            const selected = blockSound.soundId === opt.id;
            const isPreviewing = opt.id !== 'none' && previewingId === opt.id;

            return (
              <Pressable
                key={opt.id}
                onPress={() => {
                  hapticSelection();
                  updateBlockSound({ soundId: opt.id, enabled: opt.id !== 'none' });
                }}
                style={[
                  styles.soundRow,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: selected ? theme.colors.accent : theme.colors.border,
                  },
                ]}>
                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={[styles.trackName, { color: theme.colors.text }]}>
                      {opt.label}
                    </Text>
                    {opt.id === 'roast' ? (
                      <Chip label="Custom WAV • Loop" selected tone="danger" />
                    ) : null}
                    {opt.id === 'diwaliRoast' ? (
                      <Chip label="Custom MP3 • Loop" selected tone="warning" />
                    ) : null}
                  </View>
                  <Text style={[styles.trackSub, { color: theme.colors.textSecondary }]}>
                    {opt.subtitle}
                  </Text>
                </View>

                {opt.id !== 'none' ? (
                  <Pressable
                    onPress={() => handlePreview(opt.id as SoundTrackId)}
                    style={[
                      styles.playBtn,
                      {
                        backgroundColor: isPreviewing
                          ? theme.colors.dangerSoft
                          : theme.colors.accentSoft,
                      },
                    ]}>
                    {isPreviewing ? (
                      <Square size={14} color={theme.colors.danger} />
                    ) : (
                      <Play size={14} color={theme.colors.accent} />
                    )}
                  </Pressable>
                ) : null}

                {selected ? (
                  <CheckCircle2 size={18} color={theme.colors.accent} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </Card>

      {/* Section 2: Focus Soundscapes Mixer */}
      <Card style={styles.card}>
        <SectionHeader
          title="Focus Soundscapes Mixer"
          subtitle="Mix offline ambient audio while studying or working"
          right={<Music size={20} color={theme.colors.accent} />}
        />

        <PrimaryButton
          label={mixPlaying ? 'Stop Focus Mix' : 'Play Focus Mix'}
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

        <View style={styles.list}>
          {sounds.map((track) => {
            const pct = Math.round(track.volume * 100);
            return (
              <View
                key={track.id}
                style={[
                  styles.mixerCard,
                  {
                    backgroundColor: theme.colors.surfaceElevated,
                    borderColor: track.enabled ? theme.colors.accent : theme.colors.border,
                  },
                ]}>
                <SettingSwitchRow
                  title={track.label}
                  subtitle={track.subtitle}
                  value={track.enabled}
                  onValueChange={() => toggleSoundTrack(track.id)}
                />
                {track.enabled ? (
                  <View style={styles.volRow}>
                    <Pressable
                      onPress={() => {
                        hapticSelection();
                        setSoundVolume(track.id, track.volume - 0.1);
                      }}
                      style={[styles.stepBtn, { backgroundColor: theme.colors.surface }]}>
                      <Minus size={14} color={theme.colors.text} />
                    </Pressable>
                    <View
                      style={[styles.volTrack, { backgroundColor: theme.colors.surface }]}>
                      <View
                        style={[
                          styles.volFill,
                          { width: `${pct}%`, backgroundColor: theme.colors.accent },
                        ]}
                      />
                    </View>
                    <Pressable
                      onPress={() => {
                        hapticSelection();
                        setSoundVolume(track.id, track.volume + 0.1);
                      }}
                      style={[styles.stepBtn, { backgroundColor: theme.colors.surface }]}>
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
    gap: 12,
  },
  subLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 2,
  },
  list: {
    gap: 10,
  },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  trackName: {
    fontSize: 14,
    fontWeight: '700',
  },
  trackSub: {
    fontSize: 12,
    marginTop: 2,
  },
  playBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mixerCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  volRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  volFill: {
    height: '100%',
    borderRadius: 4,
  },
  pctText: {
    width: 36,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '600',
  },
});
