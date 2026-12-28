import type { Rank, Suit } from './types';

export interface CascadeCard {
  suit: Suit;
  rank: Rank;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  alive: boolean;
}

const GRAVITY = 1550;
const BOUNCE_RESTITUTION = 0.84;
const MAX_DT = 0.05;
const EXIT_MARGIN = 40;

export function createCascadeCard(
  suit: Suit,
  rank: Rank,
  x: number,
  y: number,
  width: number,
  height: number,
  rand: () => number = Math.random
): CascadeCard {
  const dir = rand() < 0.5 ? -1 : 1;
  const speedX = 140 + rand() * 210;
  const initialVy = -140 - rand() * 260;

  return {
    suit,
    rank,
    x,
    y,
    vx: dir * speedX,
    vy: initialVy,
    width,
    height,
    alive: true,
  };
}

export function stepCascadeCard(
  card: CascadeCard,
  rawDt: number,
  viewportWidth: number,
  viewportHeight: number
): CascadeCard {
  const dt = Math.min(Math.max(rawDt, 0), MAX_DT);

  let vx = card.vx;
  let vy = card.vy + GRAVITY * dt;
  let x = card.x + vx * dt;
  let y = card.y + vy * dt;

  const floorY = Math.max(0, viewportHeight - card.height);
  if (y >= floorY) {
    y = floorY;
    vy = -Math.abs(vy) * BOUNCE_RESTITUTION;
    if (Math.abs(vy) < 90) {
      vy = -220;
    }
  }

  const alive = x + card.width >= -EXIT_MARGIN && x <= viewportWidth + EXIT_MARGIN;

  return {
    ...card,
    x,
    y,
    vx,
    vy,
    alive,
  };
}
