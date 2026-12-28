import type {
  DrawCount,
  GameOutcomeRecord,
  GameStats,
  StatsFilter,
  WinRatePoint,
  WonGameRecord,
} from './types';

export const MAX_WON_HISTORY = 100;
export const MAX_RECENT_OUTCOMES = 100;

export const EMPTY_STATS: GameStats = {
  gamesPlayed: 0,
  gamesWon: 0,
  bestScore: 0,
  bestTimeSeconds: null,
  currentStreak: 0,
  bestStreak: 0,
  byDraw: {
    1: { gamesPlayed: 0, gamesWon: 0 },
    3: { gamesPlayed: 0, gamesWon: 0 },
  },
  wonHistory: [],
  recentOutcomes: [],
};

export interface StatsSummary {
  gamesPlayed: number;
  gamesWon: number;
  losses: number;
  winRatePercent: number;
  bestScore: number;
  averageScore: number | null;
  bestTimeSeconds: number | null;
  bestNoUndoTimeSeconds: number | null;
  averageTimeSeconds: number | null;
  currentStreak: number;
  bestStreak: number;
  totalMovesInWins: number;
  totalUndosInWins: number;
  history: WonGameRecord[];
}

export function normalizeStats(raw?: Partial<GameStats> | null): GameStats {
  if (!raw) {
    return {
      ...EMPTY_STATS,
      byDraw: { 1: { gamesPlayed: 0, gamesWon: 0 }, 3: { gamesPlayed: 0, gamesWon: 0 } },
      wonHistory: [],
      recentOutcomes: [],
    };
  }

  const history = Array.isArray(raw.wonHistory) ? raw.wonHistory : [];
  const rawOutcomes = Array.isArray(raw.recentOutcomes) ? raw.recentOutcomes : null;
  const recentOutcomes: GameOutcomeRecord[] =
    rawOutcomes !== null
      ? rawOutcomes.slice(0, MAX_RECENT_OUTCOMES)
      : history.slice(0, MAX_RECENT_OUTCOMES).map((item) => ({
          id: item.id,
          completedAt: item.completedAt,
          drawCount: item.drawCount,
          won: true,
          score: item.score,
          elapsedSeconds: item.elapsedSeconds,
        }));
  const totalPlayed = Math.max(0, typeof raw.gamesPlayed === 'number' ? raw.gamesPlayed : 0);
  const totalWon = Math.max(0, Math.min(totalPlayed, typeof raw.gamesWon === 'number' ? raw.gamesWon : 0));

  const d1 = raw.byDraw?.[1];
  const d3 = raw.byDraw?.[3];

  const byDraw: GameStats['byDraw'] =
    d1 && d3
      ? {
          1: {
            gamesPlayed: Math.max(0, d1.gamesPlayed || 0),
            gamesWon: Math.max(0, d1.gamesWon || 0),
          },
          3: {
            gamesPlayed: Math.max(0, d3.gamesPlayed || 0),
            gamesWon: Math.max(0, d3.gamesWon || 0),
          },
        }
      : {
          // Backfill legacy stats safely into Draw 1
          1: { gamesPlayed: totalPlayed, gamesWon: totalWon },
          3: { gamesPlayed: 0, gamesWon: 0 },
        };

  return {
    gamesPlayed: Math.max(totalPlayed, byDraw[1].gamesPlayed + byDraw[3].gamesPlayed),
    gamesWon: Math.max(totalWon, byDraw[1].gamesWon + byDraw[3].gamesWon),
    bestScore: Math.max(0, typeof raw.bestScore === 'number' ? raw.bestScore : 0),
    bestTimeSeconds: typeof raw.bestTimeSeconds === 'number' ? Math.max(0, raw.bestTimeSeconds) : null,
    currentStreak: Math.max(0, typeof raw.currentStreak === 'number' ? raw.currentStreak : 0),
    bestStreak: Math.max(0, typeof raw.bestStreak === 'number' ? raw.bestStreak : 0),
    byDraw,
    wonHistory: history.slice(0, MAX_WON_HISTORY),
    recentOutcomes,
  };
}

export function recordAbandonedGame(
  stats: GameStats,
  drawCount: DrawCount,
  meta?: { id?: string; completedAt?: string }
): GameStats {
  const base = normalizeStats(stats);
  const outcome: GameOutcomeRecord = {
    id: meta?.id ?? `loss-${Date.now()}-${base.gamesPlayed + 1}`,
    completedAt: meta?.completedAt ?? new Date().toISOString(),
    drawCount,
    won: false,
  };

  return {
    ...base,
    gamesPlayed: base.gamesPlayed + 1,
    currentStreak: 0,
    byDraw: {
      ...base.byDraw,
      [drawCount]: {
        ...base.byDraw[drawCount],
        gamesPlayed: base.byDraw[drawCount].gamesPlayed + 1,
      },
    },
    recentOutcomes: [outcome, ...base.recentOutcomes].slice(0, MAX_RECENT_OUTCOMES),
  };
}

