import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, Check, Clock, Copy, Flame, Play, RotateCcw, Trophy, X } from 'lucide-react'
import {
  buildDailyShareText,
  formatCountdownPt,
  formatDailyShortPt,
  formatTimePadded,
  getDailyHistorySummaries,
  getDailyStreak,
  getDayAttempts,
  getMsUntilNextDaily,
  type DailyChallengeInfo,
} from '../game/daily'
import type { DailyChallengeStore, DailyRankingSort } from '../game/types'

interface DailyChallengeModalProps {
  open: boolean
  info: DailyChallengeInfo
  store: DailyChallengeStore
  onStartChallenge: (dateKey?: string) => void
  onCopyResult: (text: string) => Promise<boolean>
  onClose: () => void
}

export function DailyChallengeModal({
  open,
  info,
  store,
  onStartChallenge,
  onCopyResult,
  onClose,
}: DailyChallengeModalProps) {
  const [sortBy, setSortBy] = useState<DailyRankingSort>('time')
  const [copied, setCopied] = useState(false)
  const [countdown, setCountdown] = useState(() => formatCountdownPt(getMsUntilNextDaily()))

  useEffect(() => {
    if (!open) return
    setCopied(false)
    setCountdown(formatCountdownPt(getMsUntilNextDaily()))
    const id = window.setInterval(() => {
      setCountdown(formatCountdownPt(getMsUntilNextDaily()))
    }, 30_000)
    return () => window.clearInterval(id)
  }, [open])

  const rankedAttempts = useMemo(
    () => getDayAttempts(store, info.dateKey, sortBy),
    [store, info.dateKey, sortBy],
  )

  const bestTimeAttempt = useMemo(
    () => getDayAttempts(store, info.dateKey, 'time')[0] ?? null,
    [store, info.dateKey],
  )

  const bestMovesAttempt = useMemo(
    () => getDayAttempts(store, info.dateKey, 'moves')[0] ?? null,
    [store, info.dateKey],
  )

  const streak = useMemo(() => getDailyStreak(store, info.dateKey), [store, info.dateKey])

  const pastDays = useMemo(
    () => getDailyHistorySummaries(store, 14).filter((d) => d.dateKey !== info.dateKey),
    [store, info.dateKey],
  )

  if (!open) return null

  const hasTodayWin = rankedAttempts.length > 0

  const handleCopy = async () => {
    const target = sortBy === 'moves' ? bestMovesAttempt : bestTimeAttempt
    if (!target) return
    const ok = await onCopyResult(buildDailyShareText(info, target))
    if (ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2400)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/52"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="daily-dialog-title"
        className="w-full sm:max-w-[490px] max-h-[86dvh] bg-[#141A18] text-[#F5F7F6] rounded-t-3xl sm:rounded-3xl border border-amber-300/22 shadow-[0_-12px_50px_rgba(0,0,0,0.62)] flex flex-col overflow-hidden animate-sheet-up"
      >
        {/* Mobile drag handle */}
        <div className="sm:hidden pt-2.5 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/22" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-3 pb-3 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4.5 h-4.5 text-amber-300 shrink-0" />
              <h2
                id="daily-dialog-title"
                className="text-lg font-bold tracking-tight truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Desafio Diário
              </h2>
            </div>
            <p className="text-xs text-white/60 tabular-nums mt-0.5 truncate">
              {info.displayDate} · Semente {info.code}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar desafio diário"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-amber-300 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-5 py-4 space-y-4 scrollbar-none">
          {/* Countdown & rule line */}
          <div className="flex items-center justify-between gap-2 text-xs text-white/75 px-3.5 py-2.5 rounded-xl bg-amber-400/[0.08] border border-amber-300/20">
            <span className="flex items-center gap-1.5 font-medium whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              Próximo em <strong className="text-amber-200 tabular-nums">{countdown}</strong>
            </span>
            <span className="text-white/60 whitespace-nowrap">Comprar 1 · Fixo</span>
          </div>

          {/* Personal KPIs */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5">
              <span className="text-[11px] text-white/55 block">Melhor tempo</span>
              <span className="text-base font-bold tabular-nums text-[#FBF7EE]">
                {bestTimeAttempt ? formatTimePadded(bestTimeAttempt.elapsedSeconds) : '—'}
              </span>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5">
              <span className="text-[11px] text-white/55 block">Menos jogadas</span>
              <span className="text-base font-bold tabular-nums text-[#FBF7EE]">
                {bestMovesAttempt ? bestMovesAttempt.moves : '—'}
              </span>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5">
              <span className="text-[11px] text-white/55 block">Tentativas hoje</span>
              <span className="text-base font-bold tabular-nums text-[#FBF7EE]">
                {rankedAttempts.length}
              </span>
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5">
              <span className="text-[11px] text-white/55 block flex items-center gap-1">
                <Flame className="w-3 h-3 text-amber-300" />
                Sequência
              </span>
              <span className="text-base font-bold tabular-nums text-[#FBF7EE]">
                {streak.currentStreak}d
              </span>
            </div>
          </section>

          {/* Today's Local Leaderboard */}
          <section>
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/75 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                Ranking de hoje
              </h3>
              <div
                className="inline-grid grid-cols-2 gap-0.5 p-0.5 rounded-lg bg-white/[0.06] border border-white/10"
                role="tablist"
                aria-label="Ordenar ranking do desafio diário"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={sortBy === 'time'}
                  onClick={() => setSortBy('time')}
                  className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    sortBy === 'time'
                      ? 'bg-amber-400 text-[#181207]'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  Tempo
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={sortBy === 'moves'}
                  onClick={() => setSortBy('moves')}
                  className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-300 ${
                    sortBy === 'moves'
                      ? 'bg-amber-400 text-[#181207]'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  Jogadas
                </button>
              </div>
            </div>

            {rankedAttempts.length === 0 ? (
              <div className="rounded-2xl bg-white/[0.03] border border-dashed border-white/12 px-4 py-5 text-center">
                <p className="text-sm font-medium text-white/80">
                  Você ainda não concluiu o desafio de hoje.
                </p>
                <p className="text-xs text-white/50 mt-1">
                  Jogue a semente fixa {info.code} e dispute seu menor tempo e menos jogadas.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 divide-y divide-white/[0.07] overflow-hidden">
                {rankedAttempts.slice(0, 10).map((attempt, idx) => {
                  const isFirst = idx === 0
                  return (
                    <div
                      key={attempt.id}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                        isFirst ? 'bg-amber-400/[0.07]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full text-xs font-extrabold tabular-nums flex items-center justify-center shrink-0 ${
                            isFirst ? 'bg-amber-400 text-[#181207]' : 'bg-white/10 text-white/75'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold tabular-nums text-white flex items-center gap-1.5">
                            <span>{formatTimePadded(attempt.elapsedSeconds)}</span>
                            <span className="text-white/35">·</span>
                            <span>{attempt.moves} jog.</span>
                          </div>
                          <div className="text-[11px] text-white/55 tabular-nums truncate">
                            {attempt.score} pts
                            {attempt.undoCount === 0
                              ? ' · Sem desf.'
                              : ` · ${attempt.undoCount} desf.`}
                          </div>
                        </div>
                      </div>
                      {isFirst && (
                        <span className="text-[11px] font-bold text-amber-300 shrink-0 whitespace-nowrap">
                          Recorde
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            <p className="text-[11px] text-white/45 mt-2 leading-snug">
              Ranking salvo neste dispositivo. Compartilhe seu resultado para competir com amigos na
              mesma semente fixa.
            </p>
          </section>

          {/* Previous Daily Challenges */}
          {pastDays.length > 0 && (
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white/70 mb-2">
                Desafios anteriores
              </h3>
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 divide-y divide-white/[0.07] overflow-hidden">
                {pastDays.map((day) => (
                  <div
                    key={day.dateKey}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white tabular-nums">
                        {formatDailyShortPt(day.dateKey)}{' '}
                        <span className="text-white/45 font-normal text-xs">
                          #{String(day.seed % 1_000_000).padStart(6, '0')}
                        </span>
                      </div>
                      <div className="text-[11px] text-white/55 tabular-nums truncate">
                        {formatTimePadded(day.bestTimeSeconds)} · {day.bestMoves} jog.
                        {day.hasNoUndoWin ? ' · Sem desf.' : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartChallenge(day.dateKey)}
                      className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/16 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors shrink-0 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-300"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Jogar
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-5 py-3 border-t border-white/10 flex items-center justify-between gap-2.5 shrink-0 pb-safe bg-[#101614]">
          {hasTodayWin ? (
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[46px] px-3.5 rounded-xl bg-white/10 hover:bg-white/16 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-300" />
                  Copiado!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copiar resultado
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-3.5 rounded-xl text-white/70 hover:text-white hover:bg-white/8 text-sm font-semibold transition-colors whitespace-nowrap"
            >
              Voltar
            </button>
          )}

          <button
            type="button"
            onClick={() => onStartChallenge(info.dateKey)}
            className="flex-1 min-h-[46px] px-5 rounded-xl bg-[#F5C76B] text-[#1A1308] font-bold text-sm flex items-center justify-center gap-2 hover:bg-[#F7D388] active:scale-[0.98] transition-all whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white"
          >
            <Play className="w-4 h-4 fill-current" />
            {hasTodayWin ? 'Tentar melhorar' : 'Jogar desafio'}
          </button>
        </div>
      </div>
    </div>
  )
}
