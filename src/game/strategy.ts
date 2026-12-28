import {
  canPlaceOnFoundation,
  canPlaceOnTableau,
  findHint,
  isValidTableauRun,
  moveCards,
  RANK_LABELS,
  SUIT_SYMBOLS,
} from './rules';
import type {
  Card,
  PileLocation,
  SolitaireState,
  StrategyHintResult,
  StrategyStep,
} from './types';

function labelCard(card: Card): string {
  return `${RANK_LABELS[card.rank]}${SUIT_SYMBOLS[card.suit]}`;
}

function hashBoard(state: SolitaireState): string {
  const f = state.foundations.map((p) => p.length).join(',');
  const t = state.tableau
    .map((col) => col.map((c) => (c.faceUp ? c.id : '?')).join('.'))
    .join('|');
  const wTop = state.waste.length > 0 ? state.waste[state.waste.length - 1].id : '-';
  return `${f}#${t}#${state.waste.length}:${wTop}`;
}

function hasUsefulKingForEmptyColumn(state: SolitaireState): boolean {
  if (state.waste.length > 0 && state.waste[state.waste.length - 1].rank === 13) {
    return true;
  }
  for (const col of state.tableau) {
    const firstFaceUp = col.findIndex((c) => c.faceUp);
    if (firstFaceUp > 0 && col[firstFaceUp].rank === 13) {
      return true;
    }
  }
  return false;
}

/**
 * Evaluates a board position so the lookahead planner prefers:
 * - sending cards to foundations
 * - flipping hidden tableau cards
 * - consolidating alternating runs & reducing fragmented columns
 * - freeing empty columns when a King can exploit them
 */
function evaluateState(state: SolitaireState, initiallyVisible: Set<string>): number {
  let score = 0;

  // 1. Cards secured on foundations (highest strategic value)
  let foundationCount = 0;
  for (const pile of state.foundations) {
    foundationCount += pile.length;
  }
  score += foundationCount * 140;

  // 2. Hidden cards still covered (fewer hidden is strictly better)
  let hiddenCount = 0;
  let emptyCount = 0;
  let orderedPairs = 0;
  for (const col of state.tableau) {
    if (col.length === 0) {
      emptyCount++;
      continue;
    }
    for (let i = 0; i < col.length; i++) {
      if (!col[i].faceUp) hiddenCount++;
      else if (
        i > 0 &&
        col[i - 1].faceUp &&
        initiallyVisible.has(col[i].id) &&
        initiallyVisible.has(col[i - 1].id) &&
        canPlaceOnTableau(col[i], [col[i - 1]])
      ) {
        orderedPairs++;
      }
    }
  }
  score -= hiddenCount * 85;
  score += orderedPairs * 22;

  // 3. Empty columns are valuable when a King is ready to unlock a hidden stack
  const kingWaiting = hasUsefulKingForEmptyColumn(state);
  score += emptyCount * (kingWaiting ? 52 : 16);

  // 4. Using cards from the waste reduces deadlock
  score -= state.waste.length * 14;

  // 5. Bonus if any already-visible face-up card is now directly eligible for a foundation
  for (const col of state.tableau) {
    if (col.length === 0) continue;
    const top = col[col.length - 1];
    if (initiallyVisible.has(top.id) && state.foundations.some((f) => canPlaceOnFoundation(top, f))) {
      score += 18;
    }
  }

  return score;
}

interface CandidateMove {
  step: StrategyStep;
  nextState: SolitaireState;
  immediateScore: number;
}

