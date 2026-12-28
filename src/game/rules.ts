import type {
  Card,
  DrawCount,
  HintResult,
  HistoryEntry,
  PileLocation,
  Rank,
  SolitaireState,
  Suit,
  SuitColor,
} from './types';

export const SUITS: readonly Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
export const RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const;

export const RANK_LABELS: Record<Rank, string> = {
  1: 'A',
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
};

export const SUIT_SYMBOLS: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export const SUIT_NAMES_PT: Record<Suit, string> = {
  spades: 'Espadas',
  hearts: 'Copas',
  diamonds: 'Ouros',
  clubs: 'Paus',
};

export const MAX_HISTORY_LENGTH = 500;

export function getSuitColor(suit: Suit): SuitColor {
  return suit === 'hearts' || suit === 'diamonds' ? 'red' : 'black';
}

export function cloneCard(card: Card): Card {
  return { ...card };
}

export function clonePiles(piles: Card[][]): Card[][] {
  return piles.map((pile) => pile.map(cloneCard));
}

function createSnapshot(state: SolitaireState): HistoryEntry {
  return {
    stock: state.stock.map(cloneCard),
    waste: state.waste.map(cloneCard),
    foundations: clonePiles(state.foundations),
    tableau: clonePiles(state.tableau),
    score: state.score,
    moves: state.moves,
    wasteCycleCount: state.wasteCycleCount,
  };
}

function pushHistory(state: SolitaireState): HistoryEntry[] {
  const next = [...state.history, createSnapshot(state)];
  if (next.length > MAX_HISTORY_LENGTH) {
    return next.slice(next.length - MAX_HISTORY_LENGTH);
  }
  return next;
}

/** Deterministic Mulberry32 PRNG for reproducible deals and unit tests */
export function createPrng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
        faceUp: false,
      });
    }
  }
  return deck;
}

export function shuffleDeck(deck: Card[], seed?: number): Card[] {
  const result = deck.map(cloneCard);
  const rand = seed === undefined ? Math.random : createPrng(seed);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function dealGame(drawCount: DrawCount = 1, seed?: number): SolitaireState {
  const resolvedSeed = seed ?? Math.floor(Math.random() * 1_000_000_000);
  const deck = shuffleDeck(createDeck(), resolvedSeed);
  const tableau: Card[][] = Array.from({ length: 7 }, () => []);

  let cursor = 0;
  for (let col = 0; col < 7; col++) {
    for (let row = 0; row <= col; row++) {
      const card = deck[cursor++];
      card.faceUp = row === col;
      tableau[col].push(card);
    }
  }

  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: false }));

  return {
    stock,
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    drawCount,
    score: 0,
    moves: 0,
    elapsedSeconds: 0,
    undoCount: 0,
    wasteCycleCount: 0,
    seed: resolvedSeed,
    initialDeal: {
      stock: stock.map(cloneCard),
      tableau: clonePiles(tableau),
    },
    history: [],
    won: false,
  };
}

export function restartSameDeal(state: SolitaireState): SolitaireState {
  return {
    ...state,
    stock: state.initialDeal.stock.map(cloneCard),
    waste: [],
    foundations: [[], [], [], []],
    tableau: clonePiles(state.initialDeal.tableau),
    score: 0,
    moves: 0,
    elapsedSeconds: 0,
    undoCount: 0,
    wasteCycleCount: 0,
    history: [],
    won: false,
  };
}

export function canPlaceOnFoundation(card: Card, foundation: Card[]): boolean {
  if (!card.faceUp) return false;
  if (foundation.length === 0) {
    return card.rank === 1;
  }
  const top = foundation[foundation.length - 1];
  return top.suit === card.suit && card.rank === top.rank + 1;
}

export function canPlaceOnTableau(card: Card, column: Card[]): boolean {
  if (!card.faceUp) return false;
  if (column.length === 0) {
    return card.rank === 13;
  }
  const top = column[column.length - 1];
  if (!top.faceUp) return false;
  return getSuitColor(top.suit) !== getSuitColor(card.suit) && card.rank === top.rank - 1;
}

export function isValidTableauRun(cards: Card[]): boolean {
  if (cards.length === 0) return false;
  for (let i = 0; i < cards.length; i++) {
    if (!cards[i].faceUp) return false;
    if (i > 0) {
      const prev = cards[i - 1];
      const curr = cards[i];
      if (getSuitColor(prev.suit) === getSuitColor(curr.suit)) return false;
      if (curr.rank !== prev.rank - 1) return false;
    }
  }
  return true;
}

export function isGameWon(foundations: Card[][]): boolean {
  return foundations.length === 4 && foundations.every((pile) => pile.length === 13);
}

