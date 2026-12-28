import test from 'node:test';
import assert from 'node:assert/strict';
import type { Card, Rank, SolitaireState, Suit } from './types';
import { findStrategyHint } from './strategy';

function c(suit: Suit, rank: Rank, faceUp = true): Card {
  return { id: `${suit}-${rank}`, suit, rank, faceUp };
}

function emptyState(overrides: Partial<SolitaireState> = {}): SolitaireState {
  return {
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    tableau: [[], [], [], [], [], [], []],
    drawCount: 1,
    score: 0,
    moves: 0,
    elapsedSeconds: 0,
    undoCount: 0,
    wasteCycleCount: 0,
    seed: 1,
    initialDeal: { stock: [], tableau: [[], [], [], [], [], [], []] },
    history: [],
    won: false,
    ...overrides,
  };
}

test('findStrategyHint returns null when game is already won', () => {
  const state = emptyState({ won: true });
  assert.equal(findStrategyHint(state), null);
});

test('findStrategyHint detects a multi-card ascending foundation chain across tableau and waste', () => {
  const state = emptyState({
    foundations: [[], [], [], []],
    tableau: [
      [c('hearts', 1)],
      [c('hearts', 2)],
      [],
      [],
      [],
      [],
      [],
    ],
    waste: [c('hearts', 3)],
  });

  const hint = findStrategyHint(state);
  assert.ok(hint, 'Expected a strategy hint');
  assert.equal(hint.kind, 'foundation-chain');
  assert.ok(hint.steps.length >= 3, `Expected >= 3 steps, got ${hint.steps.length}`);
  assert.equal(hint.steps[0].destination.zone, 'foundation');
  assert.equal(hint.steps[1].destination.zone, 'foundation');
  assert.equal(hint.steps[2].destination.zone, 'foundation');
  assert.equal(hint.steps[0].cardId, 'hearts-1');
  assert.equal(hint.steps[1].cardId, 'hearts-2');
  assert.equal(hint.steps[2].cardId, 'hearts-3');
});

test('findStrategyHint plans moving a blocking tableau card to unlock a foundation move', () => {
  const state = emptyState({
    foundations: [[c('spades', 1)], [], [], []], // Foundation 0 ready for 2♠
    tableau: [
      // Col 0 has 2♠ blocked by A♥? No, 2♠ (black) blocked by A♦ (red) -> or 5♠ blocked by 4♥!
      [c('spades', 5), c('hearts', 4)],
      [c('clubs', 5)], // Can hold 4♥!
      [],
      [],
      [],
      [],
      [],
    ],
  });
  state.foundations[0] = [c('spades', 1), c('spades', 2), c('spades', 3), c('spades', 4)];

  const hint = findStrategyHint(state);
  assert.ok(hint, 'Expected a strategy hint');
  assert.equal(hint.kind, 'foundation-chain');
  assert.ok(hint.steps.length >= 2, `Expected unblock + foundation chain, got ${hint.steps.length}`);
  // Step 1 moves blocker 4♥ onto 5♣; Step 2 moves 5♠ to foundation
  assert.equal(hint.steps[0].cardId, 'hearts-4');
  assert.deepEqual(hint.steps[0].destination, { zone: 'tableau', index: 1 });
  assert.equal(hint.steps[1].cardId, 'spades-5');
  assert.equal(hint.steps[1].destination.zone, 'foundation');
});

test('findStrategyHint plans optimal tableau ordering to free a column for a King covering hidden cards', () => {
  const state = emptyState({
    tableau: [
      // Single face-up red 8 with no hidden cards -> moving it onto black 9 frees col 0!
      [c('hearts', 8)],
      [c('spades', 9)],
      // Hidden card covered by King of Diamonds!
      [c('clubs', 3, false), c('diamonds', 13)],
      [],
      [],
      [],
      [],
    ],
  });
  // Fill col 3..6 with neutral blockers so col 0 isn't already empty
  state.tableau[3] = [c('clubs', 12, false), c('hearts', 11)];
  state.tableau[4] = [c('spades', 12, false), c('diamonds', 11)];
  state.tableau[5] = [c('hearts', 12, false), c('spades', 11)];
  state.tableau[6] = [c('diamonds', 12, false), c('clubs', 11)];

  const hint = findStrategyHint(state);
  assert.ok(hint, 'Expected optimal ordering strategy hint');
  assert.equal(hint.kind, 'tableau-order');
  assert.ok(hint.steps.length >= 2, `Expected >= 2 steps, got ${hint.steps.length}`);
  assert.equal(hint.steps[0].cardId, 'hearts-8');
  assert.deepEqual(hint.steps[0].destination, { zone: 'tableau', index: 1 });
  assert.equal(hint.steps[1].cardId, 'diamonds-13');
  assert.deepEqual(hint.steps[1].destination, { zone: 'tableau', index: 0 });
});

test('findStrategyHint avoids pointless King shuffle between empty columns and falls back to stock', () => {
  const state = emptyState({
    stock: [c('clubs', 7, false)],
    tableau: [
      [c('spades', 13)], // already at base of empty-backed column
      [],
      [],
      [],
      [],
      [],
      [],
    ],
  });

  const hint = findStrategyHint(state);
  assert.ok(hint);
  assert.equal(hint.kind, 'stock');
  assert.equal(hint.source.zone, 'stock');
});

test('findStrategyHint never peeks at or suggests moves using initially face-down cards', () => {
  const state = emptyState({
    waste: [c('hearts', 2)],
    tableau: [
      [c('clubs', 6, false), c('hearts', 1)],
      [c('diamonds', 7, false), c('hearts', 3)],
      [],
      [],
      [],
      [],
      [],
    ],
  });

  const hint = findStrategyHint(state);
  assert.ok(hint);
  assert.equal(hint.kind, 'foundation-chain');
  assert.deepEqual(
    hint.steps.map((s) => s.cardId),
    ['hearts-1', 'hearts-2', 'hearts-3']
  );
  assert.ok(
    !hint.steps.some((s) => s.cardId === 'clubs-6' || s.cardId === 'diamonds-7'),
    'Strategy hint must not reveal moves involving cards that started face-down'
  );
});
