import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAutoComplete,
  canPlaceOnFoundation,
  canPlaceOnTableau,
  createDeck,
  dealGame,
  drawFromStock,
  findAutoDestination,
  findHint,
  formatTime,
  isGameWon,
  isValidTableauRun,
  moveCards,
  restartSameDeal,
  stepAutoComplete,
  undoMove,
} from './rules';
import type { Card, SolitaireState } from './types';

function makeCard(suit: Card['suit'], rank: Card['rank'], faceUp = true): Card {
  return { id: `${suit}-${rank}`, suit, rank, faceUp };
}

function emptyState(overrides: Partial<SolitaireState> = {}): SolitaireState {
  const stock: Card[] = [];
  const tableau: Card[][] = [[], [], [], [], [], [], []];
  return {
    stock,
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    drawCount: 1,
    score: 0,
    moves: 0,
    elapsedSeconds: 0,
    undoCount: 0,
    wasteCycleCount: 0,
    seed: 123,
    initialDeal: { stock: [], tableau: [[], [], [], [], [], [], []] },
    history: [],
    won: false,
    ...overrides,
  };
}

test('createDeck produces 52 unique cards', () => {
  const deck = createDeck();
  assert.equal(deck.length, 52);
  const ids = new Set(deck.map((c) => c.id));
  assert.equal(ids.size, 52);
});

test('dealGame distributes 28 tableau cards and 24 stock cards deterministically', () => {
  const s1 = dealGame(1, 42);
  const s2 = dealGame(1, 42);

  assert.equal(s1.stock.length, 24);
  assert.equal(s1.waste.length, 0);
  assert.deepEqual(
    s1.tableau.map((c) => c.length),
    [1, 2, 3, 4, 5, 6, 7]
  );

  for (let i = 0; i < 7; i++) {
    const col = s1.tableau[i];
    for (let j = 0; j < col.length; j++) {
      assert.equal(col[j].faceUp, j === col.length - 1);
    }
    assert.deepEqual(col, s2.tableau[i]);
  }
  assert.deepEqual(s1.stock, s2.stock);
});

test('canPlaceOnFoundation enforces Ace start, matching suit, ascending rank', () => {
  assert.equal(canPlaceOnFoundation(makeCard('hearts', 1), []), true);
  assert.equal(canPlaceOnFoundation(makeCard('hearts', 2), []), false);
  assert.equal(canPlaceOnFoundation(makeCard('hearts', 2), [makeCard('hearts', 1)]), true);
  assert.equal(canPlaceOnFoundation(makeCard('diamonds', 2), [makeCard('hearts', 1)]), false);
  assert.equal(canPlaceOnFoundation(makeCard('hearts', 3), [makeCard('hearts', 1)]), false);
});

test('canPlaceOnTableau enforces King on empty, alternating color descending', () => {
  assert.equal(canPlaceOnTableau(makeCard('spades', 13), []), true);
  assert.equal(canPlaceOnTableau(makeCard('spades', 12), []), false);
  assert.equal(canPlaceOnTableau(makeCard('hearts', 7), [makeCard('spades', 8)]), true);
  assert.equal(canPlaceOnTableau(makeCard('clubs', 7), [makeCard('spades', 8)]), false);
  assert.equal(canPlaceOnTableau(makeCard('hearts', 6), [makeCard('spades', 8)]), false);
  assert.equal(canPlaceOnTableau(makeCard('hearts', 7), [makeCard('spades', 8, false)]), false);
});

test('isValidTableauRun verifies alternating face-up descending sequence', () => {
  assert.equal(isValidTableauRun([makeCard('spades', 8), makeCard('hearts', 7), makeCard('clubs', 6)]), true);
  assert.equal(isValidTableauRun([makeCard('spades', 8), makeCard('clubs', 7)]), false);
  assert.equal(isValidTableauRun([makeCard('spades', 8, false), makeCard('hearts', 7)]), false);
  assert.equal(isValidTableauRun([]), false);
});

