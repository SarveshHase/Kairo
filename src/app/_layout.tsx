import React, { useEffect } from 'react';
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

  useEffect(() => {
    hydrate().finally(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
  }, [hydrate]);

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
            title: 'Settings & Themes',
            headerStyle: { backgroundColor: theme.colors.surface },
            headerTintColor: theme.colors.text,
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
