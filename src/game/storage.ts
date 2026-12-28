import {
  clampVolume,
  isValidHapticIntensity,
  isValidSoundProfile,
} from './feedback';
import { normalizeDailyStore } from './daily';
import { EMPTY_STATS, normalizeStats } from './stats';
import { DEFAULT_THEME } from './themes';
import type { DailyChallengeStore, GameStats, SolitaireState, ThemeConfig } from './types';

const THEME_KEY = 'paciencia_theme_v1';
const GAME_KEY = 'paciencia_game_v1';
const STATS_KEY = 'paciencia_stats_v1';
const DAILY_KEY = 'paciencia_daily_v1';

export const DEFAULT_STATS: GameStats = { ...EMPTY_STATS };

export function loadTheme(): ThemeConfig {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (!raw) return { ...DEFAULT_THEME };
    const parsed = JSON.parse(raw) as Partial<ThemeConfig>;
    return {
      ...DEFAULT_THEME,
      ...parsed,
      soundProfile: isValidSoundProfile(parsed.soundProfile)
        ? parsed.soundProfile
        : DEFAULT_THEME.soundProfile,
      soundVolume:
        typeof parsed.soundVolume === 'number'
          ? clampVolume(parsed.soundVolume)
          : DEFAULT_THEME.soundVolume,
      hapticIntensity: isValidHapticIntensity(parsed.hapticIntensity)
        ? parsed.hapticIntensity
        : DEFAULT_THEME.hapticIntensity,
    };
  } catch {
    return { ...DEFAULT_THEME };
  }
}

export function saveTheme(theme: ThemeConfig): void {
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify(theme));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSavedGame(): SolitaireState | null {
  try {
    const raw = localStorage.getItem(GAME_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SolitaireState;
    if (
      !parsed ||
      !Array.isArray(parsed.stock) ||
      !Array.isArray(parsed.waste) ||
      !Array.isArray(parsed.foundations) ||
      parsed.foundations.length !== 4 ||
      !Array.isArray(parsed.tableau) ||
      parsed.tableau.length !== 7
    ) {
      return null;
    }
    return {
      ...parsed,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      undoCount: typeof parsed.undoCount === 'number' ? parsed.undoCount : 0,
      wasteCycleCount: typeof parsed.wasteCycleCount === 'number' ? parsed.wasteCycleCount : 0,
      elapsedSeconds: typeof parsed.elapsedSeconds === 'number' ? parsed.elapsedSeconds : 0,
    };
  } catch {
    return null;
  }
}

export function saveGame(state: SolitaireState): void {
  try {
    // Cap persisted history so localStorage stays lightweight on phones
    const trimmed: SolitaireState = {
      ...state,
      history: state.history.slice(-120),
    };
    localStorage.setItem(GAME_KEY, JSON.stringify(trimmed));
  } catch {
    // Fallback: retry saving without undo history if quota exceeded
    try {
      localStorage.setItem(GAME_KEY, JSON.stringify({ ...state, history: [] }));
    } catch {
      // Ignore
    }
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(GAME_KEY);
  } catch {
    // Ignore
  }
}

export function loadStats(): GameStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return normalizeStats(null);
    return normalizeStats(JSON.parse(raw) as Partial<GameStats>);
  } catch {
    return normalizeStats(null);
  }
}

export function saveStats(stats: GameStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(normalizeStats(stats)));
  } catch {
    // Ignore
  }
}

export function clearStats(): void {
  try {
    localStorage.removeItem(STATS_KEY);
  } catch {
    // Ignore
  }
}

export function loadDailyStore(): DailyChallengeStore {
  try {
    const raw = localStorage.getItem(DAILY_KEY);
    if (!raw) return normalizeDailyStore(null);
    return normalizeDailyStore(JSON.parse(raw) as Partial<DailyChallengeStore>);
  } catch {
    return normalizeDailyStore(null);
  }
}

export function saveDailyStore(store: DailyChallengeStore): void {
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify(normalizeDailyStore(store)));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