export function canAutoComplete(state: SolitaireState): boolean {
  if (state.won) return false;
  if (state.stock.length > 0) return false;
  if (state.waste.length > 0) return false;
  return state.tableau.every((col) => col.every((card) => card.faceUp));
}

export function drawFromStock(state: SolitaireState): { state: SolitaireState; action: 'draw' | 'recycle' | 'empty' } {
  if (state.won) return { state, action: 'empty' };

  if (state.stock.length === 0) {
    if (state.waste.length === 0) {
      return { state, action: 'empty' };
    }
    const recycled = [...state.waste].reverse().map((card) => ({ ...card, faceUp: false }));
    const penalty = state.drawCount === 1 ? -100 : state.wasteCycleCount >= 2 ? -20 : 0;
    return {
      state: {
        ...state,
        stock: recycled,
        waste: [],
        score: Math.max(0, state.score + penalty),
        moves: state.moves + 1,
        wasteCycleCount: state.wasteCycleCount + 1,
        history: pushHistory(state),
      },
      action: 'recycle',
    };
  }

  const count = Math.min(state.drawCount, state.stock.length);
  const nextStock = state.stock.map(cloneCard);
  const drawn: Card[] = [];
  for (let i = 0; i < count; i++) {
    const card = nextStock.pop()!;
    card.faceUp = true;
    drawn.push(card);
  }

  return {
    state: {
      ...state,
      stock: nextStock,
      waste: [...state.waste.map(cloneCard), ...drawn],
      moves: state.moves + 1,
      history: pushHistory(state),
    },
    action: 'draw',
  };
}

export function moveCards(
  state: SolitaireState,
  source: PileLocation,
  cardIndex: number,
  destination: PileLocation
): { state: SolitaireState; moved: boolean; flipped: boolean; toFoundation: boolean } {
  if (state.won) {
    return { state, moved: false, flipped: false, toFoundation: false };
  }
  if (source.zone === 'stock' || destination.zone === 'stock' || destination.zone === 'waste') {
    return { state, moved: false, flipped: false, toFoundation: false };
  }
  if (
    source.zone === destination.zone &&
    'index' in source &&
    'index' in destination &&
    source.index === destination.index
  ) {
    return { state, moved: false, flipped: false, toFoundation: false };
  }

  let movingCards: Card[] = [];
  if (source.zone === 'waste') {
    if (state.waste.length === 0 || cardIndex !== state.waste.length - 1) {
      return { state, moved: false, flipped: false, toFoundation: false };
    }
    movingCards = [cloneCard(state.waste[state.waste.length - 1])];
  } else if (source.zone === 'foundation') {
    const pile = state.foundations[source.index];
    if (!pile || pile.length === 0 || cardIndex !== pile.length - 1) {
      return { state, moved: false, flipped: false, toFoundation: false };
    }
    movingCards = [cloneCard(pile[pile.length - 1])];
  } else if (source.zone === 'tableau') {
    const col = state.tableau[source.index];
    if (!col || cardIndex < 0 || cardIndex >= col.length) {
      return { state, moved: false, flipped: false, toFoundation: false };
    }
    const slice = col.slice(cardIndex);
    if (!isValidTableauRun(slice)) {
      return { state, moved: false, flipped: false, toFoundation: false };
    }
    movingCards = slice.map(cloneCard);
  }

  if (destination.zone === 'foundation') {
    if (movingCards.length !== 1) {
      return { state, moved: false, flipped: false, toFoundation: false };
    }
    const targetFoundation = state.foundations[destination.index];
    if (!targetFoundation || !canPlaceOnFoundation(movingCards[0], targetFoundation)) {
      return { state, moved: false, flipped: false, toFoundation: false };
    }
  } else if (destination.zone === 'tableau') {
    const targetColumn = state.tableau[destination.index];
    if (!targetColumn || !canPlaceOnTableau(movingCards[0], targetColumn)) {
      return { state, moved: false, flipped: false, toFoundation: false };
    }
  }

  const nextWaste = state.waste.map(cloneCard);
  const nextFoundations = clonePiles(state.foundations);
  const nextTableau = clonePiles(state.tableau);
  let flipped = false;
  let scoreDelta = 0;

  if (source.zone === 'waste') {
    nextWaste.pop();
    if (destination.zone === 'tableau') scoreDelta += 5;
    if (destination.zone === 'foundation') scoreDelta += 10;
  } else if (source.zone === 'foundation') {
    nextFoundations[source.index].pop();
    if (destination.zone === 'tableau') scoreDelta -= 15;
  } else if (source.zone === 'tableau') {
    const srcCol = nextTableau[source.index];
    srcCol.splice(cardIndex);
    if (srcCol.length > 0 && !srcCol[srcCol.length - 1].faceUp) {
      srcCol[srcCol.length - 1].faceUp = true;
      flipped = true;
      scoreDelta += 5;
    }
    if (destination.zone === 'foundation') scoreDelta += 10;
  }

  if (destination.zone === 'foundation') {
    nextFoundations[destination.index].push(movingCards[0]);
  } else if (destination.zone === 'tableau') {
    nextTableau[destination.index].push(...movingCards);
  }

  const won = isGameWon(nextFoundations);
  const finalScore = Math.max(0, state.score + scoreDelta);

  return {
    state: {
      ...state,
      waste: nextWaste,
      foundations: nextFoundations,
      tableau: nextTableau,
      score: finalScore,
      moves: state.moves + 1,
      history: pushHistory(state),
      won,
    },
    moved: true,
    flipped,
    toFoundation: destination.zone === 'foundation',
  };
}

