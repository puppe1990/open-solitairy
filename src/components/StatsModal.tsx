import { useMemo, useState } from 'react'
import { CalendarDays, RotateCcw, Trash2, Trophy, X } from 'lucide-react'
import { formatTime } from '../game/rules'
import { computeStatsSummary, formatWinDate } from '../game/stats'
import type { DrawCount, GameStats, StatsFilter } from '../game/types'
import { WinRateChart } from './WinRateChart'

interface StatsModalProps {
  open: boolean
  stats: GameStats
  onReplayGame: (seed: number, drawCount: DrawCount) => void
  onOpenDaily: () => void
  onRequestReset: () => void
  onClose: () => void
}

const FILTER_OPTIONS: { id: StatsFilter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 1, label: 'Comprar 1' },
  { id: 3, label: 'Comprar 3' },
]

export function StatsModal({
  open,
  stats,
  onReplayGame,
  onOpenDaily,
  onRequestReset,
  onClose,
}: StatsModalProps) {
  const [filter, setFilter] = useState<StatsFilter>('all')

  const summary = useMemo(() => computeStatsSummary(stats, filter), [stats, filter])
  const hasAnyStats = stats.gamesPlayed > 0 || stats.wonHistory.length > 0

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stats-dialog-title"
        className="w-full sm:max-w-[490px] max-h-[86dvh] bg-[#141A18] text-[#F5F7F6] rounded-t-3xl sm:rounded-3xl border border-white/12 shadow-[0_-12px_50px_rgba(0,0,0,0.58)] flex flex-col overflow-hidden animate-sheet-up"
      >
        {/* Mobile drag handle */}
        <div className="sm:hidden pt-2.5 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/22" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-3 pb-3 border-b border-white/10 shrink-0">
          <div>
            <h2
              id="stats-dialog-title"
              className="text-lg font-bold tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Estatísticas
            </h2>
            <p className="text-xs text-white/60">Desempenho geral e histórico de vitórias</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar estatísticas"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode filter tabs */}
        <div className="px-5 pt-3.5 pb-2 shrink-0">
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.06] border border-white/10"
            role="tablist"
            aria-label="Filtrar estatísticas por modo de compra"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.id
              return (
                <button
                  key={String(opt.id)}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(opt.id)}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    active
                      ? 'bg-amber-400 text-[#181207] shadow-sm'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto px-5 py-3 space-y-5 scrollbar-none">
          <button
            type="button"
            onClick={() => {
              onClose()
              onOpenDaily()
            }}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-amber-400/[0.09] hover:bg-amber-400/[0.15] border border-amber-300/24 flex items-center justify-between text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <span className="flex items-center gap-2 text-xs font-semibold text-amber-200">
              <CalendarDays className="w-4 h-4 shrink-0" />
              Desafio Diário · Ranking de hoje
            </span>
            <span className="text-[11px] font-semibold text-amber-300/90 whitespace-nowrap">
              Abrir
            </span>
          </button>

          {/* Win rate hero readout */}
          <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-4">
            <div className="flex items-end justify-between gap-3 mb-2.5">
              <div>
                <span className="text-xs text-white/60 block mb-0.5">Taxa de vitória</span>
                <span
                  className="text-4xl font-bold leading-none tabular-nums text-[#FBF7EE]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {summary.winRatePercent}%
                </span>
              </div>
              <div className="text-right text-xs text-white/70 tabular-nums leading-relaxed">
                <div>
                  {summary.gamesWon} vitória{summary.gamesWon === 1 ? '' : 's'}
                </div>
                <div>
                  {summary.losses} não concluída{summary.losses === 1 ? '' : 's'}
                </div>
              </div>
            </div>

            <div
              className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden"
              role="progressbar"
              aria-valuenow={summary.winRatePercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Taxa de vitória: ${summary.winRatePercent}%`}
            >
              <div
                className="h-full rounded-full bg-emerald-400 transition-[width] duration-300"
                style={{ width: `${summary.winRatePercent}%` }}
              />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-white/55 tabular-nums">
              <span>
                {summary.gamesPlayed} partida{summary.gamesPlayed === 1 ? '' : 's'} jogada
                {summary.gamesPlayed === 1 ? '' : 's'}
                {' · '}
                {filter === 'all' ? 'Sequência atual' : 'Sequência geral'} {summary.currentStreak}
                {' · '}Melhor {summary.bestStreak}
              </span>
              <span className="text-emerald-300/90 font-medium whitespace-nowrap">
                Melhor sem desfazer:{' '}
                <strong className="text-emerald-200 font-semibold">
                  {summary.bestNoUndoTimeSeconds !== null
                    ? formatTime(summary.bestNoUndoTimeSeconds)
                    : '—'}
                </strong>
              </span>
            </div>
          </section>

          {/* Compact stats grid */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl bg-white/[0.04] border border-white/8 p-3 flex flex-col justify-between">
              <span className="text-[11px] text-white/55 block mb-1 whitespace-nowrap">
                Recorde
              </span>
              <span className="text-lg font-bold tabular-nums leading-none">
                {summary.bestScore}
              </span>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/8 p-3 flex flex-col justify-between">
              <span className="text-[11px] text-white/55 block mb-1 whitespace-nowrap">
                Média pts
              </span>
              <span className="text-lg font-bold tabular-nums leading-none">
                {summary.averageScore !== null ? summary.averageScore : '—'}
              </span>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/8 p-3 flex flex-col justify-between">
              <span className="text-[11px] text-white/55 block mb-1 whitespace-nowrap">
                Melhor tempo
              </span>
              <span className="text-lg font-bold tabular-nums leading-none">
                {summary.bestTimeSeconds !== null ? formatTime(summary.bestTimeSeconds) : '—'}
              </span>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/8 p-3 flex flex-col justify-between">
              <span className="text-[11px] text-white/55 block mb-1 whitespace-nowrap">
                Tempo médio
              </span>
              <span className="text-lg font-bold tabular-nums leading-none">
                {summary.averageTimeSeconds !== null ? formatTime(summary.averageTimeSeconds) : '—'}
              </span>
            </div>
          </section>

          {/* Interactive D3 win-rate evolution chart */}
          <WinRateChart outcomes={stats.recentOutcomes} filter={filter} />

          {/* Won games history */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white/95">Histórico de partidas ganhas</h3>
              <span className="text-xs text-white/55 tabular-nums">
                {summary.history.length} registro{summary.history.length === 1 ? '' : 's'}
              </span>
            </div>

            {summary.history.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-8 text-center flex flex-col items-center gap-2">
                <Trophy className="w-6 h-6 text-white/30" />
                <p className="text-sm font-medium text-white/75">
                  Nenhuma vitória registrada ainda
                </p>
                <p className="text-xs text-white/50 max-w-[260px]">
                  {filter === 'all'
                    ? 'Conclua uma partida para acompanhar seu tempo, jogadas e pontuação aqui.'
                    : `Vença uma partida no modo Comprar ${filter} para aparecer neste filtro.`}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] divide-y divide-white/8 overflow-hidden">
                {summary.history.map((item) => (
                  <div
                    key={item.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold tabular-nums text-white/95">
                        {item.score} pts
                        <span className="text-white/40 font-normal mx-1.5">·</span>
                        <span className="text-white/85">{formatTime(item.elapsedSeconds)}</span>
                      </div>
                      <div className="text-[11px] text-white/55 tabular-nums mt-0.5 leading-snug space-y-0.5">
                        <div>
                          {formatWinDate(item.completedAt)} · Comprar {item.drawCount}
                        </div>
                        <div>
                          {item.moves} jogada{item.moves === 1 ? '' : 's'} ·{' '}
                          {item.undoCount === 0 ? (
                            <span className="text-emerald-300/90 font-medium">Sem desf.</span>
                          ) : (
                            `${item.undoCount} desf.`
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onReplayGame(item.seed, item.drawCount)}
                      aria-label={`Jogar novamente partida de ${formatWinDate(item.completedAt)} com ${item.score} pontos`}
                      className="min-h-[40px] px-3 rounded-lg border border-amber-300/35 bg-amber-400/12 text-amber-200 hover:bg-amber-400/22 active:scale-[0.98] transition-all text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-300"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Jogar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/10 flex items-center justify-between gap-3 shrink-0 pb-safe bg-[#101614]">
          <button
            type="button"
            disabled={!hasAnyStats}
            onClick={onRequestReset}
            className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              hasAnyStats
                ? 'text-rose-300 hover:text-rose-200 hover:bg-rose-500/10'
                : 'text-white/30 cursor-not-allowed'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Limpar dados
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-xl bg-amber-400 text-[#181207] font-bold text-sm hover:bg-amber-300 transition-colors whitespace-nowrap"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}
