import React from 'react';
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
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ color, size }) => <Flame size={size - 4} color={color} />,
        }}
      />
      <Tabs.Screen
        name="focus"
        options={{
          title: 'Focus',
          tabBarIcon: ({ color, size }) => <Timer size={size - 4} color={color} />,
        }}
      />
      <Tabs.Screen
        name="blocker"
        options={{
          title: 'Blocker',
          tabBarIcon: ({ color, size }) => <Shield size={size - 4} color={color} />,
        }}
      />
      <Tabs.Screen
        name="sounds"
        options={{
          title: 'Sounds',
          tabBarIcon: ({ color, size }) => <Music size={size - 4} color={color} />,
        }}
      />
      <Tabs.Screen
        name="schedules"
        options={{
          title: 'Schedules',
          tabBarIcon: ({ color, size }) => <CalendarClock size={size - 4} color={color} />,
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: 'Insights',
          tabBarIcon: ({ color, size }) => <BarChart3 size={size - 4} color={color} />,
        }}
      />
    </Tabs>
  );
}
