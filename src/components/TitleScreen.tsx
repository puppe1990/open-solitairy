import { CalendarDays, Flame, Play, Palette, RotateCcw } from 'lucide-react'
import { formatTimePadded, type DailyChallengeInfo } from '../game/daily'
import { getTableInk, resolveFeltColor } from '../game/themes'
import type { DrawCount, GameStats, SolitaireState, ThemeConfig } from '../game/types'

interface TitleScreenProps {
  theme: ThemeConfig
  drawCount: DrawCount
  onDrawCountChange: (count: DrawCount) => void
  savedGame: SolitaireState | null
  stats: GameStats
  dailyInfo: DailyChallengeInfo
  dailyBestTimeSeconds: number | null
  dailyStreak: number
  onStartNew: () => void
  onContinue: () => void
  onOpenDaily: () => void
  onOpenThemes: () => void
}

export function TitleScreen({
  theme,
  drawCount,
  onDrawCountChange,
  savedGame,
  stats,
  dailyInfo,
  dailyBestTimeSeconds,
  dailyStreak,
  onStartNew,
  onContinue,
  onOpenDaily,
  onOpenThemes,
}: TitleScreenProps) {
  const feltHex = resolveFeltColor(theme)
  const ink = getTableInk(feltHex)
  const hasSavedProgress = Boolean(savedGame && !savedGame.won && savedGame.moves > 0)
  const completedToday = dailyBestTimeSeconds !== null

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center p-6 animate-pop-in"
      style={{
        backgroundColor: 'rgba(6, 16, 11, 0.56)',
      }}
    >
      <div
        className="w-full max-w-[380px] rounded-3xl px-7 py-7 flex flex-col items-center text-center shadow-[0_24px_60px_rgba(0,0,0,0.52)] border"
        style={{
          backgroundColor: feltHex,
          borderColor: 'rgba(245, 199, 107, 0.34)',
          backgroundImage:
            'radial-gradient(ellipse at 50% 0%, rgba(255,255,255,0.11) 0%, rgba(0,0,0,0.18) 100%)',
        }}
      >
        {/* Custom inline SVG card fan crest */}
        <svg
          viewBox="0 0 120 72"
          className="w-28 h-[64px] mb-2.5 drop-shadow-[0_6px_12px_rgba(0,0,0,0.35)]"
          aria-hidden="true"
        >
          <g transform="rotate(-14 48 52)">
            <rect
              x="28"
              y="10"
              width="36"
              height="50"
              rx="5"
              fill="#F8F3E6"
              stroke="#D1C7B2"
              strokeWidth="1.5"
            />
            <path
              d="M46 25c-2.5 3.6-7.5 6.4-7.5 10.2 0 2.2 1.7 3.9 3.7 3.9 1.3 0 2.3-.6 2.9-1.5l-.5 3.8h2.8l-.5-3.8c.6.9 1.6 1.5 2.9 1.5 2 0 3.7-1.7 3.7-3.9 0-3.8-5-6.6-7.5-10.2z"
              fill="#1E293B"
            />
          </g>
          <g transform="rotate(14 72 52)">
            <rect
              x="56"
              y="10"
              width="36"
              height="50"
              rx="5"
              fill="#FFFFFF"
              stroke="#E2E8F0"
              strokeWidth="1.5"
            />
            <path
              d="M74 41.5l-1.2-1.1C68.6 36.6 66 34.2 66 31.3c0-2.4 1.9-4.3 4.3-4.3 1.4 0 2.7.6 3.7 1.7 1-1.1 2.3-1.7 3.7-1.7 2.4 0 4.3 1.9 4.3 4.3 0 2.9-2.6 5.3-6.8 9.1l-1.2 1.1z"
              fill="#C81E1E"
            />
          </g>
          <rect
            x="42"
            y="8"
            width="36"
            height="52"
            rx="5"
            fill="#FFFFFF"
            stroke="#F5C76B"
            strokeWidth="1.8"
          />
          <text
            x="48"
            y="21"
            fontSize="11"
            fontWeight="800"
            fill="#111827"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            A
          </text>
          <path d="M60 25l-7 9.5 7 9.5 7-9.5L60 25z" fill="#C81E1E" />
        </svg>

        <h1
          className="text-[clamp(1.9rem,7.8vw,2.5rem)] font-bold tracking-tight leading-[1.08] mb-1.5"
          style={{
            fontFamily: 'var(--font-display)',
            color: '#FBF7EE',
            textWrap: 'balance',
          }}
        >
          Paciência Clássica
        </h1>

        <p className="text-[13px] mb-5 tabular-nums" style={{ color: ink.muted }}>
          {stats.gamesPlayed > 0
            ? `${stats.gamesWon} vitória${stats.gamesWon === 1 ? '' : 's'} · ${Math.round((stats.gamesWon / stats.gamesPlayed) * 100)}% taxa · Recorde ${stats.bestScore}`
            : 'Klondike tradicional · Desfazer ilimitado'}
        </p>

        {/* Draw count segmented control */}
        <div
          className="w-full grid grid-cols-2 gap-1 p-1 rounded-xl mb-4 border"
          style={{
            backgroundColor: 'rgba(0, 0, 0, 0.24)',
            borderColor: 'rgba(255, 255, 255, 0.14)',
          }}
          role="group"
          aria-label="Modo de compra"
        >
          <button
            type="button"
            onClick={() => onDrawCountChange(1)}
            className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-300 ${
              drawCount === 1
                ? 'bg-[#F8F3E6] text-[#111827] shadow-sm'
                : 'text-white/80 hover:text-white'
            }`}
          >
            Comprar 1
          </button>
          <button
            type="button"
            onClick={() => onDrawCountChange(3)}
            className={`min-h-[42px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-300 ${
              drawCount === 3
                ? 'bg-[#F8F3E6] text-[#111827] shadow-sm'
                : 'text-white/80 hover:text-white'
            }`}
          >
            Comprar 3
          </button>
        </div>

        {/* Actions */}
        <div className="w-full flex flex-col gap-2">
          {hasSavedProgress && (
            <button
              type="button"
              data-start="true"
              onClick={onContinue}
              className="w-full min-h-[48px] rounded-xl bg-[#F5C76B] text-[#1A1308] font-bold text-[15px] flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(0,0,0,0.3)] active:scale-[0.98] transition-transform hover:bg-[#F7D388] focus-visible:outline-2 focus-visible:outline-white"
            >
              <Play className="w-4 h-4 fill-current" />
              Continuar Partida
            </button>
          )}

          <button
            type="button"
            data-start={hasSavedProgress ? undefined : 'true'}
            onClick={onStartNew}
            className={`w-full min-h-[48px] rounded-xl font-bold text-[15px] flex items-center justify-center gap-2 active:scale-[0.98] transition-all focus-visible:outline-2 focus-visible:outline-amber-300 ${
              hasSavedProgress
                ? 'bg-white/12 text-white border border-white/20 hover:bg-white/18'
                : 'bg-[#F5C76B] text-[#1A1308] shadow-[0_6px_18px_rgba(0,0,0,0.3)] hover:bg-[#F7D388]'
            }`}
          >
            {hasSavedProgress ? (
              <>
                <RotateCcw className="w-4 h-4" />
                Novo Jogo
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                Jogar
              </>
            )}
          </button>

          {/* Daily Challenge entry */}
          <button
            type="button"
            onClick={onOpenDaily}
            className="w-full min-h-[48px] px-3.5 rounded-xl bg-black/26 hover:bg-black/36 border border-amber-300/32 flex items-center justify-between gap-2 text-left transition-colors active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <CalendarDays className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="min-w-0">
                <span className="text-[13px] font-bold text-amber-100 block leading-tight">
                  Desafio Diário · {dailyInfo.shortDate}
                </span>
                <span className="text-[11px] text-white/62 tabular-nums block truncate leading-tight mt-0.5">
                  {completedToday
                    ? `Melhor ${formatTimePadded(dailyBestTimeSeconds)} · Ver ranking`
                    : `Semente fixa ${dailyInfo.code}`}
                </span>
              </span>
            </span>
            {dailyStreak > 0 && (
              <span className="text-[11px] font-bold text-amber-300 flex items-center gap-0.5 tabular-nums shrink-0">
                <Flame className="w-3.5 h-3.5" />
                {dailyStreak}d
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenThemes}
            className="w-full min-h-[42px] rounded-xl text-sm font-semibold text-white/85 hover:text-white hover:bg-white/10 transition-colors flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <Palette className="w-4 h-4" />
            Personalizar Tema
          </button>
        </div>

        <p className="mt-4 text-[12px] leading-snug" style={{ color: 'rgba(255,255,255,0.62)' }}>
          Toque ou arraste para mover · Z Desfazer · H Dica
        </p>
      </div>
    </div>
  )
}
