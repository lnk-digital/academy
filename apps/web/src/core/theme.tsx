import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  themeConfig,
  type FontScalePreset,
  type ThemeMode,
} from '@config/theme.config';

const THEME_STORAGE_KEY = 'academy_theme_mode';
const FONT_SCALE_STORAGE_KEY = 'academy_font_scale';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  fontScale: FontScalePreset;
  setFontScale: (scale: FontScalePreset) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

function readStoredFontScale(): FontScalePreset {
  try {
    const stored = localStorage.getItem(FONT_SCALE_STORAGE_KEY);
    if (stored === 'sm' || stored === 'md' || stored === 'lg') {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  return themeConfig.defaultFontScale;
}

function applyThemeToDocument(mode: ThemeMode, scale: FontScalePreset) {
  const root = document.documentElement;
  const tokens = themeConfig.modes[mode];

  for (const [tokenKey, tokenValue] of Object.entries(tokens)) {
    root.style.setProperty(tokenKey, tokenValue);
  }

  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const scalePreset = themeConfig.fontScales[scale];
  root.style.fontSize = `${scalePreset.basePx}px`;
  root.style.setProperty('--font-scale-ratio', String(scalePreset.scaleRatio));
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readStoredTheme);
  const [fontScale, setFontScaleState] = useState<FontScalePreset>(readStoredFontScale);

  useEffect(() => {
    applyThemeToDocument(theme, fontScale);
  }, [theme, fontScale]);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }, []);

  const setFontScale = useCallback((scale: FontScalePreset) => {
    setFontScaleState(scale);
    try {
      localStorage.setItem(FONT_SCALE_STORAGE_KEY, scale);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      fontScale,
      setFontScale,
    }),
    [theme, setTheme, toggleTheme, fontScale, setFontScale]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