export function recordWonGame(
  stats: GameStats,
  record: Omit<WonGameRecord, 'id' | 'completedAt'> & { id?: string; completedAt?: string }
): GameStats {
  const base = normalizeStats(stats);
  const entry: WonGameRecord = {
    id: record.id ?? `win-${Date.now()}-${record.seed}`,
    completedAt: record.completedAt ?? new Date().toISOString(),
    drawCount: record.drawCount,
    score: Math.max(0, Math.round(record.score)),
    moves: Math.max(0, Math.round(record.moves)),
    elapsedSeconds: Math.max(0, Math.round(record.elapsedSeconds)),
    undoCount: Math.max(0, Math.round(record.undoCount)),
    seed: record.seed,
  };

  const outcome: GameOutcomeRecord = {
    id: entry.id,
    completedAt: entry.completedAt,
    drawCount: entry.drawCount,
    won: true,
    score: entry.score,
    elapsedSeconds: entry.elapsedSeconds,
  };

  const nextStreak = base.currentStreak + 1;
  const nextHistory = [entry, ...base.wonHistory].slice(0, MAX_WON_HISTORY);
  const nextOutcomes = [outcome, ...base.recentOutcomes].slice(0, MAX_RECENT_OUTCOMES);

  return {
    gamesPlayed: base.gamesPlayed + 1,
    gamesWon: base.gamesWon + 1,
    bestScore: Math.max(base.bestScore, entry.score),
    bestTimeSeconds:
      base.bestTimeSeconds === null
        ? entry.elapsedSeconds
        : Math.min(base.bestTimeSeconds, entry.elapsedSeconds),
    currentStreak: nextStreak,
    bestStreak: Math.max(base.bestStreak, nextStreak),
    byDraw: {
      ...base.byDraw,
      [entry.drawCount]: {
        gamesPlayed: base.byDraw[entry.drawCount].gamesPlayed + 1,
        gamesWon: base.byDraw[entry.drawCount].gamesWon + 1,
      },
    },
    wonHistory: nextHistory,
    recentOutcomes: nextOutcomes,
  };
}

/**
 * Builds a chronological cumulative win-rate evolution series over the most recent `limit`
 * games matching `filter` (where `outcomes` is stored newest-first).
 */
export function computeWinRateSeries(
  outcomes: GameOutcomeRecord[],
  filter: StatsFilter = 'all',
  limit = 30
): WinRatePoint[] {
  if (!Array.isArray(outcomes) || outcomes.length === 0 || limit <= 0) {
    return [];
  }

  const filtered = filter === 'all' ? outcomes : outcomes.filter((o) => o.drawCount === filter);
  const windowNewestFirst = filtered.slice(0, limit);
  const chronological = [...windowNewestFirst].reverse();

  let wins = 0;
  return chronological.map((item, idx) => {
    const gamesSoFar = idx + 1;
    if (item.won) wins += 1;
    return {
      index: gamesSoFar,
      id: item.id,
      completedAt: item.completedAt,
      drawCount: item.drawCount,
      won: item.won,
      winsSoFar: wins,
      gamesSoFar,
      winRatePercent: Math.round((wins / gamesSoFar) * 100),
      score: item.score,
      elapsedSeconds: item.elapsedSeconds,
    };
  });
}

export function filterWonHistory(history: WonGameRecord[], filter: StatsFilter): WonGameRecord[] {
  if (filter === 'all') return history;
  return history.filter((item) => item.drawCount === filter);
}

export function computeStatsSummary(stats: GameStats, filter: StatsFilter = 'all'): StatsSummary {
  const base = normalizeStats(stats);
  const history = filterWonHistory(base.wonHistory, filter);

  const gamesPlayed = filter === 'all' ? base.gamesPlayed : base.byDraw[filter].gamesPlayed;
  const gamesWon = filter === 'all' ? base.gamesWon : base.byDraw[filter].gamesWon;
  const losses = Math.max(0, gamesPlayed - gamesWon);
  const winRatePercent = gamesPlayed > 0 ? Math.round((gamesWon / gamesPlayed) * 100) : 0;

  let bestScore = filter === 'all' ? base.bestScore : 0;
  let bestTimeSeconds: number | null = filter === 'all' ? base.bestTimeSeconds : null;
  let bestNoUndoTimeSeconds: number | null = null;
  let sumScore = 0;
  let sumTime = 0;
  let totalMovesInWins = 0;
  let totalUndosInWins = 0;

  for (const item of history) {
    sumScore += item.score;
    sumTime += item.elapsedSeconds;
    totalMovesInWins += item.moves;
    totalUndosInWins += item.undoCount;
    if (item.score > bestScore) bestScore = item.score;
    if (bestTimeSeconds === null || item.elapsedSeconds < bestTimeSeconds) {
      bestTimeSeconds = item.elapsedSeconds;
    }
    if (
      item.undoCount === 0 &&
      (bestNoUndoTimeSeconds === null || item.elapsedSeconds < bestNoUndoTimeSeconds)
    ) {
      bestNoUndoTimeSeconds = item.elapsedSeconds;
    }
  }

  return {
    gamesPlayed,
    gamesWon,
    losses,
    winRatePercent,
    bestScore,
    averageScore: history.length > 0 ? Math.round(sumScore / history.length) : null,
    bestTimeSeconds,
    bestNoUndoTimeSeconds,
    averageTimeSeconds: history.length > 0 ? Math.round(sumTime / history.length) : null,
    currentStreak: base.currentStreak,
    bestStreak: base.bestStreak,
    totalMovesInWins,
    totalUndosInWins,
    history,
  };
}

export function formatWinDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const hours = date.getHours().toString().padStart(2, '0');
  const mins = date.getMinutes().toString().padStart(2, '0');
  return `${day}/${month} · ${hours}:${mins}`;
}
