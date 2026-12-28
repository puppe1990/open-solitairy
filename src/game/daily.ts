import { dealGame } from './rules';
import { solveKlondike, VERIFIED_DRAW1_SEEDS } from './solver';
import type {
  DailyAttemptRecord,
  DailyChallengeDaySummary,
  DailyChallengeStore,
  DailyRankingSort,
  DrawCount,
} from './types';

export const DAILY_DRAW_COUNT: DrawCount = 1;
export const MAX_DAILY_ATTEMPTS = 200;

export interface DailyChallengeInfo {
  dateKey: string; // YYYY-MM-DD (UTC)
  seed: number;
  drawCount: DrawCount;
  displayDate: string; // "28 de dezembro de 2026"
  shortDate: string; // "28 dez"
  slashDate: string; // "28/12/2026"
  badgeDate: string; // "28/12"
  code: string; // "#XXXXXX"
}

const MONTHS_FULL_PT = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const MONTHS_SHORT_PT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

const seedCache = new Map<string, number>();

export function getDailyDateKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateKey(dateKey: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function formatDailyDatePt(dateKey: string): string {
  const parts = parseDateKey(dateKey);
  if (!parts) return dateKey;
  return `${parts.day} de ${MONTHS_FULL_PT[parts.month - 1]} de ${parts.year}`;
}

export function formatDailyShortPt(dateKey: string): string {
  const parts = parseDateKey(dateKey);
  if (!parts) return dateKey;
  return `${parts.day} ${MONTHS_SHORT_PT[parts.month - 1]}`;
}

export function formatDailySlashPt(dateKey: string): string {
  const parts = parseDateKey(dateKey);
  if (!parts) return dateKey;
  const dd = String(parts.day).padStart(2, '0');
  const mm = String(parts.month).padStart(2, '0');
  return `${dd}/${mm}/${parts.year}`;
}

export function formatDailyBadgePt(dateKey: string): string {
  const parts = parseDateKey(dateKey);
  if (!parts) return dateKey;
  return `${String(parts.day).padStart(2, '0')}/${String(parts.month).padStart(2, '0')}`;
}

/**
 * Deterministic 32-bit FNV-1a positive integer hash so every device computes
 * the exact same candidate sequence from a calendar date key.
 */
export function hashDateKey(dateKey: string): number {
  let hash = 0x811c9dc5;
  const input = `paciencia-daily-v1:${dateKey}`;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % 900_000_000 + 10_000;
}

/**
 * Returns the fixed, verified-solvable daily seed shared by all players for `dateKey`.
 * Cached in-memory per date key so repeat lookups are instant.
 */
export function getDailyChallengeSeed(dateKey: string): number {
  const cached = seedCache.get(dateKey);
  if (cached !== undefined) return cached;

  const base = hashDateKey(dateKey);
  for (let i = 0; i < 16; i++) {
    const candidateSeed = ((base + i * 7919) % 900_000_000) + 10_000;
    const candidate = dealGame(DAILY_DRAW_COUNT, candidateSeed);
    const check = solveKlondike(candidate, 2600, 160);
    if (check.solvable) {
      seedCache.set(dateKey, candidateSeed);
      return candidateSeed;
    }
  }

  const fallbackPool = VERIFIED_DRAW1_SEEDS;
  const fallback = fallbackPool[base % fallbackPool.length] ?? 1008;
  seedCache.set(dateKey, fallback);
  return fallback;
}

export function getDailyChallengeInfo(dateOrKey: Date | string = new Date()): DailyChallengeInfo {
  const dateKey = typeof dateOrKey === 'string' ? dateOrKey : getDailyDateKey(dateOrKey);
  const seed = getDailyChallengeSeed(dateKey);
  return {
    dateKey,
    seed,
    drawCount: DAILY_DRAW_COUNT,
    displayDate: formatDailyDatePt(dateKey),
    shortDate: formatDailyShortPt(dateKey),
    slashDate: formatDailySlashPt(dateKey),
    badgeDate: formatDailyBadgePt(dateKey),
    code: `#${String(seed % 1_000_000).padStart(6, '0')}`,
  };
}

export function getMsUntilNextDaily(now: Date = new Date()): number {
  const nextUtcMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(0, nextUtcMidnight - now.getTime());
}

export function formatCountdownPt(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
}

export function normalizeDailyStore(raw: Partial<DailyChallengeStore> | null | undefined): DailyChallengeStore {
  if (!raw || !Array.isArray(raw.attempts)) {
    return { attempts: [] };
  }
  const attempts: DailyAttemptRecord[] = [];
  for (const item of raw.attempts) {
    if (!item || typeof item.dateKey !== 'string' || !parseDateKey(item.dateKey)) continue;
    if (typeof item.seed !== 'number' || !Number.isFinite(item.seed)) continue;
    attempts.push({
      id: typeof item.id === 'string' && item.id.length > 0 ? item.id : `${item.dateKey}-${attempts.length}`,
      dateKey: item.dateKey,
      seed: Math.floor(item.seed),
      completedAt:
        typeof item.completedAt === 'string' ? item.completedAt : `${item.dateKey}T12:00:00.000Z`,
      elapsedSeconds:
        typeof item.elapsedSeconds === 'number' && Number.isFinite(item.elapsedSeconds)
          ? Math.max(0, Math.floor(item.elapsedSeconds))
          : 0,
      moves:
        typeof item.moves === 'number' && Number.isFinite(item.moves)
          ? Math.max(0, Math.floor(item.moves))
          : 0,
      score:
        typeof item.score === 'number' && Number.isFinite(item.score)
          ? Math.max(0, Math.floor(item.score))
          : 0,
      undoCount:
        typeof item.undoCount === 'number' && Number.isFinite(item.undoCount)
          ? Math.max(0, Math.floor(item.undoCount))
          : 0,
    });
  }
  return { attempts: attempts.slice(0, MAX_DAILY_ATTEMPTS) };
}

export function recordDailyAttempt(
  store: DailyChallengeStore,
  entry: {
    dateKey: string;
    seed: number;
    elapsedSeconds: number;
    moves: number;
    score: number;
    undoCount: number;
  },
  now: Date = new Date()
): {
  store: DailyChallengeStore;
  record: DailyAttemptRecord;
  isNewBestTime: boolean;
  isNewBestMoves: boolean;
} {
  const existing = store.attempts.filter((a) => a.dateKey === entry.dateKey);
  const safeSeconds = Math.max(0, Math.floor(entry.elapsedSeconds));
  const safeMoves = Math.max(0, Math.floor(entry.moves));

  const prevBestTime = existing.reduce<number | null>(
    (best, a) => (best === null || a.elapsedSeconds < best ? a.elapsedSeconds : best),
    null
  );
  const prevBestMoves = existing.reduce<number | null>(
    (best, a) => (best === null || a.moves < best ? a.moves : best),
    null
  );

  const record: DailyAttemptRecord = {
    id: `${entry.dateKey}-${now.getTime()}-${Math.floor(Math.random() * 10000)}`,
    dateKey: entry.dateKey,
    seed: entry.seed,
    completedAt: now.toISOString(),
    elapsedSeconds: safeSeconds,
    moves: safeMoves,
    score: Math.max(0, Math.floor(entry.score)),
    undoCount: Math.max(0, Math.floor(entry.undoCount)),
  };

  return {
    store: {
      attempts: [record, ...store.attempts].slice(0, MAX_DAILY_ATTEMPTS),
    },
    record,
    isNewBestTime: prevBestTime === null || safeSeconds < prevBestTime,
    isNewBestMoves: prevBestMoves === null || safeMoves < prevBestMoves,
  };
}

export function getDayAttempts(
  store: DailyChallengeStore,
  dateKey: string,
  sortBy: DailyRankingSort = 'time'
): DailyAttemptRecord[] {
  const filtered = store.attempts.filter((a) => a.dateKey === dateKey);
  return [...filtered].sort((a, b) => {
    if (sortBy === 'time') {
      if (a.elapsedSeconds !== b.elapsedSeconds) return a.elapsedSeconds - b.elapsedSeconds;
      if (a.moves !== b.moves) return a.moves - b.moves;
      return b.score - a.score;
    }
    if (a.moves !== b.moves) return a.moves - b.moves;
    if (a.elapsedSeconds !== b.elapsedSeconds) return a.elapsedSeconds - b.elapsedSeconds;
    return b.score - a.score;
  });
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const parts = parseDateKey(dateKey);
  if (!parts) return dateKey;
  const d = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + deltaDays));
  return getDailyDateKey(d);
}