function generateLegalMoves(
  state: SolitaireState,
  initiallyVisible: Set<string>
): CandidateMove[] {
  const moves: CandidateMove[] = [];

  // 1. Tableau top -> Foundation
  for (let c = 0; c < 7; c++) {
    const col = state.tableau[c];
    if (col.length === 0) continue;
    const top = col[col.length - 1];
    if (!initiallyVisible.has(top.id)) continue;
    for (let f = 0; f < 4; f++) {
      if (!canPlaceOnFoundation(top, state.foundations[f])) continue;
      const res = moveCards(
        { ...state, history: [] },
        { zone: 'tableau', index: c },
        col.length - 1,
        { zone: 'foundation', index: f }
      );
      if (res.moved) {
        moves.push({
          step: {
            source: { zone: 'tableau', index: c },
            cardIndex: col.length - 1,
            cardId: top.id,
            destination: { zone: 'foundation', index: f },
            description: `${labelCard(top)} → fundação`,
            toFoundation: true,
            flipped: res.flipped,
          },
          nextState: res.state,
          immediateScore: top.rank <= 2 ? 170 : res.flipped ? 165 : 145,
        });
      }
      break;
    }
  }

  // 2. Waste top -> Foundation
  if (state.waste.length > 0) {
    const top = state.waste[state.waste.length - 1];
    if (initiallyVisible.has(top.id)) {
      for (let f = 0; f < 4; f++) {
        if (!canPlaceOnFoundation(top, state.foundations[f])) continue;
      const res = moveCards(
        { ...state, history: [] },
        { zone: 'waste' },
        state.waste.length - 1,
        { zone: 'foundation', index: f }
      );
      if (res.moved) {
        moves.push({
          step: {
            source: { zone: 'waste' },
            cardIndex: state.waste.length - 1,
            cardId: top.id,
            destination: { zone: 'foundation', index: f },
            description: `${labelCard(top)} do descarte → fundação`,
            toFoundation: true,
            flipped: false,
          },
          nextState: res.state,
          immediateScore: top.rank <= 2 ? 168 : 142,
        });
      }
      break;
      }
    }
  }

  // 3. Tableau -> Tableau (full face-up run + strategic partial splits that unblock foundation cards)
  for (let srcIdx = 0; srcIdx < 7; srcIdx++) {
    const srcCol = state.tableau[srcIdx];
    if (srcCol.length === 0) continue;

    const firstFaceUp = srcCol.findIndex((c) => c.faceUp);
    if (firstFaceUp === -1) continue;

    // Candidate split points: always include full face-up run, plus any index whose card immediately
    // below it can go to a foundation!
    const splitIndices: number[] = [firstFaceUp];
    for (let i = firstFaceUp + 1; i < srcCol.length; i++) {
      const cardBelow = srcCol[i - 1];
      if (
        cardBelow.faceUp &&
        state.foundations.some((f) => canPlaceOnFoundation(cardBelow, f))
      ) {
        splitIndices.push(i);
      }
    }

    for (const startIdx of splitIndices) {
      const movingSlice = srcCol.slice(startIdx);
      if (!isValidTableauRun(movingSlice)) continue;
      const lead = movingSlice[0];
      if (!initiallyVisible.has(lead.id)) continue;
      const hasHiddenBelow = startIdx > 0 && !srcCol[startIdx - 1].faceUp;
      const exposesFoundationCard =
        startIdx > 0 &&
        srcCol[startIdx - 1].faceUp &&
        state.foundations.some((f) => canPlaceOnFoundation(srcCol[startIdx - 1], f));
      const freesColumn = startIdx === 0;

      for (let dstIdx = 0; dstIdx < 7; dstIdx++) {
        if (dstIdx === srcIdx) continue;
        const dstCol = state.tableau[dstIdx];
        if (!canPlaceOnTableau(lead, dstCol)) continue;

        // Avoid pointless King shuffle between empty bases
        if (lead.rank === 13 && dstCol.length === 0 && freesColumn) continue;

        // Avoid moving a card onto an identical-rank parent unless it frees a column, flips, or exposes a foundation card
        if (
          !hasHiddenBelow &&
          !exposesFoundationCard &&
          startIdx > 0 &&
          srcCol[startIdx - 1].faceUp &&
          dstCol.length > 0 &&
          srcCol[startIdx - 1].rank === dstCol[dstCol.length - 1].rank
        ) {
          continue;
        }

        const res = moveCards(
          { ...state, history: [] },
          { zone: 'tableau', index: srcIdx },
          startIdx,
          { zone: 'tableau', index: dstIdx }
        );
        if (!res.moved) continue;

        const desc =
          dstCol.length === 0
            ? `${labelCard(lead)} → coluna ${dstIdx + 1} vazia`
            : `${labelCard(lead)} → ${labelCard(dstCol[dstCol.length - 1])} (col. ${dstIdx + 1})`;

        let imm = 20;
        if (exposesFoundationCard) imm = 128;
        else if (hasHiddenBelow) imm = 110;
        else if (freesColumn) imm = 75;
        else if (dstCol.length > 0) imm = 40;

        moves.push({
          step: {
            source: { zone: 'tableau', index: srcIdx },
            cardIndex: startIdx,
            cardId: lead.id,
            destination: { zone: 'tableau', index: dstIdx },
            description: desc,
            toFoundation: false,
            flipped: res.flipped,
          },
          nextState: res.state,
          immediateScore: imm,
        });
      }
    }
  }

  // 4. Waste -> Tableau
  if (state.waste.length > 0) {
    const top = state.waste[state.waste.length - 1];
    if (initiallyVisible.has(top.id)) {
      for (let dstIdx = 0; dstIdx < 7; dstIdx++) {
        const dstCol = state.tableau[dstIdx];
        if (!canPlaceOnTableau(top, dstCol)) continue;
      const res = moveCards(
        { ...state, history: [] },
        { zone: 'waste' },
        state.waste.length - 1,
        { zone: 'tableau', index: dstIdx }
      );
      if (!res.moved) continue;

      const desc =
        dstCol.length === 0
          ? `${labelCard(top)} do descarte → coluna ${dstIdx + 1}`
          : `${labelCard(top)} do descarte → ${labelCard(dstCol[dstCol.length - 1])}`;

      moves.push({
        step: {
          source: { zone: 'waste' },
          cardIndex: state.waste.length - 1,
          cardId: top.id,
          destination: { zone: 'tableau', index: dstIdx },
          description: desc,
          toFoundation: false,
          flipped: false,
        },
        nextState: res.state,
        immediateScore: 68,
      });
      }
    }
  }

  moves.sort((a, b) => b.immediateScore - a.immediateScore);
  // Keep branching bounded for instant mobile response
  return moves.slice(0, 10);
}

