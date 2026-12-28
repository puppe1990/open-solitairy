import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStatsSummary,
  EMPTY_STATS,
  filterWonHistory,
  formatWinDate,
  MAX_WON_HISTORY,
  normalizeStats,
  recordAbandonedGame,
  recordWonGame,
} from './stats';

test('computeStatsSummary returns safe defaults for empty stats', () => {
  const summary = computeStatsSummary(EMPTY_STATS, 'all');
  assert.equal(summary.gamesPlayed, 0);
  assert.equal(summary.gamesWon, 0);
  assert.equal(summary.losses, 0);
  assert.equal(summary.winRatePercent, 0);
  assert.equal(summary.averageScore, null);
  assert.equal(summary.averageTimeSeconds, null);
  assert.equal(summary.bestTimeSeconds, null);
  assert.equal(summary.history.length, 0);
});

test('recordWonGame and recordAbandonedGame update win rate, streaks, and per-mode totals', () => {
  let stats = normalizeStats(EMPTY_STATS);
  stats = recordWonGame(stats, {
    id: 'w1',
    completedAt: '2026-12-28T10:15:00.000Z',
    drawCount: 1,
    score: 520,
    moves: 110,
    elapsedSeconds: 180,
    undoCount: 2,
    seed: 11,
  });
  stats = recordWonGame(stats, {
    id: 'w2',
    completedAt: '2026-12-28T11:30:00.000Z',
    drawCount: 3,
    score: 680,
    moves: 140,
    elapsedSeconds: 240,
    undoCount: 5,
    seed: 22,
  });
  stats = recordAbandonedGame(stats, 1);

  const all = computeStatsSummary(stats, 'all');
  assert.equal(all.gamesPlayed, 3);
  assert.equal(all.gamesWon, 2);
  assert.equal(all.losses, 1);
  assert.equal(all.winRatePercent, 67);
  assert.equal(all.bestScore, 680);
  assert.equal(all.averageScore, 600);
  assert.equal(all.bestTimeSeconds, 180);
  assert.equal(all.averageTimeSeconds, 210);
  assert.equal(all.currentStreak, 0);
  assert.equal(all.bestStreak, 2);
  assert.equal(all.totalMovesInWins, 250);
  assert.equal(all.totalUndosInWins, 7);
  assert.equal(all.history[0].id, 'w2');

  const draw1 = computeStatsSummary(stats, 1);
  assert.equal(draw1.gamesPlayed, 2);
  assert.equal(draw1.gamesWon, 1);
  assert.equal(draw1.winRatePercent, 50);
  assert.equal(draw1.bestScore, 520);
  assert.equal(draw1.history.length, 1);

  const draw3 = computeStatsSummary(stats, 3);
  assert.equal(draw3.gamesPlayed, 1);
  assert.equal(draw3.gamesWon, 1);
  assert.equal(draw3.winRatePercent, 100);
  assert.equal(draw3.bestTimeSeconds, 240);
});

test('filterWonHistory isolates wins by draw count', () => {
  let stats = normalizeStats(EMPTY_STATS);
  stats = recordWonGame(stats, { drawCount: 1, score: 100, moves: 60, elapsedSeconds: 90, undoCount: 0, seed: 1 });
  stats = recordWonGame(stats, { drawCount: 3, score: 200, moves: 80, elapsedSeconds: 120, undoCount: 1, seed: 2 });
  assert.equal(filterWonHistory(stats.wonHistory, 'all').length, 2);
  assert.equal(filterWonHistory(stats.wonHistory, 1).length, 1);
  assert.equal(filterWonHistory(stats.wonHistory, 3).length, 1);
});

test('recordWonGame caps wonHistory at MAX_WON_HISTORY', () => {
  let stats = normalizeStats(EMPTY_STATS);
  for (let i = 0; i < MAX_WON_HISTORY + 10; i++) {
    stats = recordWonGame(stats, {
      id: `w-${i}`,
      drawCount: 1,
      score: 100 + i,
      moves: 50,
      elapsedSeconds: 100,
      undoCount: 0,
      seed: i,
    });
  }
  assert.equal(stats.gamesWon, MAX_WON_HISTORY + 10);
  assert.equal(stats.wonHistory.length, MAX_WON_HISTORY);
  assert.equal(stats.wonHistory[0].id, `w-${MAX_WON_HISTORY + 9}`);
});

test('normalizeStats backfills legacy stats without byDraw or wonHistory', () => {
  const legacy = {
    gamesPlayed: 5,
    gamesWon: 2,
    bestScore: 410,
    bestTimeSeconds: 150,
    currentStreak: 1,
    bestStreak: 2,
  } as Parameters<typeof normalizeStats>[0];

  const normalized = normalizeStats(legacy);
  assert.equal(normalized.byDraw[1].gamesPlayed, 5);
  assert.equal(normalized.byDraw[1].gamesWon, 2);
  assert.equal(normalized.wonHistory.length, 0);
  assert.equal(computeStatsSummary(normalized, 'all').winRatePercent, 40);
});

test('formatWinDate formats ISO strings cleanly and handles invalid dates', () => {
  const formatted = formatWinDate(new Date(2026, 11, 28, 9, 5).toISOString());
  assert.equal(formatted, '28/12 · 09:05');
  assert.equal(formatWinDate('invalid'), '—');
});

test('computeStatsSummary calculates bestNoUndoTimeSeconds ignoring games that used undo', () => {
  let stats = normalizeStats(EMPTY_STATS);
  stats = recordWonGame(stats, {
    id: 'with-undo',
    drawCount: 1,
    score: 700,
    moves: 100,
    elapsedSeconds: 90,
    undoCount: 3,
    seed: 10,
  });

  // Only win used undo -> must be null
  assert.equal(computeStatsSummary(stats, 'all').bestNoUndoTimeSeconds, null);

  stats = recordWonGame(stats, {
    id: 'clean-slow',
    drawCount: 1,
    score: 600,
    moves: 110,
    elapsedSeconds: 220,
    undoCount: 0,
    seed: 20,
  });
  stats = recordWonGame(stats, {
    id: 'clean-fast-d3',
    drawCount: 3,
    score: 650,
    moves: 120,
    elapsedSeconds: 155,
    undoCount: 0,
    seed: 30,
  });

  assert.equal(computeStatsSummary(stats, 'all').bestNoUndoTimeSeconds, 155);
  assert.equal(computeStatsSummary(stats, 1).bestNoUndoTimeSeconds, 220);
  assert.equal(computeStatsSummary(stats, 3).bestNoUndoTimeSeconds, 155);
});
