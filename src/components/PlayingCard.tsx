import React from 'react'
import { RANK_LABELS, SUIT_NAMES_PT } from '../game/rules'
import { resolveBackColors, resolveFacePreset } from '../game/themes'
import type { Card, Suit, ThemeConfig } from '../game/types'

export function SuitIcon({
  suit,
  color,
  className = 'w-full h-full',
}: {
  suit: Suit
  color: string
  className?: string
}) {
  if (suit === 'hearts') {
    return (
      <svg viewBox="0 0 24 24" fill={color} className={className} aria-hidden="true">
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>
    )
  }
  if (suit === 'diamonds') {
    return (
      <svg viewBox="0 0 24 24" fill={color} className={className} aria-hidden="true">
        <path d="M12 2L4.2 12 12 22l7.8-10L12 2z" />
      </svg>
    )
  }
  if (suit === 'spades') {
    return (
      <svg viewBox="0 0 24 24" fill={color} className={className} aria-hidden="true">
        <path d="M12 2C9.2 6.2 3.5 9.6 3.5 14c0 2.6 2 4.6 4.4 4.6 1.5 0 2.7-.7 3.4-1.8l-.6 4.7h2.6l-.6-4.7c.7 1.1 1.9 1.8 3.4 1.8 2.4 0 4.4-2 4.4-4.6C20.5 9.6 14.8 6.2 12 2z" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" fill={color} className={className} aria-hidden="true">
      <path d="M12 2.4a4.2 4.2 0 0 0-3.55 6.45A4.2 4.2 0 0 0 3.2 12.9a4.2 4.2 0 0 0 7.1 3.05l-.6 5.55h4.6l-.6-5.55a4.2 4.2 0 0 0 7.1-3.05 4.2 4.2 0 0 0-5.25-4.05A4.2 4.2 0 0 0 12 2.4z" />
    </svg>
  )
}

function CourtCrest({ rank, color }: { rank: 11 | 12 | 13; color: string }) {
  if (rank === 13) {
    return (
      <svg viewBox="0 0 32 24" className="w-[62%] h-auto opacity-85" fill="none" aria-hidden="true">
        <path
          d="M3 19L6 7l6 5 4-7 4 7 6-5 3 12H3z"
          fill={color}
          fillOpacity="0.16"
          stroke={color}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <rect x="3" y="19" width="26" height="3" rx="1" fill={color} />
      </svg>
    )
  }
  if (rank === 12) {
    return (
      <svg viewBox="0 0 32 24" className="w-[60%] h-auto opacity-85" fill="none" aria-hidden="true">
        <path
          d="M4 19L7 9l4.5 4L16 6l4.5 7L25 9l3 10H4z"
          fill={color}
          fillOpacity="0.14"
          stroke={color}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="4.5" r="1.6" fill={color} />
        <circle cx="6.8" cy="7.5" r="1.3" fill={color} />
        <circle cx="25.2" cy="7.5" r="1.3" fill={color} />
        <rect x="4" y="19" width="24" height="2.6" rx="1" fill={color} />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 28 24" className="w-[54%] h-auto opacity-85" fill="none" aria-hidden="true">
      <path
        d="M14 2l9 4v7c0 4.8-3.8 7.8-9 9-5.2-1.2-9-4.2-9-9V6l9-4z"
        fill={color}
        fillOpacity="0.14"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M14 6.5v11M9.5 11.5h9" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

export function CardBackArt({ theme, className = '' }: { theme: ThemeConfig; className?: string }) {
  const { primary, secondary, accent } = resolveBackColors(theme)
  const patternId = `back-pat-${theme.backPreset}-${theme.customBackColor.replace('#', '')}`

  return (
    <div
      className={`w-full h-full rounded-[6px] sm:rounded-[8px] border border-white/90 bg-white p-[2.5px] sm:p-[3px] shadow-[0_2px_5px_rgba(0,0,0,0.32)] ${className}`}
    >
      <div
        className="w-full h-full rounded-[4px] sm:rounded-[5px] overflow-hidden relative"
        style={{ backgroundColor: primary }}
      >
        <svg
          className="w-full h-full block"
          viewBox="0 0 50 70"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            {theme.backPreset === 'graphite' ? (
              <pattern
                id={patternId}
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke={accent}
                  strokeOpacity="0.22"
                  strokeWidth="1.5"
                />
                <line
                  x1="4"
                  y1="0"
                  x2="4"
                  y2="8"
                  stroke={secondary}
                  strokeOpacity="0.7"
                  strokeWidth="2"
                />
              </pattern>
            ) : theme.backPreset === 'royal-gold' ? (
              <pattern id={patternId} width="12" height="12" patternUnits="userSpaceOnUse">
                <circle
                  cx="6"
                  cy="6"
                  r="4.5"
                  fill="none"
                  stroke={accent}
                  strokeOpacity="0.32"
                  strokeWidth="0.9"
                />
                <path d="M6 1.5L10.5 6 6 10.5 1.5 6z" fill={secondary} fillOpacity="0.35" />
              </pattern>
            ) : (
              <pattern id={patternId} width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M5 0L10 5 5 10 0 5z" fill={secondary} fillOpacity="0.55" />
                <path
                  d="M5 1.5L8.5 5 5 8.5 1.5 5z"
                  fill="none"
                  stroke={accent}
                  strokeOpacity="0.32"
                  strokeWidth="0.7"
                />
              </pattern>
            )}
          </defs>
          <rect x="0" y="0" width="50" height="70" fill={`url(#${patternId})`} />
          <rect
            x="3.5"
            y="3.5"
            width="43"
            height="63"
            rx="2.5"
            fill="none"
            stroke={accent}
            strokeOpacity="0.65"
            strokeWidth="1.1"
          />
          <circle
            cx="25"
            cy="35"
            r="7"
            fill={primary}
            stroke={accent}
            strokeOpacity="0.6"
            strokeWidth="1"
          />
          <path d="M25 29.8L29.2 35 25 40.2 20.8 35z" fill={accent} fillOpacity="0.75" />
        </svg>
      </div>
    </div>
  )
}

interface PlayingCardProps {
  card: Card
  theme: ThemeConfig
  isSelected?: boolean
  isHintSource?: boolean
  isHintDest?: boolean
  isDragging?: boolean
  compact?: boolean
  largeIndex?: boolean
  className?: string
  style?: React.CSSProperties
}

export const PlayingCard = React.memo(function PlayingCard({
  card,
  theme,
  isSelected = false,
  isHintSource = false,
  isHintDest = false,
  isDragging = false,
  compact = false,
  largeIndex = false,
  className = '',
  style,
}: PlayingCardProps) {
  if (!card.faceUp) {
    return (
      <div
        className={`w-full aspect-[5/7] select-none ${className}`}
        style={style}
        aria-label="Carta virada para baixo"
      >
        <CardBackArt theme={theme} />
      </div>
    )
  }

  const face = resolveFacePreset(theme)
  const suitColor = face.suitColors[card.suit]
  const rankText = RANK_LABELS[card.rank]
  const isCourt = card.rank >= 11
  const isAce = card.rank === 1

  const highlightClass = isHintSource
    ? 'hint-glow z-30'
    : isHintDest
      ? 'hint-dest-glow z-20'
      : isSelected
        ? 'ring-[2.5px] ring-amber-400 shadow-[0_6px_18px_rgba(0,0,0,0.45)]'
        : isDragging
          ? 'shadow-[0_14px_28px_rgba(0,0,0,0.48)]'
          : 'shadow-[0_1.5px_4px_rgba(0,0,0,0.28)]'

  return (
    <div
      className={`w-full aspect-[5/7] rounded-[6px] sm:rounded-[8px] border relative overflow-hidden select-none transition-shadow duration-150 ${highlightClass} ${className}`}
      style={{
        backgroundColor: face.cardBg,
        borderColor:
          isSelected || isHintSource ? '#FBBF24' : isHintDest ? '#34D399' : face.cardBorder,
        color: suitColor,
        ...style,
      }}
      aria-label={`${rankText} de ${SUIT_NAMES_PT[card.suit]}`}
    >
      {/* Top index row: ultra legible even when tightly stacked on a 390px phone */}
      <div
        className={`flex items-center justify-between leading-none ${
          largeIndex ? 'px-[5.5%] pt-[4.5%]' : 'px-[8%] pt-[6%]'
        }`}
      >
        <span
          className={`leading-none ${largeIndex ? 'font-black' : 'font-extrabold'} tracking-tight ${
            compact
              ? largeIndex
                ? 'text-[clamp(12px,3.8vw,20px)]'
                : 'text-[clamp(11px,3.4vw,18px)]'
              : largeIndex
                ? 'text-[clamp(16px,4.9vw,26px)]'
                : 'text-[clamp(13px,3.9vw,21px)]'
          }`}
          style={{
            fontVariantNumeric: 'tabular-nums',
            letterSpacing: card.rank === 10 ? (largeIndex ? '-0.11em' : '-0.08em') : '-0.025em',
          }}
        >
          {rankText}
        </span>
        <span
          className={`aspect-square flex items-center justify-center shrink-0 ${
            largeIndex ? 'w-[34%] max-w-[21px]' : 'w-[30%] max-w-[18px]'
          }`}
        >
          <SuitIcon suit={card.suit} color={suitColor} />
        </span>
      </div>

      {/* Subtle hairline divider on court cards for classic elegance */}
      <div
        className={`absolute inset-x-[9%] bottom-[10%] flex flex-col items-center justify-center ${
          largeIndex ? 'top-[38%]' : 'top-[33%]'
        }`}
      >
        {isCourt ? (
          <div className="w-full h-full flex flex-col items-center justify-center rounded-[4px] border border-current/15 bg-current/[0.03] gap-[3%]">
            <CourtCrest rank={card.rank as 11 | 12 | 13} color={suitColor} />
            <span className="w-[26%] max-w-[16px] aspect-square flex items-center justify-center opacity-90">
              <SuitIcon suit={card.suit} color={suitColor} />
            </span>
          </div>
        ) : isAce ? (
          <div className="w-[62%] max-w-[44px] aspect-square flex items-center justify-center">
            <SuitIcon suit={card.suit} color={suitColor} />
          </div>
        ) : (
          <div className="w-[52%] max-w-[34px] aspect-square flex items-center justify-center opacity-92">
            <SuitIcon suit={card.suit} color={suitColor} />
          </div>
        )}
      </div>

      {/* Bottom subtle subtle sheen */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[28%] opacity-[0.07]"
        style={{
          background: face.isDark
            ? 'linear-gradient(180deg, rgba(255,255,255,0.45), transparent)'
            : 'linear-gradient(180deg, rgba(255,255,255,0.9), transparent)',
        }}
      />
    </div>
  )
})
