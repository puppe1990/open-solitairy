import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Check,
  Lightbulb,
  Palette,
  Pause,
  Plus,
  RotateCcw,
  Sparkles,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ConfirmModal } from './components/ConfirmModal';
import { DailyChallengeModal } from './components/DailyChallengeModal';
import { PauseModal } from './components/PauseModal';
import { CardBackArt, PlayingCard, SuitIcon } from './components/PlayingCard';
import { StatsModal } from './components/StatsModal';
import { ThemeCustomizer } from './components/ThemeCustomizer';
import { TitleScreen } from './components/TitleScreen';
import { VictoryCascade } from './components/VictoryCascade';
import { VictoryModal, type DailyVictoryMeta } from './components/VictoryModal';
import { soundFX } from './game/audio';
import {
  buildDailyShareText,
  DAILY_DRAW_COUNT,
  formatDailyBadgePt,
  getDailyChallengeInfo,
  getDailyStreak,
  getDayAttempts,
  recordDailyAttempt,
} from './game/daily';
import { triggerHaptic, type HapticEvent } from './game/feedback';
import { computeCardFlights, type RectSnapshot } from './game/motion';
import { dealWinnableGame } from './game/solver';
import { findStrategyHint } from './game/strategy';
import {
  canAutoComplete,
  canPlaceOnFoundation,
  canPlaceOnTableau,
  dealGame,
  drawFromStock,
  findAutoDestination,
  findHint,
  formatTime,
  moveCards,
  RANK_LABELS,
  restartSameDeal,
  stepAutoComplete,
  SUIT_NAMES_PT,
  undoMove,
} from './game/rules';
import { normalizeStats, recordAbandonedGame, recordWonGame } from './game/stats';
import {
  clearSavedGame,
  clearStats,
  loadDailyStore,
  loadSavedGame,
  loadStats,
  loadTheme,
  saveDailyStore,
  saveGame,
  saveStats,
  saveTheme,
} from './game/storage';
import { DEFAULT_THEME, getTableInk, resolveFeltColor } from './game/themes';
import type {
  Card,
  DailyChallengeStore,
  DrawCount,
  GameStats,
  PileLocation,
  ScreenMode,
  SolitaireState,
  StrategyHintResult,
  StrategyStep,
  Suit,
  ThemeConfig,
} from './game/types';

interface SelectedRef {
  source: PileLocation;
  cardIndex: number;
}

interface ActiveDrag {
  source: PileLocation;
  cardIndex: number;
  cards: Card[];
  pointerId: number;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  cardWidth: number;
  isDragging: boolean;
}

interface VictorySnapshot {
  score: number;
  moves: number;
  elapsedSeconds: number;
  undoCount: number;
  dailyMeta?: DailyVictoryMeta;
}

const FOUNDATION_SUIT_HINTS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

function isSamePile(a: PileLocation | null | undefined, b: PileLocation): boolean {
  if (!a || a.zone !== b.zone) return false;
  if ('index' in a && 'index' in b) return a.index === b.index;
  return true;
}

