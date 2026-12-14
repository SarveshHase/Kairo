import React, { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { ShieldCheck, Sparkles } from 'lucide-react-native';
import { ProgressRing } from '@/components/ProgressRing';
import { PrimaryButton } from '@/components/ui';
import { useKairoTheme } from '@/theme/ThemeProvider';
import { useKairoStore } from '@/store/useKairoStore';

function KaiCompanionSvg({ accent }: { accent: string }) {
  return (
    <Svg width={96} height={96} viewBox="0 0 96 96">
      <Circle cx={48} cy={48} r={46} fill={accent} fillOpacity={0.14} />
      <Circle cx={48} cy={48} r={37} fill={accent} fillOpacity={0.24} />
      <Circle cx={48} cy={48} r={28} fill={accent} />
      {/* Peaceful closed crescent eyes */}
      <Path
        d="M34 45 Q38 40 42 45"
        stroke="#FFFFFF"
        strokeWidth={2.8}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M54 45 Q58 40 62 45"
        stroke="#FFFFFF"
        strokeWidth={2.8}
        strokeLinecap="round"
        fill="none"
      />
      {/* Gentle smile */}
      <Path
        d="M42 54 Q48 60 54 54"
        stroke="#FFFFFF"
        strokeWidth={2.6}
        strokeLinecap="round"
        fill="none"
      />
      {/* Soft cheek blush */}
      <Circle cx={33} cy={52} r={3.5} fill="#FFA0C3" fillOpacity={0.45} />
      <Circle cx={63} cy={52} r={3.5} fill="#FFA0C3" fillOpacity={0.45} />
      {/* Tiny focus sparkle */}
      <Path
        d="M78 14 Q78 20 84 20 Q78 20 78 26 Q78 20 72 20 Q78 20 78 14 Z"
        fill="#FFFFFF"
        fillOpacity={0.9}
      />
    </Svg>
  );
}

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
      ? 'Inhale slowly through your nose...'
      : 'Exhale gently and check your intention...';

  return (
    <View style={[styles.backdrop, { backgroundColor: theme.colors.bg }]}>
      <View
        style={[
          styles.topPill,
          { backgroundColor: theme.colors.accentSoft, borderColor: theme.colors.accent },
        ]}>
        <Sparkles size={13} color={theme.colors.accent} />
        <Text style={[styles.topBadgeText, { color: theme.colors.accent }]}>
          MINDFUL PAUSE
        </Text>
      </View>

      <View style={styles.ringWrap}>
        <ProgressRing
          size={196}
          strokeWidth={8}
          progress={progress}
          color={theme.colors.accent}
          trackColor={theme.colors.surfaceElevated}>
          <KaiCompanionSvg accent={theme.colors.accent} />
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
                : 'Mindful pause complete — choose intentionally.'}
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <PrimaryButton
            label="Return to Focus"
            icon={<ShieldCheck size={18} color={theme.colors.accentText} />}
            onPress={onClose}
          />
          <Pressable
            disabled={remaining > 0}
            onPress={onClose}
            style={({ pressed }) => [
              styles.secondaryBtn,
              {
                opacity: remaining > 0 ? 0.45 : pressed ? 0.72 : 1,
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
              },
            ]}>
            <Text style={[styles.secondaryText, { color: theme.colors.textSecondary }]}>
              {remaining > 0
                ? `Take a breath... ${remaining}s`
                : `Continue to ${appName} (5m pass)`}
            </Text>
          </Pressable>
        </View>
      </View>

      <Text style={[styles.footerText, { color: theme.colors.textMuted }]}>
        Kairo • Your attention belongs to you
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
    paddingHorizontal: 22,
    gap: 16,
  },
  topPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  topBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  ringWrap: {
    marginVertical: 4,
  },
  countText: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 26,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  appHeading: {
    fontSize: 23,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  prompt: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  breathBox: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginVertical: 4,
  },
  breathText: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  secondaryBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: '700',
  },
  footerText: {
    fontSize: 12,
    marginTop: 4,
  },
});