interface SearchOutcome {
  steps: StrategyStep[];
  finalScore: number;
  foundationMoves: number;
  flips: number;
}

/**
 * Advanced lookahead strategy hint planner.
 * Finds multi-card foundation chains (including unblocking blockers in tableau)
 * and optimal tableau column ordering sequences up to `maxDepth` moves ahead.
 */
export function findStrategyHint(
  state: SolitaireState,
  maxDepth = 4
): StrategyHintResult | null {
  if (state.won) return null;

  // Snapshot cards currently visible to the player so lookahead never peeks at face-down cards
  const initiallyVisible = new Set<string>();
  for (const col of state.tableau) {
    for (const card of col) {
      if (card.faceUp) initiallyVisible.add(card.id);
    }
  }
  if (state.waste.length > 0) {
    initiallyVisible.add(state.waste[state.waste.length - 1].id);
  }
  for (const pile of state.foundations) {
    for (const card of pile) {
      initiallyVisible.add(card.id);
    }
  }

  const baseScore = evaluateState(state, initiallyVisible);
  let best: SearchOutcome | null = null;
  let nodesVisited = 0;
  const maxNodes = 260;

  function dfs(
    current: SolitaireState,
    path: StrategyStep[],
    seen: Set<string>,
    foundationMoves: number,
    flips: number
  ): void {
    if (nodesVisited >= maxNodes) return;
    nodesVisited++;

    if (path.length > 0) {
      // Subtract a tiny step cost so shorter equivalent lines win cleanly
      const finalScore = evaluateState(current, initiallyVisible) - path.length * 4;
      const isBetter =
        !best ||
        finalScore > best.finalScore ||
        (finalScore === best.finalScore && foundationMoves > best.foundationMoves) ||
        (finalScore === best.finalScore &&
          foundationMoves === best.foundationMoves &&
          path.length < best.steps.length);

      if (isBetter) {
        best = {
          steps: path,
          finalScore,
          foundationMoves,
          flips,
        };
      }
    }

    if (path.length >= maxDepth) return;

    const candidates = generateLegalMoves(current, initiallyVisible);
    for (const move of candidates) {
      const key = hashBoard(move.nextState);
      if (seen.has(key)) continue;
      seen.add(key);
      dfs(
        move.nextState,
        [...path, move.step],
        seen,
        foundationMoves + (move.step.toFoundation ? 1 : 0),
        flips + (move.step.flipped ? 1 : 0)
      );
      seen.delete(key);
    }
  }

  const rootSeen = new Set<string>([hashBoard(state)]);
  dfs(state, [], rootSeen, 0, 0);

  const chosen = best as SearchOutcome | null;

  // Fallback to stock draw / waste recycle if no move strictly improves the board
  if (!chosen || chosen.finalScore <= baseScore - 2) {
    const basic = findHint(state);
    if (!basic) return null;
    const isStock = basic.source.zone === 'stock';
    return {
      ...basic,
      kind: isStock ? 'stock' : 'single',
      steps: isStock
        ? [
            {
              source: basic.source,
              cardIndex: basic.cardIndex,
              cardId: 'stock-pile',
              destination: basic.destination,
              description: basic.description,
              toFoundation: false,
              flipped: false,
            },
          ]
        : [
            {
              source: basic.source,
              cardIndex: basic.cardIndex,
              cardId: getCardId(state, basic.source, basic.cardIndex),
              destination: basic.destination,
              description: basic.description,
              toFoundation: basic.destination.zone === 'foundation',
              flipped: false,
            },
          ],
      headline: isStock ? 'Próximo passo' : 'Jogada sugerida',
      scoreGain: 0,
    };
  }

  // Trim trailing non-productive steps? (Keep steps that actually lead to best finalScore)
  const steps = chosen.steps;
  const first = steps[0];
  const scoreGain = Math.max(0, Math.round(chosen.finalScore - baseScore));

  let kind: StrategyHintResult['kind'] = 'single';
  let headline = 'Jogada sugerida';

  if (chosen.foundationMoves >= 2 || (steps.length >= 2 && chosen.foundationMoves >= 1)) {
    kind = 'foundation-chain';
    headline =
      chosen.foundationMoves >= 2
        ? `Sequência para fundação · ${chosen.foundationMoves} cartas`
        : `Liberar fundação · ${steps.length} passos`;
  } else if (steps.length >= 2) {
    kind = 'tableau-order';
    headline = `Ordem ótima na mesa · ${steps.length} passos`;
  } else if (first.toFoundation) {
    kind = 'single';
    headline = 'Subir para fundação';
  }

  return {
    source: first.source,
    cardIndex: first.cardIndex,
    destination: first.destination,
    description: steps.length > 1 ? headline : first.description,
    priority: 100 + scoreGain,
    kind,
    steps,
    headline,
    scoreGain,
  };
}

function getCardId(state: SolitaireState, source: PileLocation, cardIndex: number): string {
  if (source.zone === 'waste') return state.waste[cardIndex]?.id ?? 'waste-top';
  if (source.zone === 'foundation') return state.foundations[source.index]?.[cardIndex]?.id ?? 'f';
  if (source.zone === 'tableau') return state.tableau[source.index]?.[cardIndex]?.id ?? 't';
  return 'stock-pile';
}
