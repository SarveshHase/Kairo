import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import {
  BarChart3,
  CalendarClock,
  Flame,
  Music,
  Shield,
  Timer,
} from 'lucide-react-native';
import { useKairoTheme } from '@/theme/ThemeProvider';

function TabIcon({
  focused,
  accent,
  children,
}: {
  focused: boolean;
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.iconWrap}>
      {focused ? <View style={[styles.indicator, { backgroundColor: accent }]} /> : null}
      {children}
    </View>
  );
}

export default function TabLayout() {
  const theme = useKairoTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.accent,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.tabBarBg,
          borderTopColor: theme.colors.border,
          borderTopWidth: 1,
          height: 66,
          paddingBottom: 8,
          paddingTop: 4,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused} accent={theme.colors.accent}>
              <Flame size={size - 4} color={color} />
            </TabIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="focus"
        options={{
          title: 'Focus',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused} accent={theme.colors.accent}>
              <Timer size={size - 4} color={color} />
            </TabIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="blocker"
        options={{
          title: 'Blocker',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused} accent={theme.colors.accent}>
              <Shield size={size - 4} color={color} />
            </TabIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="sounds"
        options={{
          title: 'Sounds',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused} accent={theme.colors.accent}>
              <Music size={size - 4} color={color} />
            </TabIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="schedules"
        options={{
          title: 'Schedules',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused} accent={theme.colors.accent}>
              <CalendarClock size={size - 4} color={color} />
            </TabIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: 'Insights',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIcon focused={focused} accent={theme.colors.accent}>
              <BarChart3 size={size - 4} color={color} />
            </TabIcon>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
  },
  indicator: {
    position: 'absolute',
    top: -4,
    width: 20,
    height: 2,
    borderRadius: 1,
  },
});
