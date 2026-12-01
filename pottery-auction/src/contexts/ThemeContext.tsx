'use client';

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

export type Theme = 'garden' | 'receipt' | 'y2k';

export const THEMES: Theme[] = ['garden', 'receipt', 'y2k'];

/** Garden reuses the receipt page structure and reskins it in CSS. */
export function isPaperTheme(theme: Theme): boolean {
  return theme === 'receipt' || theme === 'garden';
}

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  cycleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children, initialTheme }: { children: ReactNode; initialTheme: Theme }) {
  const [theme, setThemeState] = useState<Theme>(initialTheme);


  const setTheme = useCallback((newTheme: Theme) => {
    document.cookie = `theme=${newTheme}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
    // theme_v marks this as a deliberate pick (see THEME_VERSION in middleware.ts)
    document.cookie = `theme_v=2; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
    window.location.reload();
  }, []);

  const cycleTheme = useCallback(() => {
    const idx = THEMES.indexOf(theme);
    setTheme(THEMES[(idx + 1) % THEMES.length]);
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, cycleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
