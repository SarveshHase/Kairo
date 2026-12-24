import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Globe, ShieldCheck, X } from 'lucide-react-native';
import { PrimaryButton } from '@/components/ui';
import { FOCUS_BROWSER_SITES, type FocusBrowserSiteId } from '@/services/webShieldEngine';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE } from '@/theme/themes';

export function FocusBrowserModal({
  visible,
  onClose,
}: {
  visible: boolean;
  initialSite?: FocusBrowserSiteId;
  onClose: () => void;
}) {
  const theme = useKairoTheme();
  const shortForm = useKairoStore((s) => s.shortForm);
  const youtubeStudyMode = useKairoStore((s) => s.youtubeStudyMode);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.card,
            { backgroundColor: theme.colors.bg, borderColor: theme.colors.border },
          ]}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Globe size={18} color={theme.colors.accent} />
              <Text style={[styles.title, { color: theme.colors.text }]}>Focus browser</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close Focus browser"
              onPress={onClose}
              style={styles.closeBtn}>
              <X size={20} color={theme.colors.text} />
            </Pressable>
          </View>

          <Text style={[styles.body, { color: theme.colors.textSecondary }]}>
            On iOS and Android, Kairo opens YouTube, Instagram, Reddit, and X inside a built-in
            distraction-free browser with your active Shorts, Reels, and YouTube Study Mode rules
            injected automatically.
          </Text>

          <View style={[styles.summaryBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <View style={styles.summaryRow}>
              <ShieldCheck size={16} color={theme.colors.accent} />
              <Text style={[styles.summaryText, { color: theme.colors.text }]}>
                Active web shields ({FOCUS_BROWSER_SITES.map((s) => s.label).join(', ')})
              </Text>
            </View>
            <Text style={[styles.summarySub, { color: theme.colors.textSecondary }]}>
              YouTube Shorts: {shortForm.youtubeShorts || youtubeStudyMode.enabled ? 'Blocked' : 'Off'} ·
              Instagram Reels: {shortForm.instagramReels ? 'Blocked' : 'Off'} ·
              Study Mode: {youtubeStudyMode.enabled ? 'On' : 'Off'}
            </Text>
          </View>

          <PrimaryButton label="Close" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(6, 10, 18, 0.78)',
    padding: SPACE.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACE.lg,
    gap: SPACE.md,
  },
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
    fontSize: 18,
    fontWeight: '700',
  },
  closeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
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
