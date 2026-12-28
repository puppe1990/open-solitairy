import test from 'node:test';
import assert from 'node:assert/strict';
import { createCascadeCard, stepCascadeCard } from './waterfall';

test('createCascadeCard spawns card at foundation origin with non-zero velocity', () => {
  const card = createCascadeCard('hearts', 13, 300, 80, 64, 90, () => 0.2);
  assert.equal(card.suit, 'hearts');
  assert.equal(card.rank, 13);
  assert.equal(card.x, 300);
  assert.equal(card.y, 80);
  assert.notEqual(card.vx, 0);
  assert.equal(card.alive, true);
});

test('stepCascadeCard applies gravity and bounces off bottom floor with restitution', () => {
  const card = createCascadeCard('spades', 12, 200, 495, 60, 84, () => 0.8);
  card.vy = 180;
  const floorHeight = 580;

  const stepped = stepCascadeCard(card, 0.05, 800, floorHeight);
  // Card bottom (y + 84) should never tunnel below floor
  assert.ok(stepped.y + stepped.height <= floorHeight + 0.001);
  // Should bounce upward (negative vy)
  assert.ok(stepped.vy < 0);
});

test('stepCascadeCard clamps large dt and marks card dead once offscreen horizontally', () => {
  const card = createCascadeCard('diamonds', 1, 790, 100, 60, 84, () => 0.9);
  card.vx = 400;

  const stepped = stepCascadeCard(card, 2.0, 800, 600);
  assert.equal(stepped.x < 850, true, 'Large dt must be clamped to <= 0.05s');

  card.x = 920;
  const exited = stepCascadeCard(card, 0.016, 800, 600);
  assert.equal(exited.alive, false);
});
