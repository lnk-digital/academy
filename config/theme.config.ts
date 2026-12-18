export type ThemeMode = 'light' | 'dark';
export type FontScalePreset = 'sm' | 'md' | 'lg';

export interface ThemeTokens {
  '--bg-canvas': string;
  '--bg-surface': string;
  '--bg-subtle': string;
  '--text-primary': string;
  '--text-secondary': string;
  '--text-muted': string;
  '--border-hairline': string;
  '--border-strong': string;
  '--accent-primary': string;
  '--accent-primary-hover': string;
  '--accent-soft': string;
  '--accent-contrast': string;
  '--status-warning': string;
  '--status-danger': string;
}

export interface ThemeConfig {
  modes: Record<ThemeMode, ThemeTokens>;
  typography: {
    arabicFont: string;
    latinFont: string;
    monoFont: string;
  };
  fontScales: Record<
    FontScalePreset,
    {
      label: { ar: string; en: string };
      basePx: number;
      scaleRatio: number;
    }
  >;
  defaultFontScale: FontScalePreset;
}

export const themeConfig: ThemeConfig = {
  modes: {
    light: {
      '--bg-canvas': '#FAF9F7',
      '--bg-surface': '#FFFFFF',
      '--bg-subtle': '#F3F0EC',
      '--text-primary': '#1C1917',
      '--text-secondary': '#57534E',
      '--text-muted': '#8A837C',
      '--border-hairline': '#E7E2DC',
      '--border-strong': '#D4CCC3',
      '--accent-primary': '#C25E2E',
      '--accent-primary-hover': '#A94F24',
      '--accent-soft': '#F8ECE6',
      '--accent-contrast': '#FFFFFF',
      '--status-warning': '#B45309',
      '--status-danger': '#B91C1C',
    },
    dark: {
      '--bg-canvas': '#141210',
      '--bg-surface': '#1C1917',
      '--bg-subtle': '#26221F',
      '--text-primary': '#F5F2EE',
      '--text-secondary': '#C7C0B8',
      '--text-muted': '#8C847B',
      '--border-hairline': '#2C2723',
      '--border-strong': '#3D3630',
      '--accent-primary': '#D47142',
      '--accent-primary-hover': '#C25E2E',
      '--accent-soft': '#2F2018',
      '--accent-contrast': '#141210',
      '--status-warning': '#D97706',
      '--status-danger': '#DC2626',
    },
  },
  typography: {
    arabicFont: "'Cairo', system-ui, -apple-system, sans-serif",
    latinFont: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
  },
  fontScales: {
    sm: {
      label: { ar: 'صغير', en: 'Small' },
      basePx: 14,
      scaleRatio: 1.15,
    },
    md: {
      label: { ar: 'متوسط', en: 'Medium' },
      basePx: 16,
      scaleRatio: 1.2,
    },
    lg: {
      label: { ar: 'كبير', en: 'Large' },
      basePx: 18,
      scaleRatio: 1.25,
    },
  },
  defaultFontScale: 'md',
};
