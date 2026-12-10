import React from 'react';
import { Link } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { ScreenContainer } from '@/components/ui';
import { useKairoTheme } from '@/theme/ThemeProvider';

export default function NotFoundScreen() {
  const theme = useKairoTheme();
  return (
    <ScreenContainer scroll={false} contentStyle={styles.center}>
      <Text style={[styles.title, { color: theme.colors.text }]}>Screen not found</Text>
      <Link href="/" style={[styles.link, { color: theme.colors.accent }]}>
        Return to Kairo Today
      </Link>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  link: {
    fontSize: 15,
    fontWeight: '600',
  },
});
