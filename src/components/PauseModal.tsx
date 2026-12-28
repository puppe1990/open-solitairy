import { Home, Play, RefreshCw, RotateCcw } from 'lucide-react'
import { formatTime } from '../game/rules'
import { resolveFeltColor } from '../game/themes'
import type { SolitaireState, ThemeConfig } from '../game/types'

interface PauseModalProps {
  game: SolitaireState
  theme: ThemeConfig
  onResume: () => void
  onRestartDeal: () => void
  onNewGame: () => void
  onGoTitle: () => void
}

export function PauseModal({
  game,
  theme,
  onResume,
  onRestartDeal,
  onNewGame,
  onGoTitle,
}: PauseModalProps) {
  const feltHex = resolveFeltColor(theme)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-black/55">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="w-full max-w-[340px] rounded-3xl p-6 border border-white/15 shadow-[0_24px_56px_rgba(0,0,0,0.55)] text-white text-center animate-pop-in"
        style={{
          backgroundColor: feltHex,
          backgroundImage:
            'radial-gradient(ellipse at 50% 0%, rgba(255,255,255,0.12), rgba(0,0,0,0.3))',
        }}
      >
        <h2
          id="pause-title"
          className="text-2xl font-bold mb-1"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Jogo Pausado
        </h2>
        <p className="text-xs text-white/70 mb-5 tabular-nums">
          Tempo {formatTime(game.elapsedSeconds)} · {game.moves} jogada{game.moves === 1 ? '' : 's'}{' '}
          · {game.score} pts
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[48px] rounded-xl bg-[#F5C76B] text-[#1A1308] font-bold text-[15px] flex items-center justify-center gap-2 hover:bg-[#F7D388] active:scale-[0.98] transition-all"
          >
            <Play className="w-4 h-4 fill-current" />
            Continuar
          </button>
          <button
            type="button"
            onClick={onRestartDeal}
            className="w-full min-h-[44px] rounded-xl bg-white/12 border border-white/15 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-white/18 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Reiniciar esta partida
          </button>
          <button
            type="button"
            onClick={onNewGame}
            className="w-full min-h-[44px] rounded-xl bg-white/12 border border-white/15 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-white/18 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Novo jogo
          </button>
          <button
            type="button"
            onClick={onGoTitle}
            className="w-full min-h-[44px] rounded-xl text-sm font-semibold text-white/80 hover:text-white hover:bg-white/10 flex items-center justify-center gap-2 transition-colors"
          >
            <Home className="w-4 h-4" />
            Tela inicial
          </button>
        </div>
      </div>
    </div>
  )
}
