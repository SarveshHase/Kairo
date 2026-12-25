import type { ThemeId } from '@/types/kairo';

export interface KairoTheme {
  id: ThemeId;
  name: string;
  description: string;
  isDark: boolean;
  colors: {
    bg: string;
    surface: string;
    surfaceElevated: string;
    border: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    accent: string;
    accentSoft: string;
    accentText: string;
    secondaryAccent: string;
    success: string;
    successSoft: string;
    warning: string;
    warningSoft: string;
    danger: string;
    dangerSoft: string;
    tabBarBg: string;
  };
}

/**
 * Tasteskill 2.5 Color System for Kairo:
 * - 90-95% neutral grounds, surfaces, and hairlines (never pure #000000).
 * - Zero violet/lavender hues anywhere (strictly derived from Kairo's K-hourglass logo:
 *   deep ink navy, luminous teal/cyan, and warm hourglass amber).
 * - High-contrast text (>= 7:1 primary ink, >= 4.5:1 muted ink, >= 7:1 on filled primary buttons).
 */
export const KAIRO_THEMES: Record<ThemeId, KairoTheme> = {
  ember: {
    id: 'ember',
    name: 'Ember Carbon',
    description: 'Matte carbon charcoal with vermilion coral from the Kairo mark',
    isDark: true,
    colors: {
      bg: '#12120F',
      surface: '#1C1C18',
      surfaceElevated: '#262621',
      border: '#34342D',
      text: '#F5F3EE',
      textSecondary: '#AAA69C',
      textMuted: '#7B776E',
      accent: '#F05A36',
      accentSoft: 'rgba(240, 90, 54, 0.16)',
      accentText: '#140906',
      secondaryAccent: '#FF7D5C',
      success: '#34C77B',
      successSoft: 'rgba(52, 199, 123, 0.14)',
      warning: '#F0A030',
      warningSoft: 'rgba(240, 160, 48, 0.14)',
      danger: '#F25C54',
      dangerSoft: 'rgba(242, 92, 84, 0.16)',
      tabBarBg: '#161613',
    },
  },
  obsidian: {
    id: 'obsidian',
    name: 'Kairo Deep',
    description: 'Deep navy ground with teal accent from the Kairo emblem',
    isDark: true,
    colors: {
      bg: '#0B101A',
      surface: '#121926',
      surfaceElevated: '#192233',
      border: '#243046',
      text: '#F2F5FA',
      textSecondary: '#9CA8BD',
      textMuted: '#72809A',
      accent: '#18C4A8',
      accentSoft: 'rgba(24, 196, 168, 0.14)',
      accentText: '#041A16',
      secondaryAccent: '#22B8E6',
      success: '#29C788',
      successSoft: 'rgba(41, 199, 136, 0.14)',
      warning: '#F0A030',
      warningSoft: 'rgba(240, 160, 48, 0.14)',
      danger: '#F26464',
      dangerSoft: 'rgba(242, 100, 100, 0.14)',
      tabBarBg: '#0E1420',
    },
  },
  midnight: {
    id: 'midnight',
    name: 'Nordic Slate',
    description: 'Charcoal slate with crisp cyan highlights',
    isDark: true,
    colors: {
      bg: '#0D1117',
      surface: '#141B24',
      surfaceElevated: '#1C2633',
      border: '#283547',
      text: '#F0F4F8',
      textSecondary: '#9AA8B8',
      textMuted: '#718094',
      accent: '#22B8E6',
      accentSoft: 'rgba(34, 184, 230, 0.14)',
      accentText: '#041720',
      secondaryAccent: '#18C4A8',
      success: '#32C785',
      successSoft: 'rgba(50, 199, 133, 0.14)',
      warning: '#EEA236',
      warningSoft: 'rgba(238, 162, 54, 0.14)',
      danger: '#EF6464',
      dangerSoft: 'rgba(239, 100, 100, 0.14)',
      tabBarBg: '#10161E',
    },
  },
  matcha: {
    id: 'matcha',
    name: 'Pine Ink',
    description: 'Low-glare forest neutral built for long study blocks',
    isDark: true,
    colors: {
      bg: '#0B110E',
      surface: '#121B16',
      surfaceElevated: '#192620',
      border: '#26382F',
      text: '#EFF6F2',
      textSecondary: '#9AB3A6',
      textMuted: '#6E887B',
      accent: '#2DC784',
      accentSoft: 'rgba(45, 199, 132, 0.14)',
      accentText: '#051F14',
      secondaryAccent: '#18C4A8',
      success: '#2DC784',
      successSoft: 'rgba(45, 199, 132, 0.14)',
      warning: '#EFA53A',
      warningSoft: 'rgba(239, 165, 58, 0.14)',
      danger: '#EE6868',
      dangerSoft: 'rgba(238, 104, 104, 0.14)',
      tabBarBg: '#0E1511',
    },
  },
  dawn: {
    id: 'dawn',
    name: 'Paper Daylight',
    description: 'Warm daylight paper with deep charcoal ink and ocean teal',
    isDark: false,
    colors: {
      bg: '#F5F4EF',
      surface: '#FFFFFF',
      surfaceElevated: '#ECEAE3',
      border: '#DDD9CE',
      text: '#14181F',
      textSecondary: '#4B5362',
      textMuted: '#687182',
      accent: '#0B8A76',
      accentSoft: 'rgba(11, 138, 118, 0.11)',
      accentText: '#FFFFFF',
      secondaryAccent: '#0B7EA8',
      success: '#0E8A5F',
      successSoft: 'rgba(14, 138, 95, 0.11)',
      warning: '#B9730B',
      warningSoft: 'rgba(185, 115, 11, 0.12)',
      danger: '#C93434',
      dangerSoft: 'rgba(201, 52, 52, 0.11)',
      tabBarBg: '#FAF9F5',
    },
  },
  amber: {
    id: 'amber',
    name: 'Amber Night',
    description: 'Zero-blue-light warm sand palette for bedtime wind-down',
    isDark: true,
    colors: {
      bg: '#110C07',
      surface: '#1A130C',
      surfaceElevated: '#251B12',
      border: '#382A1C',
      text: '#FAF1E4',
      textSecondary: '#C8B296',
      textMuted: '#917B60',
      accent: '#E89624',
      accentSoft: 'rgba(232, 150, 36, 0.16)',
      accentText: '#1A1004',
      secondaryAccent: '#D97706',
      success: '#84B83A',
      successSoft: 'rgba(132, 184, 58, 0.14)',
      warning: '#E89624',
      warningSoft: 'rgba(232, 150, 36, 0.16)',
      danger: '#E35B5B',
      dangerSoft: 'rgba(227, 91, 91, 0.15)',
      tabBarBg: '#140E09',
    },
  },
};

export const THEME_LIST: KairoTheme[] = Object.values(KAIRO_THEMES);

export const SPACE = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;
