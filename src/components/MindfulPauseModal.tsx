import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import { ProgressRing } from '@/components/ProgressRing';
import { PrimaryButton } from '@/components/ui';
import { hapticSelection } from '@/services/haptics';
import { useKairoTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE } from '@/theme/themes';
import { useKairoStore } from '@/store/useKairoStore';

function MindfulPauseContent({
  appName,
  onClose,
}: {
  appName: string;
  onClose: () => void;
}) {
  const theme = useKairoTheme();
  const config = useKairoStore((s) => s.mindfulPause);
  const [remaining, setRemaining] = useState(config.durationSeconds);

  useEffect(() => {
    const interval = setInterval(() => {
      setRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const progress =
    config.durationSeconds > 0 ? 1 - remaining / config.durationSeconds : 1;

  const breathPhase =
    remaining % 6 >= 3
      ? 'Inhale slowly through your nose'
      : 'Exhale gently and check your intention';

  return (
    <View style={[styles.backdrop, { backgroundColor: theme.colors.bg }]}>
      <View
        style={[
          styles.topBadge,
          { backgroundColor: theme.colors.accentSoft, borderColor: theme.colors.accent },
        ]}>
        <View style={[styles.statusDot, { backgroundColor: theme.colors.accent }]} />
        <Text style={[styles.topBadgeText, { color: theme.colors.accent }]}>Mindful pause</Text>
      </View>

      <View style={styles.ringWrap}>
        <ProgressRing
          size={188}
          strokeWidth={6}
          progress={progress}
          color={theme.colors.accent}
          trackColor={theme.colors.border}>
          <Image
            source={require('../../assets/images/splash-icon.png')}
            style={styles.brandMark}
            resizeMode="contain"
          />
          <Text style={[styles.countText, { color: theme.colors.text }]}>
            {remaining > 0 ? `${remaining}s` : 'Ready'}
          </Text>
        </ProgressRing>
      </View>

      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}>
        <Text style={[styles.appHeading, { color: theme.colors.text }]}>
          Pause before {appName}
        </Text>
        <Text style={[styles.prompt, { color: theme.colors.textSecondary }]}>
          {config.customMessage}
        </Text>

        {config.breathingPrompt ? (
          <View
            style={[
              styles.breathBox,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}>
            <Text style={[styles.breathText, { color: theme.colors.text }]}>
              {remaining > 0
                ? breathPhase
                : 'Pause complete — choose intentionally.'}
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <PrimaryButton
            label="Return to focus"
            icon={<ShieldCheck size={18} color={theme.colors.accentText} />}
            onPress={onClose}
          />
          <Pressable
            accessibilityRole="button"
            disabled={remaining > 0}
            onPress={() => {
              hapticSelection();
              onClose();
            }}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                opacity: remaining > 0 ? 0.48 : pressed ? 0.8 : 1,
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}>
            <Text
              style={[
                styles.secondaryText,
                { color: remaining > 0 ? theme.colors.textSecondary : theme.colors.text },
              ]}>
              {remaining > 0
                ? `Take a breath… ${remaining}s`
                : `Continue to ${appName} (5m pass)`}
            </Text>
          </Pressable>
        </View>
      </View>

      <Text style={[styles.footerText, { color: theme.colors.textMuted }]}>
        Kairo · Your attention belongs to you
      </Text>
    </View>
  );
}

export function MindfulPauseModal({
  visible,
  appName = 'Instagram',
  onClose,
}: {
  visible: boolean;
  appName?: string;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent>
      {visible ? <MindfulPauseContent appName={appName} onClose={onClose} /> : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.lg,
    gap: SPACE.lg,
  },
  topBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  topBadgeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  ringWrap: {
    marginVertical: SPACE.xs,
  },
  brandMark: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.md,
  },
  countText: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: SPACE.xs,
    fontVariant: ['tabular-nums'],
  },
  card: {
    width: '100%',
    maxWidth: 368,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACE.xl,
    alignItems: 'center',
    gap: SPACE.md,
  },
  appHeading: {
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  prompt: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  breathBox: {
    width: '100%',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.md,
  },
  breathText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 20,
  },
  actions: {
    width: '100%',
    gap: SPACE.sm,
    marginTop: SPACE.xs,
  },
  secondaryBtn: {
    minHeight: 46,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  footerText: {
    fontSize: 13,
  },
});
