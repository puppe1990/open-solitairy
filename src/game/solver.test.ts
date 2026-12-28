import test from 'node:test';
import assert from 'node:assert/strict';
import { dealGame } from './rules';
import { dealWinnableGame, solveKlondike } from './solver';
import type { Card, SolitaireState } from './types';

function makeCard(suit: Card['suit'], rank: Card['rank'], faceUp = true): Card {
  return { id: `${suit}-${rank}`, suit, rank, faceUp };
}

test('solveKlondike identifies an almost-won deal as solvable', () => {
  const foundations: Card[][] = [
    Array.from({ length: 13 }, (_, i) => makeCard('spades', (i + 1) as Card['rank'])),
    Array.from({ length: 13 }, (_, i) => makeCard('hearts', (i + 1) as Card['rank'])),
    Array.from({ length: 13 }, (_, i) => makeCard('diamonds', (i + 1) as Card['rank'])),
    Array.from({ length: 11 }, (_, i) => makeCard('clubs', (i + 1) as Card['rank'])),
  ];

  const state: SolitaireState = {
    stock: [],
    waste: [makeCard('clubs', 12, true)],
    foundations,
    tableau: [[makeCard('clubs', 13, true)], [], [], [], [], [], []],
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
  };

  const result = solveKlondike(state, 500, 30);
  assert.equal(result.solvable, true);
});

test('solveKlondike reports a deadlocked state as unsolvable', () => {
  // All Aces buried under high same-color cards, empty stock & waste
  const state: SolitaireState = {
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    tableau: [
      [makeCard('spades', 1, false), makeCard('spades', 5, true)],
      [makeCard('hearts', 1, false), makeCard('hearts', 5, true)],
      [makeCard('diamonds', 1, false), makeCard('diamonds', 5, true)],
      [makeCard('clubs', 1, false), makeCard('clubs', 5, true)],
      [],
      [],
      [],
    ],
    drawCount: 1,
    score: 0,
    moves: 0,
    elapsedSeconds: 0,
    undoCount: 0,
    wasteCycleCount: 0,
    seed: 2,
    initialDeal: { stock: [], tableau: [[], [], [], [], [], [], []] },
    history: [],
    won: false,
  };

  const result = solveKlondike(state, 400, 30);
  assert.equal(result.solvable, false);
});

test('dealWinnableGame returns a verified solvable draw-1 game and respects excludeSeed', () => {
  const s1 = dealWinnableGame(1);
  assert.equal(s1.stock.length, 24);
  assert.equal(s1.tableau.reduce((acc, col) => acc + col.length, 0), 28);
  const check = solveKlondike(s1, 6000, 180);
  assert.equal(check.solvable, true, `Expected seed ${s1.seed} to be solvable`);

  const s2 = dealWinnableGame(1, s1.seed);
  assert.notEqual(s2.seed, s1.seed);
});

test('dealWinnableGame returns a verified solvable draw-3 game', () => {
  const s3 = dealWinnableGame(3);
  assert.equal(s3.drawCount, 3);
  assert.equal(s3.stock.length, 24);
  const check = solveKlondike(s3, 8000, 200);
  assert.equal(check.solvable, true, `Expected draw-3 seed ${s3.seed} to be solvable`);
});

test('dealGame with recorded seed reproduces identical cards for history replay', () => {
  const original = dealWinnableGame(1);
  const replayed = dealGame(1, original.seed);
  assert.deepEqual(replayed.stock, original.stock);
  assert.deepEqual(replayed.tableau, original.tableau);
});
