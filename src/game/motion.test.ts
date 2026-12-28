import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCardFlights, type RectSnapshot } from './motion';

test('computeCardFlights returns delta vectors for cards that moved meaningfully', () => {
  const before = new Map<string, RectSnapshot>([
    ['hearts-1', { left: 100, top: 300, width: 60, height: 84, faceUp: true }],
    ['spades-2', { left: 170, top: 300, width: 60, height: 84, faceUp: true }],
    ['clubs-3', { left: 240, top: 300, width: 60, height: 84, faceUp: true }],
  ]);

  const after = new Map<string, RectSnapshot>([
    // Moved to foundation
    ['hearts-1', { left: 310, top: 60, width: 60, height: 84, faceUp: true }],
    // Barely shifted (sub-threshold noise)
    ['spades-2', { left: 171, top: 300.5, width: 60, height: 84, faceUp: true }],
    // Did not move
    ['clubs-3', { left: 240, top: 300, width: 60, height: 84, faceUp: true }],
  ]);

  const flights = computeCardFlights(before, after, false);
  assert.equal(flights.length, 1);
  assert.equal(flights[0].id, 'hearts-1');
  assert.equal(flights[0].dx, -210);
  assert.equal(flights[0].dy, 240);
});

test('computeCardFlights returns empty list when reducedMotion is enabled', () => {
  const before = new Map<string, RectSnapshot>([
    ['hearts-1', { left: 10, top: 20, width: 60, height: 84, faceUp: true }],
  ]);
  const after = new Map<string, RectSnapshot>([
    ['hearts-1', { left: 210, top: 220, width: 60, height: 84, faceUp: true }],
  ]);

  assert.deepEqual(computeCardFlights(before, after, true), []);
});

test('computeCardFlights caps simultaneous flying cards for mobile smoothness', () => {
  const before = new Map<string, RectSnapshot>();
  const after = new Map<string, RectSnapshot>();
  for (let i = 0; i < 30; i++) {
    before.set(`c-${i}`, { left: i * 10, top: 10, width: 50, height: 70, faceUp: true });
    after.set(`c-${i}`, { left: i * 10 + 120, top: 210, width: 50, height: 70, faceUp: true });
  }

  const flights = computeCardFlights(before, after, false, 10);
  assert.equal(flights.length, 10);
});