export function findAutoDestination(
  state: SolitaireState,
  source: PileLocation,
  cardIndex: number
): PileLocation | null {
  if (source.zone === 'stock') return null;

  let movingCards: Card[] = [];
  if (source.zone === 'waste') {
    if (state.waste.length === 0 || cardIndex !== state.waste.length - 1) return null;
    movingCards = [state.waste[state.waste.length - 1]];
  } else if (source.zone === 'foundation') {
    const f = state.foundations[source.index];
    if (!f || f.length === 0 || cardIndex !== f.length - 1) return null;
    movingCards = [f[f.length - 1]];
  } else if (source.zone === 'tableau') {
    const col = state.tableau[source.index];
    if (!col || cardIndex < 0 || cardIndex >= col.length) return null;
    movingCards = col.slice(cardIndex);
    if (!isValidTableauRun(movingCards)) return null;
  }

  // 1. Try Foundation first (single top card)
  if (movingCards.length === 1 && source.zone !== 'foundation') {
    const card = movingCards[0];
    for (let i = 0; i < 4; i++) {
      if (canPlaceOnFoundation(card, state.foundations[i])) {
        return { zone: 'foundation', index: i };
      }
    }
  }

  // 2. Try non-empty Tableau column
  for (let i = 0; i < 7; i++) {
    if (source.zone === 'tableau' && source.index === i) continue;
    const col = state.tableau[i];
    if (col.length > 0 && canPlaceOnTableau(movingCards[0], col)) {
      return { zone: 'tableau', index: i };
    }
  }

  // 3. Try empty Tableau column (only Kings; avoid pointless King move from base of another empty-backed column)
  if (movingCards[0].rank === 13) {
    if (source.zone === 'tableau' && cardIndex === 0) return null;
    for (let i = 0; i < 7; i++) {
      if (source.zone === 'tableau' && source.index === i) continue;
      if (state.tableau[i].length === 0) {
        return { zone: 'tableau', index: i };
      }
    }
  }

  return null;
}

export function undoMove(state: SolitaireState): SolitaireState {
  if (state.history.length === 0) return state;
  const previous = state.history[state.history.length - 1];
  return {
    ...state,
    stock: previous.stock.map(cloneCard),
    waste: previous.waste.map(cloneCard),
    foundations: clonePiles(previous.foundations),
    tableau: clonePiles(previous.tableau),
    score: previous.score,
    moves: previous.moves,
    wasteCycleCount: previous.wasteCycleCount,
    undoCount: state.undoCount + 1,
    history: state.history.slice(0, -1),
    won: false,
  };
}

export function stepAutoComplete(state: SolitaireState): { state: SolitaireState; moved: boolean } {
  if (!canAutoComplete(state)) {
    return { state, moved: false };
  }

  // Prefer lowest rank eligible card across tableau tops for clean classic cascade
  let best: { colIndex: number; cardIndex: number; foundationIndex: number; rank: number } | null = null;

  for (let c = 0; c < 7; c++) {
    const col = state.tableau[c];
    if (col.length === 0) continue;
    const topCard = col[col.length - 1];
    for (let f = 0; f < 4; f++) {
      if (canPlaceOnFoundation(topCard, state.foundations[f])) {
        if (!best || topCard.rank < best.rank) {
          best = { colIndex: c, cardIndex: col.length - 1, foundationIndex: f, rank: topCard.rank };
        }
        break;
      }
    }
  }

  if (!best) return { state, moved: false };

  const result = moveCards(
    state,
    { zone: 'tableau', index: best.colIndex },
    best.cardIndex,
    { zone: 'foundation', index: best.foundationIndex }
  );
  return { state: result.state, moved: result.moved };
}

