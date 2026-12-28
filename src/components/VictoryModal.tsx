import { BarChart3, Palette, Play, Trophy } from 'lucide-react';
import { formatTime } from '../game/rules';
import { computeStatsSummary } from '../game/stats';
import { resolveFeltColor } from '../game/themes';
import type { GameStats, ThemeConfig } from '../game/types';

interface VictorySnapshot {
  score: number;
  moves: number;
  elapsedSeconds: number;
  undoCount: number;
}

interface VictoryModalProps {
  snapshot: VictorySnapshot;
  stats: GameStats;
  theme: ThemeConfig;
  onPlayAgain: () => void;
  onOpenStats: () => void;
  onOpenThemes: () => void;
}

export function VictoryModal({
  snapshot,
  stats,
  theme,
  onPlayAgain,
  onOpenStats,
  onOpenThemes,
}: VictoryModalProps) {
  const feltHex = resolveFeltColor(theme);
  const summary = computeStatsSummary(stats, 'all');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-black/30">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="victory-title"
        className="w-full max-w-[360px] rounded-3xl p-7 border border-amber-300/40 shadow-[0_24px_64px_rgba(0,0,0,0.6)] text-white text-center animate-pop-in"
        style={{
          backgroundColor: feltHex,
          backgroundImage:
            'radial-gradient(ellipse at 50% 0%, rgba(245,199,107,0.22) 0%, rgba(0,0,0,0.28) 100%)',
        }}
      >
        <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-400/20 border border-amber-300/45 flex items-center justify-center text-amber-300">
          <Trophy className="w-7 h-7" />
        </div>

        <h2
          id="victory-title"
          className="text-3xl font-bold tracking-tight mb-1 text-[#FBF7EE]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Parabéns!
        </h2>
        <p className="text-sm text-white/75 mb-6">
          Você completou a partida com sucesso.
        </p>

        {/* Mastery metrics */}
        <div className="grid grid-cols-3 gap-2 mb-6">
          <div className="rounded-xl bg-black/22 border border-white/10 py-3 px-2">
            <div className="text-[11px] text-white/60 mb-0.5">Tempo</div>
            <div className="text-lg font-bold tabular-nums">{formatTime(snapshot.elapsedSeconds)}</div>
          </div>
          <div className="rounded-xl bg-black/22 border border-white/10 py-3 px-2">
            <div className="text-[11px] text-white/60 mb-0.5">Jogadas</div>
            <div className="text-lg font-bold tabular-nums">{snapshot.moves}</div>
          </div>
          <div className="rounded-xl bg-black/22 border border-white/10 py-3 px-2">
            <div className="text-[11px] text-white/60 mb-0.5">Pontos</div>
            <div className="text-lg font-bold tabular-nums">{snapshot.score}</div>
          </div>
        </div>

        <p className="text-xs text-white/65 mb-5 tabular-nums">
          Vitórias {summary.gamesWon} · Taxa {summary.winRatePercent}% · Sequência {summary.currentStreak}
        </p>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full min-h-[48px] rounded-xl bg-[#F5C76B] text-[#1A1308] font-bold text-[15px] flex items-center justify-center gap-2 hover:bg-[#F7D388] active:scale-[0.98] transition-all"
          >
            <Play className="w-4 h-4 fill-current" />
            Jogar Novamente
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenStats}
              className="min-h-[44px] rounded-xl text-sm font-semibold text-white/85 hover:text-white hover:bg-white/10 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <BarChart3 className="w-4 h-4" />
              Estatísticas
            </button>
            <button
              type="button"
              onClick={onOpenThemes}
              className="min-h-[44px] rounded-xl text-sm font-semibold text-white/85 hover:text-white hover:bg-white/10 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Palette className="w-4 h-4" />
              Temas
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
