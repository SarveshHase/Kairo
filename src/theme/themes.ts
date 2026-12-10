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
    success: string;
    successSoft: string;
    warning: string;
    warningSoft: string;
    danger: string;
    dangerSoft: string;
    tabBarBg: string;
  };
}

export const KAIRO_THEMES: Record<ThemeId, KairoTheme> = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian AMOLED',
    description: 'True black OLED contrast for zero visual noise',
    isDark: true,
    colors: {
      bg: '#050608',
      surface: '#0E1117',
      surfaceElevated: '#161B26',
      border: '#232A38',
      text: '#F4F7FC',
      textSecondary: '#A8B3C7',
      textMuted: '#68748B',
      accent: '#7C6CFF',
      accentSoft: 'rgba(124, 108, 255, 0.16)',
      accentText: '#FFFFFF',
      success: '#34D399',
      successSoft: 'rgba(52, 211, 153, 0.14)',
      warning: '#FBBF24',
      warningSoft: 'rgba(251, 191, 36, 0.14)',
      danger: '#F87171',
      dangerSoft: 'rgba(248, 113, 113, 0.15)',
      tabBarBg: '#090B10',
    },
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Indigo',
    description: 'Deep twilight blue engineered for late study sessions',
    isDark: true,
    colors: {
      bg: '#0B1020',
      surface: '#131B31',
      surfaceElevated: '#1B2644',
      border: '#29375C',
      text: '#EEF2FF',
      textSecondary: '#A5B4DF',
      textMuted: '#6B7CA8',
      accent: '#38BDF8',
      accentSoft: 'rgba(56, 189, 248, 0.16)',
      accentText: '#071422',
      success: '#4ADE80',
      successSoft: 'rgba(74, 222, 128, 0.14)',
      warning: '#FACC15',
      warningSoft: 'rgba(250, 204, 21, 0.14)',
      danger: '#FB7185',
      dangerSoft: 'rgba(251, 113, 133, 0.15)',
      tabBarBg: '#0E1529',
    },
  },
  matcha: {
    id: 'matcha',
    name: 'Matcha Calm',
    description: 'Grounded forest sage for low-stress mindful work',
    isDark: true,
    colors: {
      bg: '#0B1310',
      surface: '#121E19',
      surfaceElevated: '#1A2B24',
      border: '#294036',
      text: '#ECFDF5',
      textSecondary: '#A7C7B9',
      textMuted: '#6A8E7F',
      accent: '#4ADE80',
      accentSoft: 'rgba(74, 222, 128, 0.15)',
      accentText: '#052E16',
      success: '#34D399',
      successSoft: 'rgba(52, 211, 153, 0.15)',
      warning: '#FBBF24',
      warningSoft: 'rgba(251, 191, 36, 0.15)',
      danger: '#F87171',
      dangerSoft: 'rgba(248, 113, 113, 0.15)',
      tabBarBg: '#0E1814',
    },
  },
  dawn: {
    id: 'dawn',
    name: 'Dawn Paper',
    description: 'Warm daytime paper contrast with soft ink accents',
    isDark: false,
    colors: {
      bg: '#F7F6F2',
      surface: '#FFFFFF',
      surfaceElevated: '#EFECE5',
      border: '#E2DDD2',
      text: '#16181D',
      textSecondary: '#525866',
      textMuted: '#888E9C',
      accent: '#5B4FE9',
      accentSoft: 'rgba(91, 79, 233, 0.12)',
      accentText: '#FFFFFF',
      success: '#059669',
      successSoft: 'rgba(5, 150, 105, 0.12)',
      warning: '#D97706',
      warningSoft: 'rgba(217, 119, 6, 0.12)',
      danger: '#DC2626',
      dangerSoft: 'rgba(220, 38, 38, 0.12)',
      tabBarBg: '#FFFFFF',
    },
  },
  amber: {
    id: 'amber',
    name: 'Amber Night',
    description: 'Zero-blue-light warm amber for Sleep Mode & wind-down',
    isDark: true,
    colors: {
      bg: '#100B06',
      surface: '#1B130B',
      surfaceElevated: '#281C10',
      border: '#3E2B18',
      text: '#FFF3E0',
      textSecondary: '#D4B48C',
      textMuted: '#8F714D',
      accent: '#F59E0B',
      accentSoft: 'rgba(245, 158, 11, 0.18)',
      accentText: '#1C1004',
      success: '#84CC16',
      successSoft: 'rgba(132, 204, 22, 0.14)',
      warning: '#FBBF24',
      warningSoft: 'rgba(251, 191, 36, 0.15)',
      danger: '#EF4444',
      dangerSoft: 'rgba(239, 68, 68, 0.15)',
      tabBarBg: '#140E08',
    },
  },
};

export const THEME_LIST: KairoTheme[] = Object.values(KAIRO_THEMES);
