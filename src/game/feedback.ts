import type { HapticIntensity, SoundProfileId } from './types';

export type HapticEvent =
  | 'move'
  | 'draw'
  | 'flip'
  | 'recycle'
  | 'foundation'
  | 'undo'
  | 'invalid'
  | 'hint'
  | 'victory'
  | 'preview';

export interface SoundProfileMeta {
  id: SoundProfileId;
  name: string;
}

export interface HapticIntensityMeta {
  id: HapticIntensity;
  name: string;
}

export interface SoundProfileParams {
  gainScale: number;
  filterFreqScale: number;
  durationScale: number;
  pitchScale: number;
  noiseTypeScale: number;
  toneType: OscillatorType;
  accentType: OscillatorType;
}

export const DEFAULT_SOUND_VOLUME = 0.75;

export const SOUND_PROFILES: SoundProfileMeta[] = [
  { id: 'classic', name: 'Clássico' },
  { id: 'soft', name: 'Suave' },
  { id: 'crisp', name: 'Nítido' },
  { id: 'retro', name: 'Retrô' },
];

export const HAPTIC_INTENSITIES: HapticIntensityMeta[] = [
  { id: 'light', name: 'Leve' },
  { id: 'medium', name: 'Médio' },
  { id: 'strong', name: 'Firme' },
];

export function clampVolume(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_SOUND_VOLUME;
  }
  return Math.max(0, Math.min(1, value));
}

export function isValidSoundProfile(value: unknown): value is SoundProfileId {
  return value === 'classic' || value === 'soft' || value === 'crisp' || value === 'retro';
}

export function isValidHapticIntensity(value: unknown): value is HapticIntensity {
  return value === 'light' || value === 'medium' || value === 'strong';
}

export function getSoundProfileParams(
  profile: SoundProfileId,
  volume: number
): SoundProfileParams {
  const safeVol = clampVolume(volume);

  if (profile === 'soft') {
    return {
      gainScale: safeVol * 0.72,
      filterFreqScale: 0.62,
      durationScale: 1.18,
      pitchScale: 0.88,
      noiseTypeScale: 0.85,
      toneType: 'sine',
      accentType: 'sine',
    };
  }

  if (profile === 'crisp') {
    return {
      gainScale: safeVol * 1.12,
      filterFreqScale: 1.48,
      durationScale: 0.84,
      pitchScale: 1.12,
      noiseTypeScale: 1.2,
      toneType: 'triangle',
      accentType: 'sine',
    };
  }

  if (profile === 'retro') {
    return {
      gainScale: safeVol * 0.68,
      filterFreqScale: 1.25,
      durationScale: 0.76,
      pitchScale: 1.05,
      noiseTypeScale: 0.65,
      toneType: 'square',
      accentType: 'triangle',
    };
  }

  return {
    gainScale: safeVol,
    filterFreqScale: 1.0,
    durationScale: 1.0,
    pitchScale: 1.0,
    noiseTypeScale: 1.0,
    toneType: 'sine',
    accentType: 'triangle',
  };
}

const BASE_MS: Record<HapticIntensity, number> = {
  light: 9,
  medium: 18,
  strong: 30,
};

export function getHapticPattern(
  event: HapticEvent,
  intensity: HapticIntensity
): number | number[] {
  const base = BASE_MS[intensity] ?? BASE_MS.light;

  switch (event) {
    case 'foundation':
      return [base, 28, Math.round(base * 1.35)];
    case 'invalid':
      return [Math.max(8, Math.round(base * 0.8)), 34, Math.max(8, Math.round(base * 0.8))];
    case 'victory':
      return [base, 40, base, 40, Math.round(base * 1.5), 45, Math.round(base * 2)];
    case 'recycle':
      return Math.max(7, Math.round(base * 0.85));
    case 'undo':
      return Math.max(7, Math.round(base * 0.8));
    case 'hint':
      return Math.max(8, Math.round(base * 0.9));
    case 'draw':
    case 'flip':
      return Math.max(6, Math.round(base * 0.75));
    case 'preview':
    case 'move':
    default:
      return base;
  }
}

type VibrateFn = (pattern: number | number[]) => boolean;

export function triggerHaptic(
  event: HapticEvent,
  enabled: boolean,
  intensity: HapticIntensity,
  vibrateFn?: VibrateFn
): boolean {
  if (!enabled) return false;

  const fn =
    vibrateFn !== undefined
      ? vibrateFn
      : typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
      ? (p: number | number[]) => navigator.vibrate(p)
      : undefined;

  if (!fn) return false;

  try {
    return Boolean(fn(getHapticPattern(event, intensity)));
  } catch {
    return false;
  }
}
