import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Volume2, VolumeX, X, Minus, Plus } from 'lucide-react-native';
import { PrimaryButton, SettingSwitchRow } from '@/components/ui';
import { useKairoTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE } from '@/theme/themes';
import { useKairoStore } from '@/store/useKairoStore';
import { hapticSelection } from '@/services/haptics';

export function SoundMixerModal({
  visible,
  isAudioPlaying,
  onTogglePlayback,
  onClose,
}: {
  visible: boolean;
  isAudioPlaying: boolean;
  onTogglePlayback: () => void;
  onClose: () => void;
}) {
  const theme = useKairoTheme();
  const sounds = useKairoStore((s) => s.sounds);
  const toggleSoundTrack = useKairoStore((s) => s.toggleSoundTrack);
  const setSoundVolume = useKairoStore((s) => s.setSoundVolume);

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent>
      <View style={styles.overlay}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.colors.bg, borderColor: theme.colors.border },
          ]}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.colors.text }]}>Focus soundscapes</Text>
              <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
                Mix offline audio layers while your focus timer runs
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close sound mixer"
              onPress={onClose}
              style={[
                styles.closeBtn,
                { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
              ]}>
              <X size={18} color={theme.colors.text} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
            {sounds.map((track) => {
              const pct = Math.round(track.volume * 100);
              return (
                <View
                  key={track.id}
                  style={[styles.trackRow, { borderTopColor: theme.colors.border }]}>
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
                        style={[
                          styles.volBarTrack,
                          { backgroundColor: theme.colors.surfaceElevated },
                        ]}>
                        <View
                          style={[
                            styles.volBarFill,
                            {
                              width: `${pct}%`,
                              backgroundColor: theme.colors.accent,
                            },
                          ]}
                        />
                      </View>
                      <Pressable
                        accessibilityRole="button"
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
          </ScrollView>

          <View style={styles.footer}>
            <PrimaryButton
              label={isAudioPlaying ? 'Mute focus mix' : 'Play focus mix'}
              variant={isAudioPlaying ? 'danger' : 'primary'}
              icon={
                isAudioPlaying ? (
                  <VolumeX size={18} color={theme.colors.danger} />
                ) : (
                  <Volume2 size={18} color={theme.colors.accentText} />
                )
              }
              onPress={onTogglePlayback}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(5, 8, 14, 0.72)',
  },
  sheet: {
    maxHeight: '84%',
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    borderTopWidth: 1,
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACE.md,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingBottom: SPACE.sm,
  },
  trackRow: {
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
  volBarTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  volBarFill: {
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
  footer: {
    paddingTop: SPACE.xs,
  },
});
