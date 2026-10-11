import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { appStorage } from '@/lib/storage';

import { darkColors, lightColors, type ColorTokens } from './colors';
import { elevation, layout, motion, radius, spacing, typography } from './tokens';

export type ColorScheme = 'light' | 'dark';
export type SchemePreference = 'system' | ColorScheme;

export interface Theme {
  scheme: ColorScheme;
  colors: ColorTokens;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  elevation: typeof elevation;
  motion: typeof motion;
  layout: typeof layout;
}

export function buildTheme(scheme: ColorScheme): Theme {
  return {
    scheme,
    colors: scheme === 'dark' ? darkColors : lightColors,
    spacing,
    radius,
    typography,
    elevation,
    motion,
    layout,
  };
}

interface ThemeContextValue {
  theme: Theme;
  preference: SchemePreference;
  setPreference: (preference: SchemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const PREFERENCE_KEY = 'theme.preference';

function readPreference(): SchemePreference {
  try {
    const stored = appStorage.getString(PREFERENCE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

/** Follows the system light/dark setting unless the user picks one in Settings. */
export function ThemeProvider({
  children,
  forceScheme,
}: {
  children: ReactNode;
  /** Tests and the style guide can pin a scheme */
  forceScheme?: ColorScheme;
}) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<SchemePreference>(readPreference);

  const scheme: ColorScheme =
    forceScheme ?? (preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: buildTheme(scheme),
      preference,
      setPreference: (next) => {
        setPreferenceState(next);
        try {
          if (next === 'system') appStorage.remove(PREFERENCE_KEY);
          else appStorage.set(PREFERENCE_KEY, next);
        } catch {
          // Preference just won't persist; the in-memory choice still applies.
        }
      },
    }),
    [scheme, preference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside <ThemeProvider>');
  return context.theme;
}

export function useThemePreference() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useThemePreference must be used inside <ThemeProvider>');
  return { preference: context.preference, setPreference: context.setPreference };
}
