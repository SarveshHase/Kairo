import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KairoThemeProvider, useKairoTheme } from '@/theme/ThemeProvider';
import { useKairoStore } from '@/store/useKairoStore';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const theme = useKairoTheme();
  const hydrate = useKairoStore((s) => s.hydrate);
  const hydrated = useKairoStore((s) => s.hydrated);
  const refreshPermissions = useKairoStore((s) => s.refreshPermissions);
  const syncNativeUsageStats = useKairoStore((s) => s.syncNativeUsageStats);
  const syncToNative = useKairoStore((s) => s.syncToNative);

  useEffect(() => {
    hydrate().finally(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
  }, [hydrate]);

  // Automatically re-check Android/iOS permissions, pull real UsageStats, and sync rules on resume
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshPermissions().catch(() => {});
        syncNativeUsageStats().catch(() => {});
        syncToNative().catch(() => {});
      }
    });
    return () => sub.remove();
  }, [refreshPermissions, syncNativeUsageStats, syncToNative]);

  if (!hydrated) {
    return null;
  }

  return (
    <>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.bg },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="settings"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: 'Settings',
            headerStyle: { backgroundColor: theme.colors.bg },
            headerShadowVisible: false,
            headerTintColor: theme.colors.text,
          }}
        />
        <Stack.Screen
          name="browser"
          options={{
            headerShown: false,
            animation: 'slide_from_bottom',
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <KairoThemeProvider>
        <RootNavigator />
      </KairoThemeProvider>
    </SafeAreaProvider>
  );
}
