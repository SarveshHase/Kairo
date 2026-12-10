import React, { createContext, useContext, useMemo } from 'react';
import { isSleepModeCurrentlyActive } from '@/services/rulesEngine';
import { useKairoStore } from '@/store/useKairoStore';
import { KAIRO_THEMES, type KairoTheme } from '@/theme/themes';

const ThemeContext = createContext<KairoTheme>(KAIRO_THEMES.obsidian);

export function KairoThemeProvider({ children }: { children: React.ReactNode }) {
  const themeId = useKairoStore((s) => s.themeId);
  const sleepMode = useKairoStore((s) => s.sleepMode);

  const activeTheme = useMemo(() => {
    if (sleepMode.enabled && sleepMode.autoAmberTheme && isSleepModeCurrentlyActive(sleepMode)) {
      return KAIRO_THEMES.amber;
    }
    return KAIRO_THEMES[themeId] ?? KAIRO_THEMES.obsidian;
  }, [themeId, sleepMode]);

  return <ThemeContext.Provider value={activeTheme}>{children}</ThemeContext.Provider>;
}

export function useKairoTheme(): KairoTheme {
  return useContext(ThemeContext);
}