test('drawFromStock works for draw 1 and draw 3 plus recycling', () => {
  let state = emptyState({
    drawCount: 3,
    stock: [
      makeCard('clubs', 5, false),
      makeCard('clubs', 4, false),
      makeCard('clubs', 3, false),
      makeCard('clubs', 2, false),
    ],
  });

  const draw1 = drawFromStock(state);
  assert.equal(draw1.action, 'draw');
  assert.equal(draw1.state.stock.length, 1);
  assert.equal(draw1.state.waste.length, 3);
  assert.equal(draw1.state.waste[0].rank, 2);
  assert.equal(draw1.state.waste[2].rank, 4);
  assert.equal(draw1.state.waste.every((c) => c.faceUp), true);

  const draw2 = drawFromStock(draw1.state);
  assert.equal(draw2.state.stock.length, 0);
  assert.equal(draw2.state.waste.length, 4);

  const recycle = drawFromStock(draw2.state);
  assert.equal(recycle.action, 'recycle');
  assert.equal(recycle.state.stock.length, 4);
  assert.equal(recycle.state.waste.length, 0);
  assert.equal(recycle.state.stock.every((c) => !c.faceUp), true);
  // Top card after recycle must be the first card originally drawn (rank 2)
  assert.equal(recycle.state.stock[recycle.state.stock.length - 1].rank, 2);
});

test('moveCards flips exposed tableau card, updates score, and undoMove restores everything', () => {
  const initial = emptyState({
    tableau: [
      [makeCard('spades', 9, false), makeCard('hearts', 7, true)],
      [makeCard('clubs', 8, true)],
      [],
      [],
      [],
      [],
      [],
    ],
  });

  const moved = moveCards(initial, { zone: 'tableau', index: 0 }, 1, { zone: 'tableau', index: 1 });
  assert.equal(moved.moved, true);
  assert.equal(moved.flipped, true);
  assert.equal(moved.state.tableau[0][0].faceUp, true);
  assert.equal(moved.state.tableau[1].length, 2);
  assert.equal(moved.state.score, 5);
  assert.equal(moved.state.moves, 1);
  assert.equal(moved.state.history.length, 1);

  const undone = undoMove(moved.state);
  assert.equal(undone.tableau[0].length, 2);
  assert.equal(undone.tableau[0][0].faceUp, false);
  assert.equal(undone.tableau[1].length, 1);
  assert.equal(undone.score, 0);
  assert.equal(undone.moves, 0);
  assert.equal(undone.undoCount, 1);
  assert.equal(undone.history.length, 0);
});

test('moving an Ace stack to win triggers won flag and can be undone', () => {
  const almostWonFoundations: Card[][] = [
    Array.from({ length: 13 }, (_, i) => makeCard('spades', (i + 1) as Card['rank'])),
    Array.from({ length: 13 }, (_, i) => makeCard('hearts', (i + 1) as Card['rank'])),
    Array.from({ length: 13 }, (_, i) => makeCard('diamonds', (i + 1) as Card['rank'])),
    Array.from({ length: 12 }, (_, i) => makeCard('clubs', (i + 1) as Card['rank'])),
  ];

  const state = emptyState({
    foundations: almostWonFoundations,
    tableau: [[makeCard('clubs', 13, true)], [], [], [], [], [], []],
  });

  assert.equal(isGameWon(state.foundations), false);
  assert.equal(canAutoComplete(state), true);

  const result = stepAutoComplete(state);
  assert.equal(result.moved, true);
  assert.equal(result.state.won, true);
  assert.equal(isGameWon(result.state.foundations), true);

  const undone = undoMove(result.state);
  assert.equal(undone.won, false);
  assert.equal(undone.tableau[0].length, 1);
});

test('findAutoDestination prioritizes foundation over tableau', () => {
  const state = emptyState({
    foundations: [[makeCard('hearts', 1)], [], [], []],
    tableau: [[makeCard('hearts', 2)], [makeCard('spades', 3)], [], [], [], [], []],
  });

  const dest = findAutoDestination(state, { zone: 'tableau', index: 0 }, 0);
  assert.deepEqual(dest, { zone: 'foundation', index: 0 });
});

test('findHint returns best move and falls back to stock', () => {
  const withAce = emptyState({
    waste: [makeCard('spades', 1)],
    tableau: [[], [], [], [], [], [], []],
  });
  const hint1 = findHint(withAce);
  assert.ok(hint1);
  assert.equal(hint1.destination.zone, 'foundation');

  const stockOnly = emptyState({
    stock: [makeCard('hearts', 5, false)],
  });
  const hint2 = findHint(stockOnly);
  assert.ok(hint2);
  assert.equal(hint2.source.zone, 'stock');
});

test('restartSameDeal resets moves and restores original cards', () => {
  const initial = dealGame(1, 777);
  const drawn = drawFromStock(initial).state;
  assert.equal(drawn.moves, 1);
  const restarted = restartSameDeal(drawn);
  assert.equal(restarted.moves, 0);
  assert.equal(restarted.score, 0);
  assert.equal(restarted.stock.length, 24);
  assert.deepEqual(restarted.stock, initial.stock);
});

test('formatTime formats mm:ss cleanly', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(9), '0:09');
  assert.equal(formatTime(125), '2:05');
});
