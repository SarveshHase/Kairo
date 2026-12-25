import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Globe, ShieldCheck, X } from 'lucide-react-native';
import { Card, PrimaryButton, ScreenContainer } from '@/components/ui';
import { FOCUS_BROWSER_SITES } from '@/services/webShieldEngine';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE } from '@/theme/themes';

export default function FocusBrowserWebScreen() {
  const theme = useKairoTheme();
  const shortForm = useKairoStore((s) => s.shortForm);
  const youtubeStudyMode = useKairoStore((s) => s.youtubeStudyMode);

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Globe size={20} color={theme.colors.accent} />
          <Text style={[styles.title, { color: theme.colors.text }]}>Focus browser</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close Focus browser"
          onPress={() => router.back()}
          style={[
            styles.closeBtn,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}>
          <X size={18} color={theme.colors.text} />
        </Pressable>
      </View>

      <Card style={styles.card}>
        <Text style={[styles.body, { color: theme.colors.textSecondary }]}>
          On Android and iOS, Kairo opens YouTube, Instagram, Reddit, and X inside this built-in
          distraction-free browser with your active Shorts, Reels, and YouTube Study Mode rules
          injected automatically.
        </Text>

        <View
          style={[
            styles.summaryBox,
            { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
          ]}>
          <View style={styles.summaryRow}>
            <ShieldCheck size={16} color={theme.colors.accent} />
            <Text style={[styles.summaryText, { color: theme.colors.text }]}>
              Active shields ({FOCUS_BROWSER_SITES.map((s) => s.label).join(', ')})
            </Text>
          </View>
          <Text style={[styles.summarySub, { color: theme.colors.textSecondary }]}>
            YouTube Shorts: {shortForm.youtubeShorts || youtubeStudyMode.enabled ? 'Blocked' : 'Off'}{' '}
            · Instagram Reels: {shortForm.instagramReels ? 'Blocked' : 'Off'} · Study Mode:{' '}
            {youtubeStudyMode.enabled ? 'On' : 'Off'}
          </Text>
        </View>

        <PrimaryButton label="Back to Blocker" onPress={() => router.back()} />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    gap: SPACE.md,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
  summaryBox: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACE.md,
    gap: 6,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  summaryText: {
    fontSize: 14,
    fontWeight: '600',
  },
  summarySub: {
    fontSize: 13,
    lineHeight: 18,
  },
});
