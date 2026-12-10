import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Volume2, VolumeX, X, Minus, Plus } from 'lucide-react-native';
import { Card, PrimaryButton, SettingSwitchRow } from '@/components/ui';
import { useKairoTheme } from '@/theme/ThemeProvider';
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
            <View>
              <Text style={[styles.title, { color: theme.colors.text }]}>Focus Soundscapes</Text>
              <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
                100% offline synthesized audio • Mix multiple layers freely
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.colors.surfaceElevated }]}>
              <X size={20} color={theme.colors.text} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
            {sounds.map((track) => {
              const pct = Math.round(track.volume * 100);
              return (
                <Card key={track.id} style={styles.trackCard}>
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
                        style={[
                          styles.stepBtn,
                          { backgroundColor: theme.colors.surfaceElevated },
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
                        onPress={() => {
                          hapticSelection();
                          setSoundVolume(track.id, track.volume + 0.1);
                        }}
                        style={[
                          styles.stepBtn,
                          { backgroundColor: theme.colors.surfaceElevated },
                        ]}>
                        <Plus size={14} color={theme.colors.text} />
                      </Pressable>
                      <Text style={[styles.pctText, { color: theme.colors.textSecondary }]}>
                        {pct}%
                      </Text>
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </ScrollView>

          <View style={styles.footer}>
            <PrimaryButton
              label={isAudioPlaying ? 'Mute Ambient Audio' : 'Play Ambient Mix'}
              icon={
                isAudioPlaying ? (
                  <VolumeX size={18} color={theme.colors.accentText} />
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
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  sheet: {
    maxHeight: '84%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    padding: 20,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 3,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    gap: 10,
    paddingBottom: 8,
  },
  trackCard: {
    padding: 12,
    gap: 10,
  },
  volRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 4,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volBarTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  volBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  pctText: {
    width: 38,
    textAlign: 'right',
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    paddingTop: 4,
  },
});
