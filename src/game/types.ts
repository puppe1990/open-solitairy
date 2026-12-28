export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type SuitColor = 'black' | 'red';
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
export type DrawCount = 1 | 3;

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
  faceUp: boolean;
}

export type PileLocation =
  | { zone: 'stock' }
  | { zone: 'waste' }
  | { zone: 'foundation'; index: number }
  | { zone: 'tableau'; index: number };

export interface HistoryEntry {
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableau: Card[][];
  score: number;
  moves: number;
  wasteCycleCount: number;
}

export interface SolitaireState {
  stock: Card[];
  waste: Card[];
  foundations: Card[][]; // 4 piles: index 0..3
  tableau: Card[][]; // 7 columns: index 0..6
  drawCount: DrawCount;
  score: number;
  moves: number;
  elapsedSeconds: number;
  undoCount: number;
  wasteCycleCount: number;
  seed: number;
  initialDeal: {
    stock: Card[];
    tableau: Card[][];
  };
  history: HistoryEntry[];
  won: boolean;
  dailyChallengeDate?: string; // YYYY-MM-DD (UTC) when playing a daily challenge
}

export interface HintResult {
  source: PileLocation;
  cardIndex: number;
  destination: PileLocation;
  description: string;
  priority: number;
}

export type StrategyHintKind = 'foundation-chain' | 'tableau-order' | 'single' | 'stock';

export interface StrategyStep {
  source: PileLocation;
  cardIndex: number;
  cardId: string;
  destination: PileLocation;
  description: string;
  toFoundation: boolean;
  flipped: boolean;
}

export interface StrategyHintResult extends HintResult {
  kind: StrategyHintKind;
  steps: StrategyStep[];
  headline: string;
  scoreGain: number;
}

export interface WonGameRecord {
  id: string;
  completedAt: string; // ISO string
  drawCount: DrawCount;
  score: number;
  moves: number;
  elapsedSeconds: number;
  undoCount: number;
  seed: number;
}

export interface GameOutcomeRecord {
  id: string;
  completedAt: string; // ISO string
  drawCount: DrawCount;
  won: boolean;
  score?: number;
  elapsedSeconds?: number;
}

export interface WinRatePoint {
  index: number; // 1..N chronological within window
  id: string;
  completedAt: string;
  drawCount: DrawCount;
  won: boolean;
  winsSoFar: number;
  gamesSoFar: number;
  winRatePercent: number;
  score?: number;
  elapsedSeconds?: number;
}

export type StatsFilter = 'all' | DrawCount;

export interface ModeStats {
  gamesPlayed: number;
  gamesWon: number;
}

export interface GameStats {
  gamesPlayed: number;
  gamesWon: number;
  bestScore: number;
  bestTimeSeconds: number | null;
  currentStreak: number;
  bestStreak: number;
  byDraw: {
    1: ModeStats;
    3: ModeStats;
  };
  wonHistory: WonGameRecord[];
  recentOutcomes: GameOutcomeRecord[];
}

export type DailyRankingSort = 'time' | 'moves';

export interface DailyAttemptRecord {
  id: string;
  dateKey: string; // YYYY-MM-DD (UTC)
  seed: number;
  completedAt: string; // ISO string
  elapsedSeconds: number;
  moves: number;
  score: number;
  undoCount: number;
}

export interface DailyChallengeDaySummary {
  dateKey: string;
  seed: number;
  attempts: number;
  bestTimeSeconds: number;
  bestMoves: number;
  bestScore: number;
  hasNoUndoWin: boolean;
}

export interface DailyChallengeStore {
  attempts: DailyAttemptRecord[];
}

export type ScreenMode = 'title' | 'playing' | 'paused' | 'gameover';

export type FeltPresetId = 'classic-green' | 'navy' | 'burgundy' | 'walnut' | 'slate' | 'custom';
export type BackPresetId = 'classic-blue' | 'classic-red' | 'emerald-gold' | 'royal-gold' | 'graphite' | 'custom';
export type FacePresetId = 'classic-white' | 'vintage-cream' | 'four-color' | 'night-dark';
export type SoundProfileId = 'classic' | 'soft' | 'crisp' | 'retro';
export type HapticIntensity = 'light' | 'medium' | 'strong';

export interface ThemeConfig {
  feltPreset: FeltPresetId;
  customFeltColor: string;
  backPreset: BackPresetId;
  customBackColor: string;
  facePreset: FacePresetId;
  leftHanded: boolean;
  soundEnabled: boolean;
  soundProfile: SoundProfileId;
  soundVolume: number; // 0..1
  hapticsEnabled: boolean;
  hapticIntensity: HapticIntensity;
  showMoveHints: boolean;
  strategyHintsEnabled: boolean;
  autoCompleteEnabled: boolean;
  largeIndex: boolean;
}