function describeCard(card: Card): string {
  return `${RANK_LABELS[card.rank]}${SUIT_SYMBOLS[card.suit]}`;
}

export function findHint(state: SolitaireState): HintResult | null {
  if (state.won) return null;

  const candidates: HintResult[] = [];

  // 1. Foundation moves from tableau top
  for (let c = 0; c < 7; c++) {
    const col = state.tableau[c];
    if (col.length === 0) continue;
    const top = col[col.length - 1];
    for (let f = 0; f < 4; f++) {
      if (canPlaceOnFoundation(top, state.foundations[f])) {
        const exposesHidden = col.length >= 2 && !col[col.length - 2].faceUp;
        candidates.push({
          source: { zone: 'tableau', index: c },
          cardIndex: col.length - 1,
          destination: { zone: 'foundation', index: f },
          description: `Mova ${describeCard(top)} para a fundação`,
          priority: top.rank <= 2 ? 100 : exposesHidden ? 95 : 85,
        });
        break;
      }
    }
  }

  // 2. Foundation moves from waste
  if (state.waste.length > 0) {
    const top = state.waste[state.waste.length - 1];
    for (let f = 0; f < 4; f++) {
      if (canPlaceOnFoundation(top, state.foundations[f])) {
        candidates.push({
          source: { zone: 'waste' },
          cardIndex: state.waste.length - 1,
          destination: { zone: 'foundation', index: f },
          description: `Mova ${describeCard(top)} do descarte para a fundação`,
          priority: top.rank <= 2 ? 98 : 84,
        });
        break;
      }
    }
  }

  // 3. Tableau -> Tableau moves that uncover hidden cards or free columns
  for (let srcIdx = 0; srcIdx < 7; srcIdx++) {
    const srcCol = state.tableau[srcIdx];
    if (srcCol.length === 0) continue;

    // First face-up index in column (moving the whole visible run is generally best)
    const firstFaceUp = srcCol.findIndex((c) => c.faceUp);
    if (firstFaceUp === -1) continue;

    const leadCard = srcCol[firstFaceUp];
    const hasHiddenBelow = firstFaceUp > 0;

    for (let dstIdx = 0; dstIdx < 7; dstIdx++) {
      if (dstIdx === srcIdx) continue;
      const dstCol = state.tableau[dstIdx];
      if (!canPlaceOnTableau(leadCard, dstCol)) continue;

      // Skip pointless moves: moving a King from the bottom of an empty-backed column to another empty column
      if (leadCard.rank === 13 && dstCol.length === 0 && !hasHiddenBelow) continue;

      // Skip lateral shuffling between two equal-rank face-up parents without uncovering anything
      if (!hasHiddenBelow && dstCol.length > 0 && firstFaceUp === 0) {
        // Still allow freeing a column only if we have a King somewhere useful; otherwise lower priority
        candidates.push({
          source: { zone: 'tableau', index: srcIdx },
          cardIndex: firstFaceUp,
          destination: { zone: 'tableau', index: dstIdx },
          description: `Mova ${describeCard(leadCard)} para a coluna ${dstIdx + 1}`,
          priority: 40,
        });
      } else {
        candidates.push({
          source: { zone: 'tableau', index: srcIdx },
          cardIndex: firstFaceUp,
          destination: { zone: 'tableau', index: dstIdx },
          description: `Mova ${describeCard(leadCard)} para a coluna ${dstIdx + 1}`,
          priority: hasHiddenBelow ? 90 : 55,
        });
      }
    }
  }

  // 4. Waste -> Tableau moves
  if (state.waste.length > 0) {
    const top = state.waste[state.waste.length - 1];
    for (let dstIdx = 0; dstIdx < 7; dstIdx++) {
      if (canPlaceOnTableau(top, state.tableau[dstIdx])) {
        candidates.push({
          source: { zone: 'waste' },
          cardIndex: state.waste.length - 1,
          destination: { zone: 'tableau', index: dstIdx },
          description: `Jogue ${describeCard(top)} na coluna ${dstIdx + 1}`,
          priority: 75,
        });
        break;
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.priority - a.priority);
    return candidates[0];
  }

  // 5. Fallback: draw from stock or recycle waste
  if (state.stock.length > 0) {
    return {
      source: { zone: 'stock' },
      cardIndex: 0,
      destination: { zone: 'waste' },
      description: 'Compre uma carta do monte',
      priority: 10,
    };
  }
  if (state.waste.length > 0) {
    return {
      source: { zone: 'stock' },
      cardIndex: 0,
      destination: { zone: 'waste' },
      description: 'Recicle o descarte para o monte',
      priority: 5,
    };
  }

  return null;
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