export default function App() {
  const [theme, setTheme] = useState<ThemeConfig>(() => loadTheme());
  const [stats, setStats] = useState<GameStats>(() => loadStats());
  const [dailyStore, setDailyStore] = useState<DailyChallengeStore>(() => loadDailyStore());
  const [savedAtBoot] = useState<SolitaireState | null>(() => loadSavedGame());

  const [game, setGame] = useState<SolitaireState>(() => {
    const existing = loadSavedGame();
    if (existing && !existing.won) return existing;
    return dealWinnableGame(1);
  });

  const [preferredDraw, setPreferredDraw] = useState<DrawCount>(() => game.drawCount);

  const [screen, setScreen] = useState<ScreenMode>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'playing';
      }
    }
    return 'title';
  });

  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);
  const [confirmResetStatsOpen, setConfirmResetStatsOpen] = useState(false);
  const [selected, setSelected] = useState<SelectedRef | null>(null);
  const [strategyHint, setStrategyHint] = useState<StrategyHintResult | null>(null);
  const [hintStepIdx, setHintStepIdx] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [autoCompleting, setAutoCompleting] = useState(false);
  const [victorySnapshot, setVictorySnapshot] = useState<VictorySnapshot | null>(null);
  const recordedWinSeedRef = useRef<number | null>(null);
  const hasRecordedCurrentWinRef = useRef(false);

  const todayDaily = useMemo(() => getDailyChallengeInfo(), []);
  const todayBestAttempt = useMemo(
    () => getDayAttempts(dailyStore, todayDaily.dateKey, 'time')[0] ?? null,
    [dailyStore, todayDaily.dateKey]
  );
  const dailyStreak = useMemo(
    () => getDailyStreak(dailyStore, todayDaily.dateKey),
    [dailyStore, todayDaily.dateKey]
  );

  // Measure tableau area height to adapt vertical card stacking cleanly on phones
  const tableauAreaRef = useRef<HTMLDivElement | null>(null);
  const [tableauHeight, setTableauHeight] = useState(500);
  const [cardWidth, setCardWidth] = useState(50);

  // Refs for 60fps zero-rerender pointer drag-and-drop
  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragOverlayRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<ActiveDrag | null>(null);
  const [draggingKey, setDraggingKey] = useState<{
    source: PileLocation;
    cardIndex: number;
    cards: Card[];
    width: number;
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const prevRectsRef = useRef<Map<string, RectSnapshot> | null>(null);
  const stockRectRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null);
  const prevWasteIdsRef = useRef<Set<string>>(new Set());

  const captureBoardRects = useCallback(() => {
    const root = boardRef.current;
    if (!root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      prevRectsRef.current = null;
      return;
    }

    const map = new Map<string, RectSnapshot>();
    const nodes = root.querySelectorAll<HTMLElement>('[data-card-id]');
    nodes.forEach((node) => {
      const id = node.dataset.cardId;
      if (!id) return;
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      map.set(id, {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        faceUp: node.dataset.faceUp === '1',
      });
    });

    const stockEl = root.querySelector<HTMLElement>('[data-stock-slot="true"]');
    if (stockEl) {
      const sRect = stockEl.getBoundingClientRect();
      stockRectRef.current = {
        left: sRect.left,
        top: sRect.top,
        width: sRect.width,
        height: sRect.height,
      };
    }

    prevWasteIdsRef.current = new Set(game.waste.map((c) => c.id));
    prevRectsRef.current = map;
  }, [game.waste]);

  const showToast = useCallback((message: string, duration = 2200) => {
    setToastMsg(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), duration);
  }, []);

  const clearHint = useCallback(() => {
    setStrategyHint(null);
    setHintStepIdx(0);
    if (hintTimerRef.current) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
  }, []);

  // Sync audio & haptic preferences
  useEffect(() => {
    soundFX.configure(theme.soundEnabled, theme.soundProfile, theme.soundVolume);
    saveTheme(theme);
  }, [theme]);

  const haptic = useCallback(
    (event: HapticEvent) => {
      triggerHaptic(event, theme.hapticsEnabled, theme.hapticIntensity);
    },
    [theme.hapticsEnabled, theme.hapticIntensity]
  );

  // Sync dynamic theme-color meta tag on phones
  const feltHex = useMemo(() => resolveFeltColor(theme), [theme]);
  const ink = useMemo(() => getTableInk(feltHex), [feltHex]);

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', feltHex);
  }, [feltHex]);

  // Mirror state machine to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  // Save active game to localStorage
  useEffect(() => {
    if (game.won) {
      clearSavedGame();
    } else if (game.moves > 0) {
      saveGame(game);
    }
  }, [game]);

  // Track container sizes for crisp responsive card spacing
  useEffect(() => {
    const el = tableauAreaRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.height > 80) setTableauHeight(rect.height);
      if (rect.width > 100) {
        const gap = rect.width >= 640 ? 10 : 4;
        setCardWidth((rect.width - gap * 6) / 7);
      }
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // FLIP flying card animation after moves, draws, recycles, auto-complete, and undo
  useLayoutEffect(() => {
    const before = prevRectsRef.current;
    if (!before) return;
    prevRectsRef.current = null;

    const root = boardRef.current;
    if (!root) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    const after = new Map<string, RectSnapshot>();
    const elementById = new Map<string, HTMLElement>();
    const nodes = root.querySelectorAll<HTMLElement>('[data-card-id]');
    nodes.forEach((node) => {
      const id = node.dataset.cardId;
      if (!id) return;
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      after.set(id, {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        faceUp: node.dataset.faceUp === '1',
      });
      elementById.set(id, node);
    });

    const flights = computeCardFlights(before, after, reducedMotion, 14);
    for (const f of flights) {
      const el = elementById.get(f.id);
      if (!el || typeof el.animate !== 'function') continue;

      const keyframes: Keyframe[] = f.flipped
        ? [
            { transform: `translate3d(${f.dx}px, ${f.dy}px, 0) scaleX(0.92)` },
            { transform: 'translate3d(0, 0, 0) scaleX(1)' },
          ]
        : [
            { transform: `translate3d(${f.dx}px, ${f.dy}px, 0)` },
            { transform: 'translate3d(0, 0, 0)' },
          ];

      el.animate(keyframes, {
        duration: 210,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      });
    }

    // Smoothly animate newly drawn cards flying out from the stock pile into the waste fan
    const stockRect = stockRectRef.current;
    if (stockRect) {
      const prevWasteIds = prevWasteIdsRef.current;
      const wasteNodes = root.querySelectorAll<HTMLElement>('[data-waste-pile="true"] [data-card-id]');
      wasteNodes.forEach((el) => {
        const id = el.dataset.cardId;
        if (!id || before.has(id) || prevWasteIds.has(id) || typeof el.animate !== 'function') return;
        const nextRect = el.getBoundingClientRect();
        const dx = stockRect.left - nextRect.left;
        const dy = stockRect.top - nextRect.top;
        if (Math.hypot(dx, dy) < 2) return;
        el.animate(
          [
            { transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.95)`, opacity: 0.9 },
            { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
          ],
          {
            duration: 200,
            easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          }
        );
      });
    }
  }, [game.moves, game.undoCount, game.stock.length, game.waste.length, game.foundations]);

  // Active game timer (freezes when paused, title, gameover, or while any modal is open)
  useEffect(() => {
    if (
      screen !== 'playing' ||
      themeModalOpen ||
      statsModalOpen ||
      dailyModalOpen ||
      confirmNewOpen ||
      confirmResetStatsOpen ||
      game.won
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setGame((prev) => (prev.won ? prev : { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    screen,
    themeModalOpen,
    statsModalOpen,
    dailyModalOpen,
    confirmNewOpen,
    confirmResetStatsOpen,
    game.won,
  ]);

  const handleCopyResult = useCallback(
    async (text: string): Promise<boolean> => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          showToast('Resultado copiado!');
          return true;
        }
      } catch {
        // Fallback below
      }
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) {
          showToast('Resultado copiado!');
          return true;
        }
      } catch {
        // Ignore
      }
      showToast('Não foi possível copiar o resultado');
      return false;
    },
    [showToast]
  );

  // Handle victory recording
  const handleVictory = useCallback(
    (wonState: SolitaireState) => {
      setAutoCompleting(false);
      clearHint();
      setSelected(null);

      let dailyMeta: DailyVictoryMeta | undefined;
      if (wonState.dailyChallengeDate && !hasRecordedCurrentWinRef.current) {
        const info = getDailyChallengeInfo(wonState.dailyChallengeDate);
        const result = recordDailyAttempt(dailyStore, {
          dateKey: info.dateKey,
          seed: wonState.seed,
          elapsedSeconds: wonState.elapsedSeconds,
          moves: wonState.moves,
          score: wonState.score,
          undoCount: wonState.undoCount,
        });
        saveDailyStore(result.store);
        setDailyStore(result.store);
        const updatedStreak = getDailyStreak(result.store, todayDaily.dateKey).currentStreak;
        dailyMeta = {
          dateKey: info.dateKey,
          code: info.code,
          isNewBestTime: result.isNewBestTime,
          isNewBestMoves: result.isNewBestMoves,
          streak: updatedStreak,
          shareText: buildDailyShareText(info, result.record),
        };
      }

      const snap: VictorySnapshot = {
        score: wonState.score,
        moves: wonState.moves,
        elapsedSeconds: wonState.elapsedSeconds,
        undoCount: wonState.undoCount,
        dailyMeta,
      };
      setVictorySnapshot(snap);
      soundFX.playVictory();
      haptic('victory');
      if (!hasRecordedCurrentWinRef.current) {
        hasRecordedCurrentWinRef.current = true;
        recordedWinSeedRef.current = wonState.seed;
        setStats((prev) => {
          const updated = recordWonGame(prev, {
            drawCount: wonState.drawCount,
            score: wonState.score,
            moves: wonState.moves,
            elapsedSeconds: wonState.elapsedSeconds,
            undoCount: wonState.undoCount,
            seed: wonState.seed,
          });
          saveStats(updated);
          return updated;
        });
      }
      setScreen('gameover');
    },
    [clearHint, haptic, dailyStore, todayDaily.dateKey]
  );

  // Auto-complete cascade loop
  useEffect(() => {
    if (!autoCompleting || screen !== 'playing') return;
    const timer = window.setTimeout(() => {
      captureBoardRects();
      setGame((prev) => {
        const step = stepAutoComplete(prev);
        if (!step.moved) {
          setAutoCompleting(false);
          return prev;
        }
        const rank = step.state.foundations.reduce((max, f) => Math.max(max, f.length), 1);
        soundFX.playFoundation(rank);
        haptic('foundation');
        if (step.state.won) {
          window.setTimeout(() => handleVictory(step.state), 180);
        }
        return step.state;
      });
    }, 95);
    return () => window.clearTimeout(timer);
  }, [autoCompleting, game, screen, handleVictory, captureBoardRects, haptic]);

  const startNewGame = useCallback(
    (drawOverride?: DrawCount) => {
      if (game.moves > 0 && !game.won && recordedWinSeedRef.current !== game.seed) {
        setStats((prev) => {
          const updated = recordAbandonedGame(prev, game.drawCount);
          saveStats(updated);
          return updated;
        });
      }
      recordedWinSeedRef.current = null;
      hasRecordedCurrentWinRef.current = false;
      const targetDraw = drawOverride ?? preferredDraw;
      const fresh = dealWinnableGame(targetDraw, game.seed);
      clearSavedGame();
      prevRectsRef.current = null;
      setGame(fresh);
      setSelected(null);
      clearHint();
      setAutoCompleting(false);
      setVictorySnapshot(null);
      setConfirmNewOpen(false);
      setScreen('playing');
      soundFX.playRecycle();
      haptic('recycle');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [game.moves, game.won, game.seed, game.drawCount, preferredDraw, clearHint, haptic]
  );

  const handleStartDailyChallenge = useCallback(
    (targetDateKey?: string) => {
      if (screen === 'playing' && game.moves > 0 && !game.won && !hasRecordedCurrentWinRef.current) {
        setStats((prev) => {
          const updated = recordAbandonedGame(prev, game.drawCount);
          saveStats(updated);
          return updated;
        });
      }
      recordedWinSeedRef.current = null;
      hasRecordedCurrentWinRef.current = false;
      const info = getDailyChallengeInfo(targetDateKey ?? todayDaily.dateKey);
      const fresh: SolitaireState = {
        ...dealGame(DAILY_DRAW_COUNT, info.seed),
        dailyChallengeDate: info.dateKey,
      };
      clearSavedGame();
      prevRectsRef.current = null;
      setPreferredDraw(DAILY_DRAW_COUNT);
      setGame(fresh);
      setSelected(null);
      clearHint();
      setAutoCompleting(false);
      setVictorySnapshot(null);
      setDailyModalOpen(false);
      setStatsModalOpen(false);
      setConfirmNewOpen(false);
      setScreen('playing');
      soundFX.playRecycle();
      haptic('recycle');
      showToast(`Desafio Diário ${info.badgeDate} · ${info.code}`);
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [screen, game.moves, game.won, game.drawCount, todayDaily.dateKey, clearHint, showToast, haptic]
  );

  const handleReplayFromHistory = useCallback(
    (seed: number, drawCount: DrawCount) => {
      if (screen === 'playing' && game.moves > 0 && !game.won && recordedWinSeedRef.current !== game.seed) {
        setStats((prev) => {
          const updated = recordAbandonedGame(prev, game.drawCount);
          saveStats(updated);
          return updated;
        });
      }
      recordedWinSeedRef.current = null;
      hasRecordedCurrentWinRef.current = false;
      prevRectsRef.current = null;
      const replay = dealGame(drawCount, seed);
      clearSavedGame();
      setPreferredDraw(drawCount);
      setGame(replay);
      setSelected(null);
      clearHint();
      setAutoCompleting(false);
      setVictorySnapshot(null);
      setStatsModalOpen(false);
      setScreen('playing');
      soundFX.playRecycle();
      haptic('recycle');
      showToast('Partida do histórico carregada');
    },
    [screen, game.moves, game.won, game.seed, game.drawCount, clearHint, showToast, haptic]
  );

  const continueSavedGame = useCallback(() => {
    setSelected(null);
    clearHint();
    setScreen('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, [clearHint]);

  const handleRestartSameDeal = useCallback(() => {
    hasRecordedCurrentWinRef.current = false;
    captureBoardRects();
    setGame((prev) => restartSameDeal(prev));
    setSelected(null);
    clearHint();
    setAutoCompleting(false);
    setVictorySnapshot(null);
    setScreen('playing');
    soundFX.playRecycle();
    haptic('recycle');
    showToast('Partida reiniciada');
  }, [captureBoardRects, clearHint, showToast, haptic]);

  const handleDraw = useCallback(() => {
    if (screen !== 'playing' || autoCompleting) return;
    setSelected(null);
    clearHint();
    captureBoardRects();
    setGame((prev) => {
      const res = drawFromStock(prev);
      if (res.action === 'draw') {
        soundFX.playDraw();
        haptic('draw');
      } else if (res.action === 'recycle') {
        soundFX.playRecycle();
        haptic('recycle');
      } else {
        soundFX.playInvalid();
        haptic('invalid');
      }
      return res.state;
    });
  }, [screen, autoCompleting, clearHint, captureBoardRects, haptic]);

  const executeMove = useCallback(
    (source: PileLocation, cardIndex: number, destination: PileLocation): boolean => {
      const movedCardId =
        source.zone === 'waste'
          ? game.waste[cardIndex]?.id
          : source.zone === 'foundation'
            ? game.foundations[source.index]?.[cardIndex]?.id
            : source.zone === 'tableau'
              ? game.tableau[source.index]?.[cardIndex]?.id
              : undefined;

      const res = moveCards(game, source, cardIndex, destination);
      if (!res.moved) return false;

      captureBoardRects();
      setGame(res.state);
      setSelected(null);

      // Auto-advance multi-step strategy hint when the user plays the active step
      const activeStep = strategyHint?.steps[hintStepIdx] ?? null;
      const matchesActiveStep =
        activeStep !== null &&
        movedCardId !== undefined &&
        activeStep.cardId === movedCardId &&
        isSamePile(activeStep.source, source) &&
        (isSamePile(activeStep.destination, destination) ||
          (activeStep.toFoundation && destination.zone === 'foundation'));

      if (
        matchesActiveStep &&
        strategyHint &&
        !res.state.won &&
        hintStepIdx + 1 < strategyHint.steps.length
      ) {
        setHintStepIdx((i) => i + 1);
        if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = window.setTimeout(() => {
          setStrategyHint(null);
          setHintStepIdx(0);
        }, 15000);
      } else {
        clearHint();
      }

      if (res.toFoundation) {
        const topRank =
          destination.zone === 'foundation'
            ? res.state.foundations[destination.index].length
            : 1;
        soundFX.playFoundation(topRank);
        haptic('foundation');
      } else if (res.flipped) {
        soundFX.playMove();
        haptic('move');
        window.setTimeout(() => {
          soundFX.playFlip();
          haptic('flip');
        }, 60);
      } else {
        soundFX.playMove();
        haptic('move');
      }
      if (res.state.won) {
        window.setTimeout(() => handleVictory(res.state), 180);
      }
      return true;
    },
    [game, strategyHint, hintStepIdx, captureBoardRects, clearHint, handleVictory, haptic]
  );

  const handleUndo = useCallback(() => {
    if (autoCompleting) {
      setAutoCompleting(false);
    }
    if (game.history.length === 0) return;
    setSelected(null);
    clearHint();
    captureBoardRects();
    setGame((prev) => undoMove(prev));
    if (screen === 'gameover') setScreen('playing');
    soundFX.playUndo();
    haptic('undo');
  }, [autoCompleting, game.history.length, clearHint, captureBoardRects, screen, haptic]);

  const handleHint = useCallback(() => {
    if (screen !== 'playing' || autoCompleting) return;
    setSelected(null);

    let nextHint: StrategyHintResult | null = null;
    if (theme.strategyHintsEnabled) {
      nextHint = findStrategyHint(game);
    } else {
      const basic = findHint(game);
      if (basic) {
        const isStock = basic.source.zone === 'stock';
        const cardId =
          basic.source.zone === 'waste'
            ? (game.waste[basic.cardIndex]?.id ?? 'waste-top')
            : basic.source.zone === 'foundation'
              ? (game.foundations[basic.source.index]?.[basic.cardIndex]?.id ?? 'f')
              : basic.source.zone === 'tableau'
                ? (game.tableau[basic.source.index]?.[basic.cardIndex]?.id ?? 't')
                : 'stock-pile';
        nextHint = {
          ...basic,
          kind: isStock ? 'stock' : 'single',
          headline: isStock ? 'Próximo passo' : 'Jogada sugerida',
          scoreGain: 0,
          steps: [
            {
              source: basic.source,
              cardIndex: basic.cardIndex,
              cardId,
              destination: basic.destination,
              description: basic.description,
              toFoundation: basic.destination.zone === 'foundation',
              flipped: false,
            },
          ],
        };
      }
    }

    if (!nextHint) {
      clearHint();
      soundFX.playInvalid();
      haptic('invalid');
      showToast('Nenhuma jogada disponível no momento');
      return;
    }

    setStrategyHint(nextHint);
    setHintStepIdx(0);
    soundFX.playHint();
    haptic('hint');
    if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);

    if (nextHint.steps.length > 1) {
      setToastMsg(null);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      hintTimerRef.current = window.setTimeout(() => {
        setStrategyHint(null);
        setHintStepIdx(0);
      }, 15000);
    } else {
      showToast(nextHint.steps[0]?.description ?? nextHint.description, 3200);
      hintTimerRef.current = window.setTimeout(() => {
        setStrategyHint(null);
        setHintStepIdx(0);
      }, 3500);
    }
  }, [screen, autoCompleting, theme.strategyHintsEnabled, game, clearHint, showToast, haptic]);

  const handleRequestNewGame = useCallback(() => {
    if (screen === 'playing' && game.moves > 0 && !game.won) {
      setConfirmNewOpen(true);
    } else {
      startNewGame();
    }
  }, [screen, game.moves, game.won, startNewGame]);

  const handleUpdateTheme = useCallback((patch: Partial<ThemeConfig>) => {
    setTheme((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleChangeDrawCount = useCallback(
    (count: DrawCount) => {
      setPreferredDraw(count);
      if (count !== game.drawCount) {
        if (screen === 'playing' && game.moves > 0) {
          if (!game.won && recordedWinSeedRef.current !== game.seed) {
            setStats((prev) => {
              const updated = recordAbandonedGame(prev, game.drawCount);
              saveStats(updated);
              return updated;
            });
          }
          recordedWinSeedRef.current = null;
          prevRectsRef.current = null;
          const fresh = dealWinnableGame(count, game.seed);
          setGame(fresh);
          setSelected(null);
          clearHint();
          showToast(`Nova partida: comprar ${count}`);
        } else {
          setGame((prev) => ({ ...prev, drawCount: count }));
        }
      }
    },
    [game.drawCount, game.moves, game.won, game.seed, screen, clearHint, showToast]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (screen === 'title') {
        if (confirmResetStatsOpen) {
          if (e.key === 'Escape') setConfirmResetStatsOpen(false);
          return;
        }
        if (statsModalOpen) {
          if (e.key === 'Escape') setStatsModalOpen(false);
          return;
        }
        if (themeModalOpen) {
          if (e.key === 'Escape') setThemeModalOpen(false);
          return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (savedAtBoot && !savedAtBoot.won && savedAtBoot.moves > 0) {
            continueSavedGame();
          } else {
            startNewGame();
          }
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (confirmResetStatsOpen) {
          setConfirmResetStatsOpen(false);
        } else if (statsModalOpen) {
          setStatsModalOpen(false);
        } else if (themeModalOpen) {
          setThemeModalOpen(false);
        } else if (confirmNewOpen) {
          setConfirmNewOpen(false);
        } else if (screen === 'playing') {
          setScreen('paused');
        } else if (screen === 'paused') {
          setScreen('playing');
        }
        return;
      }

      if (themeModalOpen || statsModalOpen || confirmNewOpen || confirmResetStatsOpen) return;

      if ((e.key === 'p' || e.key === 'P') && (screen === 'playing' || screen === 'paused')) {
        e.preventDefault();
        setScreen((prev) => (prev === 'playing' ? 'paused' : 'playing'));
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        setTheme((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
        return;
      }

      if (screen === 'playing') {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          handleUndo();
        } else if (!e.metaKey && !e.ctrlKey && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          handleUndo();
        } else if (e.key.toLowerCase() === 'h') {
          e.preventDefault();
          handleHint();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    themeModalOpen,
    statsModalOpen,
    confirmNewOpen,
    confirmResetStatsOpen,
    savedAtBoot,
    continueSavedGame,
    startNewGame,
    handleUndo,
    handleHint,
  ]);

  // Helper: find best drop pile under pointer coordinates
  const findDropTarget = useCallback(
    (clientX: number, clientY: number, movingCards: Card[], source: PileLocation): PileLocation | null => {
      const root = boardRef.current;
      if (!root) return null;

      const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-drop-zone]'));
      let bestTarget: PileLocation | null = null;
      let bestScore = -1;

      for (const el of targets) {
        const zoneStr = el.dataset.dropZone;
        if (!zoneStr) continue;
        const [zone, idxStr] = zoneStr.split('-');
        const idx = Number.parseInt(idxStr, 10);
        const dest: PileLocation =
          zone === 'foundation'
            ? { zone: 'foundation', index: idx }
            : { zone: 'tableau', index: idx };

        if (isSamePile(source, dest)) continue;

        if (dest.zone === 'foundation') {
          if (movingCards.length !== 1) continue;
          if (!canPlaceOnFoundation(movingCards[0], game.foundations[dest.index])) continue;
        } else if (dest.zone === 'tableau') {
          if (!canPlaceOnTableau(movingCards[0], game.tableau[dest.index])) continue;
        }

        const rect = el.getBoundingClientRect();
        const padX = 14;
        const padTop = 18;
        const padBottom = dest.zone === 'tableau' ? 90 : 28;
        const inside =
          clientX >= rect.left - padX &&
          clientX <= rect.right + padX &&
          clientY >= rect.top - padTop &&
          clientY <= rect.bottom + padBottom;

        if (inside) {
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + Math.min(rect.height / 2, 48);
          const dist = Math.hypot(clientX - cx, clientY - cy);
          const score = 1000 - dist + (dest.zone === 'foundation' ? 35 : 0);
          if (score > bestScore) {
            bestScore = score;
            bestTarget = dest;
          }
        }
      }

      return bestTarget;
    },
    [game.foundations, game.tableau]
  );

  // Unified pointer tap / drag handler for face-up cards
  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    source: PileLocation,
    cardIndex: number,
    cards: Card[]
  ) => {
    if (screen !== 'playing' || autoCompleting) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();

    const rect = e.currentTarget.getBoundingClientRect();
    const dragInfo: ActiveDrag = {
      source,
      cardIndex,
      cards,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      cardWidth: rect.width,
      isDragging: false,
    };

    dragStateRef.current = dragInfo;
    e.currentTarget.setPointerCapture?.(e.pointerId);

    const onMove = (moveEvent: PointerEvent) => {
      const current = dragStateRef.current;
      if (!current || moveEvent.pointerId !== current.pointerId) return;
      const dist = Math.hypot(moveEvent.clientX - current.startX, moveEvent.clientY - current.startY);
      if (!current.isDragging && dist > 6) {
        current.isDragging = true;
        setDraggingKey({
          source: current.source,
          cardIndex: current.cardIndex,
          cards: current.cards,
          width: current.cardWidth,
        });
      }
      if (current.isDragging && dragOverlayRef.current) {
        const tx = moveEvent.clientX - current.offsetX;
        const ty = moveEvent.clientY - current.offsetY;
        dragOverlayRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };

    const onUp = (upEvent: PointerEvent) => {
      cleanup();
      const current = dragStateRef.current;
      dragStateRef.current = null;
      if (!current) return;

      if (current.isDragging) {
        setDraggingKey(null);
        const dropTarget = findDropTarget(upEvent.clientX, upEvent.clientY, current.cards, current.source);
        if (dropTarget) {
          executeMove(current.source, current.cardIndex, dropTarget);
        }
        return;
      }

      // It was a clean TAP / CLICK
      handleCardTap(current.source, current.cardIndex);
    };

    const onCancel = () => {
      cleanup();
      dragStateRef.current = null;
      setDraggingKey(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  const handleCardTap = (source: PileLocation, cardIndex: number) => {
    if (screen !== 'playing' || autoCompleting) return;

    // 1. If a card is already selected, try placing it onto this card's pile
    if (selected) {
      if (isSamePile(selected.source, source) && selected.cardIndex === cardIndex) {
        setSelected(null);
        return;
      }
      if (source.zone === 'tableau' || source.zone === 'foundation') {
        const moved = executeMove(selected.source, selected.cardIndex, source);
        if (moved) return;
      }
    }

    // 2. Smart single-tap auto move
    const autoDest = findAutoDestination(game, source, cardIndex);
    if (autoDest) {
      executeMove(source, cardIndex, autoDest);
      return;
    }

    // 3. Otherwise select so user can tap an empty pile or alternate destination
    setSelected({ source, cardIndex });
    soundFX.playInvalid();
    haptic('invalid');
  };

  const handleEmptyPileClick = (destination: PileLocation) => {
    if (screen !== 'playing' || autoCompleting) return;
    if (!selected) return;
    const moved = executeMove(selected.source, selected.cardIndex, destination);
    if (!moved) {
      setSelected(null);
      soundFX.playInvalid();
      haptic('invalid');
    }
  };

  const autoCompleteReady = canAutoComplete(game) && theme.autoCompleteEnabled;
  const canUndo = game.history.length > 0;
  const estimatedCardHeight = cardWidth * 1.4;

  const isSourceDragged = (source: PileLocation, index: number): boolean => {
    if (!draggingKey) return false;
    if (!isSamePile(draggingKey.source, source)) return false;
    if (source.zone === 'tableau') return index >= draggingKey.cardIndex;
    return index === draggingKey.cardIndex;
  };

  const isSelectedCard = (source: PileLocation, index: number): boolean => {
    if (!selected) return false;
    if (!isSamePile(selected.source, source)) return false;
    if (source.zone === 'tableau') return index >= selected.cardIndex;
    return index === selected.cardIndex;
  };

  const activeHintStep: StrategyStep | null = strategyHint?.steps[hintStepIdx] ?? null;
  const remainingHintSteps: StrategyStep[] = strategyHint
    ? strategyHint.steps.slice(hintStepIdx)
    : [];
  const showStrategyBanner = Boolean(
    strategyHint && strategyHint.steps.length > 1 && screen === 'playing'
  );

  const isHintSourceCard = (source: PileLocation, index: number): boolean => {
    if (!activeHintStep) return false;
    if (!isSamePile(activeHintStep.source, source)) return false;
    if (source.zone === 'tableau') return index >= activeHintStep.cardIndex;
    return index === activeHintStep.cardIndex;
  };

  const getSourceStepBadge = (cardId: string, source: PileLocation, index: number): number | null => {
    if (!strategyHint || strategyHint.steps.length <= 1) return null;
    for (let i = 0; i < remainingHintSteps.length; i++) {
      const step = remainingHintSteps[i];
      if (i === 0) {
        if (isSamePile(step.source, source) && index === step.cardIndex) return 1;
      } else if (step.cardId === cardId) {
        return i + 1;
      }
    }
    return null;
  };

  const isUpcomingSourceCard = (cardId: string, source: PileLocation, index: number): boolean => {
    const badge = getSourceStepBadge(cardId, source, index);
    return badge !== null && badge >= 2;
  };

  const isHintDestPile = (dest: PileLocation): boolean => {
    return Boolean(activeHintStep && isSamePile(activeHintStep.destination, dest));
  };

  const getDestStepBadge = (dest: PileLocation): number | null => {
    if (!strategyHint || strategyHint.steps.length <= 1) return null;
    for (let i = 0; i < remainingHintSteps.length; i++) {
      const step = remainingHintSteps[i];
      if (isSamePile(step.destination, dest)) return i + 1;
    }
    return null;
  };

  const renderStepBadge = (stepNum: number, role: 'source' | 'dest') => {
    const isActive = stepNum === 1;
    const toneClass = isActive
      ? role === 'source'
        ? 'bg-amber-400 text-[#1a1306] ring-1 ring-amber-100/90'
        : 'bg-emerald-400 text-[#052319] ring-1 ring-emerald-100/90'
      : 'bg-sky-300 text-[#071f2e] ring-1 ring-white/80';
    const posClass =
      role === 'source'
        ? '-top-[7px] left-1/2 -translate-x-1/2'
        : 'bottom-[3px] right-[3px]';
    return (
      <span
        aria-hidden="true"
        data-hint-badge={`${role}-${stepNum}`}
        className={`absolute ${posClass} z-40 pointer-events-none w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-full text-[9px] sm:text-[10px] font-extrabold leading-none flex items-center justify-center shadow-md ${toneClass}`}
      >
        {stepNum}
      </span>
    );
  };

  // Build Stock + Waste slot JSX
  const renderStockAndWaste = () => {
    const stockEmpty = game.stock.length === 0;
    const wasteEmpty = game.waste.length === 0;
    const wasteCount = game.waste.length;
    const visibleWasteStart =
      game.drawCount === 3 ? Math.max(0, wasteCount - 3) : Math.max(0, wasteCount - 1);
    const visibleWaste = game.waste.slice(visibleWasteStart);
    const stockIsHint = Boolean(activeHintStep && activeHintStep.source.zone === 'stock');

    const stockSlot = (
      <div key="stock" data-stock-slot="true" className="relative w-full aspect-[5/7]">
        <button
          type="button"
          onClick={handleDraw}
          aria-label={
            stockEmpty
              ? wasteEmpty
                ? 'Monte vazio'
                : `Reciclar descarte para o monte (${wasteCount} cartas)`
              : `Comprar do monte (${game.stock.length} cartas restantes)`
          }
          className={`w-full h-full rounded-[6px] sm:rounded-[8px] flex items-center justify-center relative transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-amber-300 ${
            stockIsHint ? 'hint-glow' : ''
          }`}
          style={{
            backgroundColor: stockEmpty ? ink.slotBg : 'transparent',
            border: stockEmpty ? `1.5px dashed ${ink.slotBorder}` : 'none',
          }}
        >
          {stockEmpty ? (
            wasteEmpty ? (
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: ink.slotBorder }} />
            ) : (
              <RotateCcw className="w-[38%] h-[38%]" style={{ color: ink.muted }} />
            )
          ) : (
            <>
              {game.stock.length > 1 && (
                <div className="absolute inset-0 translate-y-[2px] opacity-80 pointer-events-none">
                  <CardBackArt theme={theme} />
                </div>
              )}
              <div className="absolute inset-0">
                <CardBackArt theme={theme} />
              </div>
              <span
                className="absolute bottom-1 right-1 z-10 text-[10px] sm:text-[11px] font-bold px-1.5 py-[1px] rounded bg-black/62 text-white tabular-nums leading-tight pointer-events-none"
              >
                {game.stock.length}
              </span>
            </>
          )}
        </button>
      </div>
    );

    const wasteSlot = (
      <div key="waste" className="relative w-full aspect-[5/7]" data-waste-pile="true">
        {wasteEmpty ? (
          <div
            className="w-full h-full rounded-[6px] sm:rounded-[8px] border-[1.5px] border-dashed"
            style={{ backgroundColor: ink.slotBg, borderColor: ink.slotBorder }}
            aria-label="Descarte vazio"
          />
        ) : (
          visibleWaste.map((card, localIdx) => {
            const realIndex = visibleWasteStart + localIdx;
            const isTop = realIndex === wasteCount - 1;
            const fanOffsetPct =
              game.drawCount === 3
                ? theme.leftHanded
                  ? -(visibleWaste.length - 1 - localIdx) * 34
                  : localIdx * 34
                : 0;
            const dragged = isSourceDragged({ zone: 'waste' }, realIndex);

            if (!isTop) {
              return (
                <div
                  key={card.id}
                  data-card-id={card.id}
                  data-face-up={card.faceUp ? '1' : '0'}
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    transform: `translateX(${fanOffsetPct}%)`,
                    zIndex: localIdx + 1,
                  }}
                >
                  <PlayingCard card={card} theme={theme} compact largeIndex={theme.largeIndex} />
                </div>
              );
            }

            const wasteStepBadge = getSourceStepBadge(card.id, { zone: 'waste' }, realIndex);
            const wasteUpcoming = isUpcomingSourceCard(card.id, { zone: 'waste' }, realIndex);

            return (
              <button
                key={card.id}
                data-card-id={card.id}
                data-face-up={card.faceUp ? '1' : '0'}
                type="button"
                onPointerDown={(e) => handleCardPointerDown(e, { zone: 'waste' }, realIndex, [card])}
                onClick={(e) => {
                  if (e.detail === 0) handleCardTap({ zone: 'waste' }, realIndex);
                  else e.preventDefault();
                }}
                aria-label={`Descarte: ${RANK_LABELS[card.rank]} de ${SUIT_NAMES_PT[card.suit]}`}
                className={`absolute inset-0 w-full h-full touch-none focus-visible:outline-2 focus-visible:outline-amber-300 rounded-[6px] sm:rounded-[8px] ${
                  dragged ? 'opacity-25' : ''
                } ${wasteUpcoming ? 'hint-next-glow' : ''}`}
                style={{
                  transform: `translateX(${fanOffsetPct}%)`,
                  zIndex: localIdx + 2,
                }}
              >
                <PlayingCard
                  card={card}
                  theme={theme}
                  isSelected={isSelectedCard({ zone: 'waste' }, realIndex)}
                  isHintSource={isHintSourceCard({ zone: 'waste' }, realIndex)}
                  compact
                  largeIndex={theme.largeIndex}
                />
                {wasteStepBadge !== null && renderStepBadge(wasteStepBadge, 'source')}
              </button>
            );
          })
        )}
      </div>
    );

    return theme.leftHanded ? [wasteSlot, stockSlot] : [stockSlot, wasteSlot];
  };

  // Build 4 Foundation slots
  const renderFoundations = () =>
    game.foundations.map((pile, fIdx) => {
      const dest: PileLocation = { zone: 'foundation', index: fIdx };
      const topCard = pile[pile.length - 1];
      const hintDest = isHintDestPile(dest);
      const dragged = topCard ? isSourceDragged(dest, pile.length - 1) : false;

      const isTopDestHint = pile.length > 0 && hintDest;

      const destStepBadge = getDestStepBadge(dest);
      const isUpcomingEmptyDest = pile.length === 0 && destStepBadge !== null && destStepBadge >= 2;
      const isUpcomingOccupiedDest = pile.length > 0 && destStepBadge !== null && destStepBadge >= 2;

      return (
        <div
          key={`foundation-${fIdx}`}
          data-drop-zone={`foundation-${fIdx}`}
          className="relative w-full aspect-[5/7] rounded-[6px] sm:rounded-[8px]"
        >
          {pile.length === 0 ? (
            <button
              type="button"
              onClick={() => handleEmptyPileClick(dest)}
              aria-label={`Fundação ${fIdx + 1} vazia`}
              className={`relative w-full h-full rounded-[6px] sm:rounded-[8px] border-[1.5px] border-dashed flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-amber-300 ${
                hintDest ? 'hint-dest-glow' : isUpcomingEmptyDest ? 'hint-next-glow' : ''
              }`}
              style={{
                backgroundColor: ink.slotBg,
                borderColor: hintDest
                  ? '#34D399'
                  : isUpcomingEmptyDest
                    ? 'rgba(125,211,252,0.85)'
                    : ink.slotBorder,
              }}
            >
              <span className="w-[42%] max-w-[26px] aspect-square opacity-28">
                <SuitIcon suit={FOUNDATION_SUIT_HINTS[fIdx]} color={ink.text} />
              </span>
              {destStepBadge !== null && renderStepBadge(destStepBadge, 'dest')}
            </button>
          ) : (
            <button
              type="button"
              data-card-id={topCard.id}
              data-face-up={topCard.faceUp ? '1' : '0'}
              onPointerDown={(e) => handleCardPointerDown(e, dest, pile.length - 1, [topCard])}
              onClick={(e) => {
                if (e.detail === 0) handleCardTap(dest, pile.length - 1);
                else e.preventDefault();
              }}
              aria-label={`Fundação ${fIdx + 1}: ${RANK_LABELS[topCard.rank]} de ${SUIT_NAMES_PT[topCard.suit]}`}
              className={`relative w-full h-full touch-none rounded-[6px] sm:rounded-[8px] focus-visible:outline-2 focus-visible:outline-amber-300 ${
                dragged ? 'opacity-25' : ''
              } ${isUpcomingOccupiedDest && !hintDest ? 'hint-next-glow' : ''}`}
            >
              <PlayingCard
                card={topCard}
                theme={theme}
                isSelected={isSelectedCard(dest, pile.length - 1)}
                isHintSource={isHintSourceCard(dest, pile.length - 1)}
                isHintDest={isTopDestHint}
                compact
                largeIndex={theme.largeIndex}
              />
              {destStepBadge !== null && renderStepBadge(destStepBadge, 'dest')}
            </button>
          )}
        </div>
      );
    });

  // Dynamic card spacing inside a tableau column so tall stacks remain readable on mobile
  const computeTableauOffsets = (col: Card[]): number[] => {
    const offsets: number[] = [];
    if (col.length === 0) return offsets;

    const faceDownCount = col.slice(0, -1).filter((c) => !c.faceUp).length;
    const faceUpCount = Math.max(0, col.length - 1 - faceDownCount);

    const maxStackSpace = Math.max(120, tableauHeight - estimatedCardHeight - 18);
    let fdGap = cardWidth >= 66 ? 12 : 9;
    let fuGap = cardWidth >= 66 ? (theme.largeIndex ? 34 : 29) : theme.largeIndex ? 29 : 25;

    const needed = faceDownCount * fdGap + faceUpCount * fuGap;
    if (needed > maxStackSpace && needed > 0) {
      const ratio = maxStackSpace / needed;
      fdGap = Math.max(4, fdGap * ratio);
      fuGap = Math.max(16, fuGap * ratio);
    }

    let y = 0;
    for (let i = 0; i < col.length; i++) {
      offsets.push(y);
      y += col[i].faceUp ? fuGap : fdGap;
    }
    return offsets;
  };

  return (
    <div
      className="h-[100dvh] w-full flex flex-col overflow-hidden felt-texture wood-frame-edge relative"
      style={{ backgroundColor: feltHex, color: ink.text }}
    >
      {/* Top compact HUD bar (48px) */}
      <header
        className="w-full shrink-0 pt-safe z-20"
        style={{ backgroundColor: ink.surface, borderBottom: `1px solid ${ink.border}` }}
      >
        <div className="max-w-[780px] mx-auto h-12 px-2.5 sm:px-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 sm:gap-6 min-w-0">
            <div className="flex flex-col leading-none">
              <span className="text-[10px] font-medium" style={{ color: ink.muted }}>
                Pontos
              </span>
              <span className="text-[15px] sm:text-base font-bold tabular-nums">{game.score}</span>
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-[10px] font-medium" style={{ color: ink.muted }}>
                Jogadas
              </span>
              <span className="text-[15px] sm:text-base font-bold tabular-nums">{game.moves}</span>
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-[10px] font-medium" style={{ color: ink.muted }}>
                {game.dailyChallengeDate ? `Desafio ${formatDailyBadgePt(game.dailyChallengeDate)}` : 'Tempo'}
              </span>
              <span className="text-[15px] sm:text-base font-bold tabular-nums">
                {formatTime(game.elapsedSeconds)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setDailyModalOpen(true)}
              aria-label="Abrir Desafio Diário"
              className={`relative min-w-[40px] sm:min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-amber-300 ${
                game.dailyChallengeDate ? 'text-amber-300' : ''
              }`}
            >
              <CalendarDays className="w-[18px] h-[18px]" />
              {todayBestAttempt === null && (
                <span
                  aria-hidden="true"
                  className="absolute top-2.5 right-2.5 w-1.5 h-1.5 rounded-full bg-amber-400"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => setStatsModalOpen(true)}
              aria-label="Abrir estatísticas e histórico"
              className="min-w-[40px] sm:min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <BarChart3 className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setTheme((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
              aria-label={theme.soundEnabled ? 'Desativar som' : 'Ativar som'}
              className="min-w-[40px] sm:min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              {theme.soundEnabled ? <Volume2 className="w-[18px] h-[18px]" /> : <VolumeX className="w-[18px] h-[18px] opacity-65" />}
            </button>
            <button
              type="button"
              onClick={() => setScreen('paused')}
              aria-label="Pausar jogo"
              className="min-w-[40px] sm:min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <Pause className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Playfield */}
      <main
        ref={boardRef}
        data-game-seed={game.seed}
        className="flex-1 w-full max-w-[780px] mx-auto px-1.5 sm:px-5 pt-2.5 sm:pt-4 pb-1 flex flex-col min-h-0 relative"
      >
        {/* Top Row: Stock + Waste + Spacer + 4 Foundations */}
        <div
          className="grid grid-cols-7 gap-1 sm:gap-2.5 shrink-0 mb-3 sm:mb-5"
          aria-label="Área superior: monte, descarte e fundações"
        >
          {theme.leftHanded ? (
            <>
              {renderFoundations()}
              <div className="w-full" aria-hidden="true" />
              {renderStockAndWaste()}
            </>
          ) : (
            <>
              {renderStockAndWaste()}
              <div className="w-full" aria-hidden="true" />
              {renderFoundations()}
            </>
          )}
        </div>

        {/* 7 Tableau Columns */}
        <div
          ref={tableauAreaRef}
          className="grid grid-cols-7 gap-1 sm:gap-2.5 flex-1 min-h-0 relative"
          aria-label="Colunas da mesa"
        >
          {game.tableau.map((col, colIdx) => {
            const dest: PileLocation = { zone: 'tableau', index: colIdx };
            const offsets = computeTableauOffsets(col);
            const hintDest = isHintDestPile(dest);

            const destStepBadge = getDestStepBadge(dest);
            const isUpcomingEmptyDest = col.length === 0 && destStepBadge !== null && destStepBadge >= 2;

            return (
              <div
                key={`tableau-${colIdx}`}
                data-drop-zone={`tableau-${colIdx}`}
                data-column-count={col.length}
                className="relative h-full min-w-0"
              >
                {col.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => handleEmptyPileClick(dest)}
                    aria-label={`Coluna ${colIdx + 1} vazia`}
                    className={`relative w-full aspect-[5/7] rounded-[6px] sm:rounded-[8px] border-[1.5px] border-dashed flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-amber-300 ${
                      hintDest ? 'hint-dest-glow' : isUpcomingEmptyDest ? 'hint-next-glow' : ''
                    }`}
                    style={{
                      backgroundColor: ink.slotBg,
                      borderColor: hintDest
                        ? '#34D399'
                        : isUpcomingEmptyDest
                          ? 'rgba(125,211,252,0.85)'
                          : ink.slotBorder,
                    }}
                  >
                    <span className="text-[11px] font-bold opacity-35" style={{ color: ink.text }}>
                      K
                    </span>
                    {destStepBadge !== null && renderStepBadge(destStepBadge, 'dest')}
                  </button>
                ) : (
                  col.map((card, cardIdx) => {
                    const y = offsets[cardIdx];
                    const dragged = isSourceDragged(dest, cardIdx);
                    const subStack = col.slice(cardIdx);
                    const isTopCardDestHint = hintDest && cardIdx === col.length - 1;
                    const srcStepBadge = card.faceUp
                      ? getSourceStepBadge(card.id, dest, cardIdx)
                      : null;
                    const upcomingSrc =
                      card.faceUp && isUpcomingSourceCard(card.id, dest, cardIdx);
                    const showTopDestBadge =
                      cardIdx === col.length - 1 && destStepBadge === 1;

                    if (!card.faceUp) {
                      return (
                        <div
                          key={card.id}
                          data-card-id={card.id}
                          data-face-up="0"
                          className="absolute inset-x-0 pointer-events-none"
                          style={{ top: y, zIndex: cardIdx + 1 }}
                        >
                          <PlayingCard card={card} theme={theme} compact largeIndex={theme.largeIndex} />
                        </div>
                      );
                    }

                    return (
                      <button
                        key={card.id}
                        data-card-id={card.id}
                        data-face-up="1"
                        type="button"
                        onPointerDown={(e) => handleCardPointerDown(e, dest, cardIdx, subStack)}
                        onClick={(e) => {
                          if (e.detail === 0) handleCardTap(dest, cardIdx);
                          else e.preventDefault();
                        }}
                        aria-label={`Coluna ${colIdx + 1}: ${RANK_LABELS[card.rank]} de ${SUIT_NAMES_PT[card.suit]}`}
                        className={`absolute inset-x-0 w-full touch-none rounded-[6px] sm:rounded-[8px] focus-visible:outline-2 focus-visible:outline-amber-300 ${
                          dragged ? 'opacity-20' : ''
                        } ${upcomingSrc && !isHintSourceCard(dest, cardIdx) ? 'hint-next-glow' : ''}`}
                        style={{ top: y, zIndex: cardIdx + 1 }}
                      >
                        <PlayingCard
                          card={card}
                          theme={theme}
                          isSelected={isSelectedCard(dest, cardIdx)}
                          isHintSource={isHintSourceCard(dest, cardIdx)}
                          isHintDest={isTopCardDestHint}
                          compact
                          largeIndex={theme.largeIndex}
                        />
                        {srcStepBadge !== null && renderStepBadge(srcStepBadge, 'source')}
                        {showTopDestBadge && renderStepBadge(1, 'dest')}
                      </button>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>

        {/* Multi-step advanced strategy hint banner */}
        {showStrategyBanner && strategyHint && (
          <aside
            role="status"
            aria-live="polite"
            data-strategy-banner="true"
            className="absolute bottom-2 inset-x-2 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:min-w-[340px] sm:max-w-[500px] z-30 rounded-2xl bg-[#0e1714]/94 border border-amber-300/35 px-3 py-2 shadow-2xl animate-pop-in"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {strategyHint.kind === 'foundation-chain' ? (
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                ) : (
                  <Lightbulb className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                )}
                <span className="text-xs font-bold text-amber-200 truncate">
                  {strategyHint.headline}
                </span>
              </div>
              <button
                type="button"
                onClick={clearHint}
                aria-label="Fechar dica estratégica"
                className="w-8 h-8 -my-1 -mr-1.5 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="flex flex-col gap-1 mt-1.5">
              {strategyHint.steps.map((step, idx) => {
                const isDone = idx < hintStepIdx;
                const isCurrent = idx === hintStepIdx;
                const displayNum = isDone ? idx + 1 : idx - hintStepIdx + 1;
                return (
                  <li
                    key={`${step.cardId}-${idx}`}
                    data-strategy-step={isCurrent ? 'active' : isDone ? 'done' : 'upcoming'}
                    className={`flex items-center gap-2 text-[11px] leading-snug rounded-lg px-1.5 py-0.5 transition-colors ${
                      isCurrent
                        ? 'bg-amber-400/14 text-white font-semibold'
                        : isDone
                          ? 'text-white/40 line-through'
                          : 'text-white/75'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full text-[9px] font-extrabold flex items-center justify-center shrink-0 ${
                        isDone
                          ? 'bg-emerald-400/25 text-emerald-300'
                          : isCurrent
                            ? 'bg-amber-400 text-[#1a1306]'
                            : 'bg-sky-300/85 text-[#071f2e]'
                      }`}
                    >
                      {isDone ? <Check className="w-2.5 h-2.5" /> : displayNum}
                    </span>
                    <span className="truncate">{step.description}</span>
                  </li>
                );
              })}
            </ol>
          </aside>
        )}

        {/* Transient hint / toast message floating softly above bottom dock */}
        {toastMsg && !showStrategyBanner && screen === 'playing' && (
          <div
            role="status"
            aria-live="polite"
            className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 rounded-xl bg-black/78 text-amber-100 text-xs font-semibold shadow-lg whitespace-nowrap max-w-[92%] truncate pointer-events-none animate-pop-in"
          >
            {toastMsg}
          </div>
        )}
      </main>

      {/* Bottom Thumb-Zone Action Dock (<= 60px, total top+bottom < 13% on 844px mobile) */}
      <nav
        aria-label="Ações da partida"
        className="w-full shrink-0 pb-safe z-20"
        style={{ backgroundColor: ink.surface, borderTop: `1px solid ${ink.border}` }}
      >
        <div className="max-w-[780px] mx-auto h-[58px] px-1.5 sm:px-5 grid grid-cols-5 items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            aria-label={`Desfazer jogada${canUndo ? ` (${game.history.length} ${game.history.length === 1 ? 'disponível' : 'disponíveis'})` : ''}`}
            className={`min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-amber-300 ${
              canUndo ? 'hover:bg-white/10' : 'opacity-38 cursor-not-allowed'
            }`}
          >
            <Undo2 className="w-[19px] h-[19px]" />
            <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
              Desfazer
            </span>
          </button>

          <button
            type="button"
            onClick={handleHint}
            aria-label="Mostrar dica de jogada"
            className="min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <Lightbulb className="w-[19px] h-[19px]" />
            <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
              Dica
            </span>
          </button>

          {autoCompleteReady ? (
            <button
              type="button"
              onClick={() => setAutoCompleting(true)}
              aria-label="Completar partida automaticamente"
              className="min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 bg-amber-400 text-[#1A1308] hover:bg-amber-300 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-white"
            >
              <Sparkles className="w-[19px] h-[19px]" />
              <span className="text-[11px] font-bold leading-none whitespace-nowrap">
                Auto
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRestartSameDeal}
              aria-label="Reiniciar esta mesma partida"
              className="min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <RotateCcw className="w-[19px] h-[19px]" />
              <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                Reiniciar
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setThemeModalOpen(true)}
            aria-label="Personalizar tema"
            className="min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <Palette className="w-[19px] h-[19px]" />
            <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
              Temas
            </span>
          </button>

          <button
            type="button"
            onClick={handleRequestNewGame}
            aria-label="Iniciar novo jogo"
            className="min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 hover:bg-white/10 active:scale-95 transition-all focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <Plus className="w-[19px] h-[19px]" />
            <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
              Novo
            </span>
          </button>
        </div>
      </nav>

      {/* Floating 60fps Drag Overlay */}
      {draggingKey && (
        <div
          ref={dragOverlayRef}
          className="fixed top-0 left-0 z-50 pointer-events-none"
          style={{
            width: draggingKey.width,
            transform: `translate3d(${dragStateRef.current ? dragStateRef.current.startX - dragStateRef.current.offsetX : 0}px, ${dragStateRef.current ? dragStateRef.current.startY - dragStateRef.current.offsetY : 0}px, 0)`,
            willChange: 'transform',
          }}
        >
          {draggingKey.cards.map((card, idx) => (
            <div
              key={card.id}
              className="absolute inset-x-0"
              style={{
                top: idx * (cardWidth >= 66 ? (theme.largeIndex ? 32 : 27) : theme.largeIndex ? 26 : 22),
                zIndex: idx + 1,
              }}
            >
              <PlayingCard card={card} theme={theme} isDragging compact largeIndex={theme.largeIndex} />
            </div>
          ))}
        </div>
      )}

      {/* Title Screen Overlay */}
      {screen === 'title' && !themeModalOpen && !statsModalOpen && !dailyModalOpen && (
        <TitleScreen
          theme={theme}
          drawCount={preferredDraw}
          onDrawCountChange={handleChangeDrawCount}
          savedGame={savedAtBoot}
          stats={stats}
          dailyInfo={todayDaily}
          dailyBestTimeSeconds={todayBestAttempt ? todayBestAttempt.elapsedSeconds : null}
          dailyStreak={dailyStreak.currentStreak}
          onStartNew={() => startNewGame(preferredDraw)}
          onContinue={continueSavedGame}
          onOpenDaily={() => setDailyModalOpen(true)}
          onOpenThemes={() => setThemeModalOpen(true)}
        />
      )}

      {/* Pause Modal */}
      {screen === 'paused' && !themeModalOpen && !statsModalOpen && !dailyModalOpen && (
        <PauseModal
          game={game}
          theme={theme}
          onResume={() => setScreen('playing')}
          onRestartDeal={handleRestartSameDeal}
          onNewGame={() => startNewGame()}
          onGoTitle={() => setScreen('title')}
        />
      )}

      {/* Classic Victory Card Waterfall */}
      <VictoryCascade
        active={screen === 'gameover' && !themeModalOpen && !statsModalOpen && !dailyModalOpen}
        theme={theme}
      />

      {/* Victory Modal */}
      {screen === 'gameover' && victorySnapshot && !themeModalOpen && !statsModalOpen && !dailyModalOpen && (
        <VictoryModal
          snapshot={victorySnapshot}
          stats={stats}
          theme={theme}
          onPlayAgain={() => startNewGame()}
          onOpenStats={() => setStatsModalOpen(true)}
          onOpenDaily={() => setDailyModalOpen(true)}
          onCopyResult={handleCopyResult}
          onOpenThemes={() => setThemeModalOpen(true)}
        />
      )}

      {/* Daily Challenge Modal */}
      <DailyChallengeModal
        open={dailyModalOpen}
        info={todayDaily}
        store={dailyStore}
        onStartChallenge={handleStartDailyChallenge}
        onCopyResult={handleCopyResult}
        onClose={() => setDailyModalOpen(false)}
      />

      {/* Statistics & Won History Modal */}
      <StatsModal
        open={statsModalOpen}
        stats={stats}
        onReplayGame={handleReplayFromHistory}
        onOpenDaily={() => setDailyModalOpen(true)}
        onRequestReset={() => setConfirmResetStatsOpen(true)}
        onClose={() => setStatsModalOpen(false)}
      />

      {/* Theme Customizer Sheet */}
      <ThemeCustomizer
        open={themeModalOpen}
        theme={theme}
        drawCount={preferredDraw}
        onUpdateTheme={handleUpdateTheme}
        onChangeDrawCount={handleChangeDrawCount}
        onResetTheme={() => {
          setTheme({ ...DEFAULT_THEME });
          showToast('Tema clássico restaurado');
        }}
        onClose={() => setThemeModalOpen(false)}
      />

      {/* Confirm New Game Modal */}
      <ConfirmModal
        open={confirmNewOpen}
        title="Começar novo jogo?"
        message="Sua partida atual será substituída por uma nova distribuição de cartas."
        confirmLabel="Novo jogo"
        onConfirm={() => startNewGame()}
        onCancel={() => setConfirmNewOpen(false)}
      />

      {/* Confirm Reset Stats Modal */}
      <ConfirmModal
        open={confirmResetStatsOpen}
        title="Limpar estatísticas?"
        message="Todo o histórico de vitórias, recordes e taxa de vitória serão apagados."
        confirmLabel="Limpar dados"
        onConfirm={() => {
          clearStats();
          recordedWinSeedRef.current = null;
          setStats(normalizeStats(null));
          setConfirmResetStatsOpen(false);
          showToast('Estatísticas apagadas');
        }}
        onCancel={() => setConfirmResetStatsOpen(false)}
      />
    </div>
  );
}
