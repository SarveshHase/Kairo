import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Wind, ShieldCheck } from 'lucide-react-native';
import { ProgressRing } from '@/components/ProgressRing';
import { PrimaryButton } from '@/components/ui';
import { useKairoTheme } from '@/theme/ThemeProvider';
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
    remaining % 8 >= 4 ? 'Breathe in slowly...' : 'Exhale and let go...';

  return (
    <View style={[styles.backdrop, { backgroundColor: theme.colors.bg }]}>
      <View style={styles.topBadge}>
        <Wind size={16} color={theme.colors.accent} />
        <Text style={[styles.topBadgeText, { color: theme.colors.accent }]}>
          KAIRO MINDFUL PAUSE
        </Text>
      </View>

      <Text style={[styles.appHeading, { color: theme.colors.text }]}>
        Opening {appName}
      </Text>
      <Text style={[styles.prompt, { color: theme.colors.textSecondary }]}>
        {config.customMessage}
      </Text>

      <View style={styles.ringWrap}>
        <ProgressRing
          size={210}
          strokeWidth={10}
          progress={progress}
          color={theme.colors.accent}
          trackColor={theme.colors.surfaceElevated}>
          <Text style={[styles.countText, { color: theme.colors.text }]}>
            {remaining > 0 ? `${remaining}s` : 'Ready'}
          </Text>
          {config.breathingPrompt && remaining > 0 ? (
            <Text style={[styles.breathText, { color: theme.colors.textSecondary }]}>
              {breathPhase}
            </Text>
          ) : null}
        </ProgressRing>
      </View>

      <View style={styles.actions}>
        <PrimaryButton
          label="Close app & keep my focus"
          icon={<ShieldCheck size={18} color={theme.colors.accentText} />}
          onPress={onClose}
        />
        <Pressable
          disabled={remaining > 0}
          onPress={onClose}
          style={({ pressed }) => [
            styles.secondaryBtn,
            {
              opacity: remaining > 0 ? 0.38 : pressed ? 0.7 : 1,
              borderColor: theme.colors.border,
            },
          ]}>
          <Text style={[styles.secondaryText, { color: theme.colors.textSecondary }]}>
            {remaining > 0
              ? `Wait ${remaining}s to continue anyway`
              : `Continue to ${appName} for 5m`}
          </Text>
        </Pressable>
      </View>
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
    paddingHorizontal: 28,
    gap: 16,
  },
  topBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  topBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  appHeading: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  prompt: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
  },
  ringWrap: {
    marginVertical: 20,
  },
  countText: {
    fontSize: 40,
    fontWeight: '800',
  },
  breathText: {
    fontSize: 13,
    marginTop: 6,
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    maxWidth: 340,
    gap: 12,
  },
  secondaryBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
