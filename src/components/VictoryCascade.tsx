import { useEffect, useRef } from 'react';
import { RANK_LABELS } from '../game/rules';
import { resolveFacePreset } from '../game/themes';
import type { Rank, Suit, ThemeConfig } from '../game/types';
import { createCascadeCard, stepCascadeCard, type CascadeCard } from '../game/waterfall';

interface VictoryCascadeProps {
  active: boolean;
  theme: ThemeConfig;
}

const SUITS: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawSuitSymbol(
  ctx: CanvasRenderingContext2D,
  suit: Suit,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size / 24;
  ctx.scale(s, s);
  ctx.translate(-12, -12);
  ctx.fillStyle = color;

  ctx.beginPath();
  if (suit === 'diamonds') {
    ctx.moveTo(12, 2);
    ctx.lineTo(4.2, 12);
    ctx.lineTo(12, 22);
    ctx.lineTo(19.8, 12);
    ctx.closePath();
  } else if (suit === 'hearts') {
    ctx.moveTo(12, 21.2);
    ctx.bezierCurveTo(6.5, 16.5, 2.2, 12.6, 2.2, 8.4);
    ctx.bezierCurveTo(2.2, 5.2, 4.7, 3, 7.6, 3);
    ctx.bezierCurveTo(9.5, 3, 11.1, 4, 12, 5.5);
    ctx.bezierCurveTo(12.9, 4, 14.5, 3, 16.4, 3);
    ctx.bezierCurveTo(19.3, 3, 21.8, 5.2, 21.8, 8.4);
    ctx.bezierCurveTo(21.8, 12.6, 17.5, 16.5, 12, 21.2);
    ctx.closePath();
  } else if (suit === 'spades') {
    ctx.moveTo(12, 2.2);
    ctx.bezierCurveTo(9.2, 6.2, 3.6, 9.6, 3.6, 14);
    ctx.bezierCurveTo(3.6, 16.6, 5.5, 18.6, 7.9, 18.6);
    ctx.bezierCurveTo(9.4, 18.6, 10.6, 17.9, 11.4, 16.8);
    ctx.lineTo(10.7, 21.4);
    ctx.lineTo(13.3, 21.4);
    ctx.lineTo(12.6, 16.8);
    ctx.bezierCurveTo(13.4, 17.9, 14.6, 18.6, 16.1, 18.6);
    ctx.bezierCurveTo(18.5, 18.6, 20.4, 16.6, 20.4, 14);
    ctx.bezierCurveTo(20.4, 9.6, 14.8, 6.2, 12, 2.2);
    ctx.closePath();
  } else {
    // clubs
    ctx.arc(12, 7.1, 4.3, 0, Math.PI * 2);
    ctx.arc(7.4, 12.8, 4.2, 0, Math.PI * 2);
    ctx.arc(16.6, 12.8, 4.2, 0, Math.PI * 2);
    ctx.moveTo(10.9, 13.5);
    ctx.lineTo(10.2, 21.4);
    ctx.lineTo(13.8, 21.4);
    ctx.lineTo(13.1, 13.5);
    ctx.closePath();
  }

  ctx.fill();
  ctx.restore();
}

function drawCardFace(
  ctx: CanvasRenderingContext2D,
  card: CascadeCard,
  bgColor: string,
  borderColor: string,
  suitColor: string
) {
  const { x, y, width, height, suit, rank } = card;
  drawRoundedRect(ctx, x, y, width, height, Math.max(6, width * 0.1));
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  const label = RANK_LABELS[rank];
  const fontSize = Math.max(12, Math.round(width * 0.27));
  ctx.fillStyle = suitColor;
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + width * 0.1, y + height * 0.08);

  drawSuitSymbol(ctx, suit, x + width * 0.78, y + height * 0.16, width * 0.24, suitColor);
  drawSuitSymbol(ctx, suit, x + width * 0.5, y + height * 0.57, width * 0.44, suitColor);
}

export function VictoryCascade({ active, theme }: VictoryCascadeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(document.documentElement);

    const face = resolveFacePreset(theme);
    const cardW = Math.max(52, Math.min(82, Math.floor(width / 7.8)));
    const cardH = Math.round(cardW * 1.4);

    // Classic Solitaire spawns cards down from King -> Ace across the 4 foundations
    const activeCards: CascadeCard[] = [];
    let spawnRank: Rank = 13;
    let spawnSuitIdx = 0;
    let spawnTimer = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const getOriginX = (idx: number) => {
      const isNarrow = width < 640;
      const spread = isNarrow ? Math.min(width - cardW - 24, 240) : Math.min(width * 0.56, 460);
      const startX = (width - spread) / 2;
      return startX + (spread / 3) * idx;
    };

    const spawnNext = () => {
      const suit = SUITS[spawnSuitIdx];
      const originX = getOriginX(spawnSuitIdx);
      const originY = Math.max(58, Math.min(110, height * 0.12));
      const card = createCascadeCard(suit, spawnRank, originX, originY, cardW, cardH);
      activeCards.push(card);

      spawnSuitIdx = (spawnSuitIdx + 1) % 4;
      if (spawnSuitIdx === 0) {
        spawnRank = (spawnRank > 1 ? spawnRank - 1 : 13) as Rank;
      }
    };

    // Spawn an immediate burst of 2 cards so the cascade feels lively right away
    spawnNext();
    spawnNext();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      spawnTimer += Math.min(Math.max(dt, 0), 0.05);
      if (spawnTimer >= 0.42 && activeCards.length < 18) {
        spawnTimer = 0;
        spawnNext();
      }

      // Keep crisp trailing stamps like classic Windows Solitaire; stop clearing completely
      for (let i = activeCards.length - 1; i >= 0; i--) {
        const next = stepCascadeCard(activeCards[i], dt, width, height);
        activeCards[i] = next;
        drawCardFace(ctx, next, face.cardBg, face.cardBorder, face.suitColors[next.suit]);
        if (!next.alive) {
          activeCards.splice(i, 1);
        }
      }

      if (activeCards.length === 0) {
        spawnNext();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      ctx.clearRect(0, 0, width, height);
    };
  }, [active, theme]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-40 pointer-events-none"
    />
  );
}
