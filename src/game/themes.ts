import type { BackPresetId, FacePresetId, FeltPresetId, Suit, ThemeConfig } from './types';

export interface FeltPreset {
  id: Exclude<FeltPresetId, 'custom'>;
  name: string;
  color: string;
  accent: string;
  slotBorder: string;
}

export interface BackPreset {
  id: Exclude<BackPresetId, 'custom'>;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
}

export interface FacePreset {
  id: FacePresetId;
  name: string;
  cardBg: string;
  cardBorder: string;
  textShadow?: string;
  suitColors: Record<Suit, string>;
  isDark: boolean;
}

export const FELT_PRESETS: FeltPreset[] = [
  {
    id: 'classic-green',
    name: 'Verde Clássico',
    color: '#0F5132',
    accent: '#D4A853',
    slotBorder: 'rgba(255, 255, 255, 0.24)',
  },
  {
    id: 'navy',
    name: 'Azul Marinho',
    color: '#102A43',
    accent: '#D4A853',
    slotBorder: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'burgundy',
    name: 'Vinho Real',
    color: '#4A1525',
    accent: '#E0B86A',
    slotBorder: 'rgba(255, 255, 255, 0.24)',
  },
  {
    id: 'walnut',
    name: 'Madeira Nogueira',
    color: '#2F2019',
    accent: '#D9A760',
    slotBorder: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'slate',
    name: 'Ardósia',
    color: '#1E293B',
    accent: '#E2B761',
    slotBorder: 'rgba(255, 255, 255, 0.22)',
  },
];

export const BACK_PRESETS: BackPreset[] = [
  {
    id: 'classic-blue',
    name: 'Azul Clássico',
    primary: '#1E3A8A',
    secondary: '#1D4ED8',
    accent: '#E2E8F0',
  },
  {
    id: 'classic-red',
    name: 'Vermelho Clássico',
    primary: '#881337',
    secondary: '#BE123C',
    accent: '#FDE68A',
  },
  {
    id: 'emerald-gold',
    name: 'Esmeralda',
    primary: '#065F46',
    secondary: '#047857',
    accent: '#F5C76B',
  },
  {
    id: 'royal-gold',
    name: 'Dourado',
    primary: '#713F12',
    secondary: '#A16207',
    accent: '#FEF08A',
  },
  {
    id: 'graphite',
    name: 'Grafite',
    primary: '#1F2937',
    secondary: '#374151',
    accent: '#CBD5E1',
  },
];

export const FACE_PRESETS: FacePreset[] = [
  {
    id: 'classic-white',
    name: 'Clássico',
    cardBg: '#FFFFFF',
    cardBorder: '#CBD5E1',
    suitColors: {
      spades: '#111827',
      clubs: '#111827',
      hearts: '#C81E1E',
      diamonds: '#C81E1E',
    },
    isDark: false,
  },
  {
    id: 'vintage-cream',
    name: 'Creme Vintage',
    cardBg: '#F9F3E5',
    cardBorder: '#D8CCB4',
    suitColors: {
      spades: '#231F1B',
      clubs: '#231F1B',
      hearts: '#A62323',
      diamonds: '#A62323',
    },
    isDark: false,
  },
  {
    id: 'four-color',
    name: '4 Cores',
    cardBg: '#FFFFFF',
    cardBorder: '#CBD5E1',
    suitColors: {
      spades: '#111827',
      hearts: '#DC2626',
      diamonds: '#1D4ED8',
      clubs: '#15803D',
    },
    isDark: false,
  },
  {
    id: 'night-dark',
    name: 'Noturno',
    cardBg: '#1E242D',
    cardBorder: '#3B4656',
    suitColors: {
      spades: '#F1F5F9',
      clubs: '#E2E8F0',
      hearts: '#FB7185',
      diamonds: '#FB923C',
    },
    isDark: true,
  },
];

export const DEFAULT_THEME: ThemeConfig = {
  feltPreset: 'classic-green',
  customFeltColor: '#0F5132',
  backPreset: 'classic-red',
  customBackColor: '#881337',
  facePreset: 'classic-white',
  leftHanded: false,
  soundEnabled: true,
  soundProfile: 'classic',
  soundVolume: 0.75,
  hapticsEnabled: true,
  hapticIntensity: 'light',
  showMoveHints: true,
  strategyHintsEnabled: true,
  autoCompleteEnabled: true,
  largeIndex: false,
};

export function resolveFeltColor(theme: ThemeConfig): string {
  if (theme.feltPreset === 'custom') return theme.customFeltColor;
  return FELT_PRESETS.find((p) => p.id === theme.feltPreset)?.color ?? '#0F5132';
}

export function resolveBackColors(theme: ThemeConfig): { primary: string; secondary: string; accent: string } {
  if (theme.backPreset === 'custom') {
    return {
      primary: theme.customBackColor,
      secondary: adjustBrightness(theme.customBackColor, 20),
      accent: isLightColor(theme.customBackColor) ? '#1E293B' : '#F8FAFC',
    };
  }
  const preset = BACK_PRESETS.find((p) => p.id === theme.backPreset) ?? BACK_PRESETS[1];
  return { primary: preset.primary, secondary: preset.secondary, accent: preset.accent };
}

export function resolveFacePreset(theme: ThemeConfig): FacePreset {
  return FACE_PRESETS.find((p) => p.id === theme.facePreset) ?? FACE_PRESETS[0];
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return null;
  const num = Number.parseInt(clean, 16);
  if (Number.isNaN(num)) return null;
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function isLightColor(hex: string): boolean {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return lum > 0.62;
}

export function adjustBrightness(hex: string, amount: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v + amount)));
  const toHex = (v: number) => v.toString(16).padStart(2, '0');
  return `#${toHex(clamp(rgb.r))}${toHex(clamp(rgb.g))}${toHex(clamp(rgb.b))}`;
}

export function getTableInk(hex: string): {
  text: string;
  muted: string;
  surface: string;
  border: string;
  slotBg: string;
  slotBorder: string;
} {
  const light = isLightColor(hex);
  if (light) {
    return {
      text: '#0F172A',
      muted: 'rgba(15, 23, 42, 0.68)',
      surface: 'rgba(255, 255, 255, 0.72)',
      border: 'rgba(15, 23, 42, 0.14)',
      slotBg: 'rgba(15, 23, 42, 0.08)',
      slotBorder: 'rgba(15, 23, 42, 0.24)',
    };
  }
  return {
    text: '#F8FAFC',
    muted: 'rgba(248, 250, 252, 0.72)',
    surface: 'rgba(0, 0, 0, 0.26)',
    border: 'rgba(255, 255, 255, 0.14)',
    slotBg: 'rgba(0, 0, 0, 0.20)',
    slotBorder: 'rgba(255, 255, 255, 0.24)',
  };
}