export function getDailyStreak(
  store: DailyChallengeStore,
  todayKey: string = getDailyDateKey()
): { currentStreak: number; bestStreak: number; totalDaysWon: number } {
  const daySet = new Set(store.attempts.map((a) => a.dateKey));
  const sortedDays = [...daySet].sort();

  let bestStreak = 0;
  let running = 0;
  for (let i = 0; i < sortedDays.length; i++) {
    if (i > 0 && shiftDateKey(sortedDays[i - 1], 1) === sortedDays[i]) {
      running++;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
  }

  let currentStreak = 0;
  let cursor = daySet.has(todayKey) ? todayKey : shiftDateKey(todayKey, -1);
  while (daySet.has(cursor)) {
    currentStreak++;
    cursor = shiftDateKey(cursor, -1);
  }

  return {
    currentStreak,
    bestStreak,
    totalDaysWon: daySet.size,
  };
}

export function getDailyHistorySummaries(
  store: DailyChallengeStore,
  limit = 14
): DailyChallengeDaySummary[] {
  const map = new Map<string, DailyChallengeDaySummary>();

  for (const a of store.attempts) {
    const existing = map.get(a.dateKey);
    if (!existing) {
      map.set(a.dateKey, {
        dateKey: a.dateKey,
        seed: a.seed,
        attempts: 1,
        bestTimeSeconds: a.elapsedSeconds,
        bestMoves: a.moves,
        bestScore: a.score,
        hasNoUndoWin: a.undoCount === 0,
      });
    } else {
      existing.attempts++;
      existing.bestTimeSeconds = Math.min(existing.bestTimeSeconds, a.elapsedSeconds);
      existing.bestMoves = Math.min(existing.bestMoves, a.moves);
      existing.bestScore = Math.max(existing.bestScore, a.score);
      if (a.undoCount === 0) existing.hasNoUndoWin = true;
    }
  }

  return [...map.values()]
    .sort((a, b) => (a.dateKey < b.dateKey ? 1 : a.dateKey > b.dateKey ? -1 : 0))
    .slice(0, limit);
}

export function formatTimePadded(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function buildDailyShareText(
  info: DailyChallengeInfo,
  attempt: DailyAttemptRecord
): string {
  const noUndoLabel = attempt.undoCount === 0 ? ' · Sem desfazer' : '';
  return [
    `Paciência Clássica · Desafio Diário (${info.slashDate})`,
    `Semente ${info.code} · Comprar 1`,
    `Tempo: ${formatTimePadded(attempt.elapsedSeconds)} · ${attempt.moves} jogadas · ${attempt.score} pts${noUndoLabel}`,
  ].join('\n');
}
