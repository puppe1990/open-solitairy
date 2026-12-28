import { Check, Play, Smartphone, Volume2, VolumeX, X } from 'lucide-react'
import { soundFX } from '../game/audio'
import { HAPTIC_INTENSITIES, SOUND_PROFILES, triggerHaptic } from '../game/feedback'
import { BACK_PRESETS, FACE_PRESETS, FELT_PRESETS } from '../game/themes'
import type { DrawCount, ThemeConfig } from '../game/types'
import { CardBackArt, PlayingCard } from './PlayingCard'

interface ThemeCustomizerProps {
  open: boolean
  theme: ThemeConfig
  drawCount: DrawCount
  onUpdateTheme: (patch: Partial<ThemeConfig>) => void
  onChangeDrawCount: (count: DrawCount) => void
  onResetTheme: () => void
  onClose: () => void
}

const PREVIEW_CARD_DIAMOND = {
  id: 'preview-d',
  suit: 'diamonds' as const,
  rank: 12 as const,
  faceUp: true,
}
const PREVIEW_CARD_CLUB = {
  id: 'preview-c',
  suit: 'clubs' as const,
  rank: 7 as const,
  faceUp: true,
}

export function ThemeCustomizer({
  open,
  theme,
  drawCount,
  onUpdateTheme,
  onChangeDrawCount,
  onResetTheme,
  onClose,
}: ThemeCustomizerProps) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-dialog-title"
        className="w-full sm:max-w-[440px] max-h-[82dvh] bg-[#141A18] text-[#F5F7F6] rounded-t-3xl sm:rounded-3xl border border-white/12 shadow-[0_-12px_50px_rgba(0,0,0,0.55)] flex flex-col overflow-hidden animate-sheet-up"
      >
        {/* Sheet grab handle (mobile) */}
        <div className="sm:hidden pt-2.5 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-white/22" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-3 pb-3 border-b border-white/10 shrink-0">
          <div>
            <h2
              id="theme-dialog-title"
              className="text-lg font-bold tracking-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Personalizar Tema
            </h2>
            <p className="text-xs text-white/60">As alterações aparecem na hora na mesa</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar customização de tema"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable customization body */}
        <div className="overflow-y-auto px-5 py-4 space-y-6 scrollbar-none">
          {/* 1. Table Felt Color */}
          <section>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-sm font-semibold text-white/95">Cor da Mesa</h3>
              <label className="flex items-center gap-2 text-xs text-white/70 cursor-pointer">
                <span>Outra cor</span>
                <input
                  type="color"
                  aria-label="Escolher cor personalizada da mesa"
                  value={theme.customFeltColor}
                  onChange={(e) =>
                    onUpdateTheme({
                      feltPreset: 'custom',
                      customFeltColor: e.target.value,
                    })
                  }
                  className="w-7 h-7 rounded-md cursor-pointer border border-white/25 bg-transparent p-0"
                />
              </label>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {FELT_PRESETS.map((preset) => {
                const active = theme.feltPreset === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdateTheme({ feltPreset: preset.id })}
                    aria-label={`Mesa ${preset.name}`}
                    aria-pressed={active}
                    className={`flex flex-col items-center gap-1.5 group focus-visible:outline-2 focus-visible:outline-amber-300 rounded-xl p-1`}
                  >
                    <span
                      className={`w-full aspect-square max-w-[52px] rounded-xl border-2 flex items-center justify-center transition-transform group-active:scale-95 ${
                        active ? 'border-amber-400 scale-[1.03]' : 'border-white/15'
                      }`}
                      style={{ backgroundColor: preset.color }}
                    >
                      {active && <Check className="w-4 h-4 text-amber-300 drop-shadow" />}
                    </span>
                    <span className="text-[11px] leading-tight text-center text-white/75 line-clamp-1">
                      {preset.name.split(' ')[0]}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          {/* 2. Card Back Pattern */}
          <section>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-sm font-semibold text-white/95">Verso da Carta</h3>
              <label className="flex items-center gap-2 text-xs text-white/70 cursor-pointer">
                <span>Cor própria</span>
                <input
                  type="color"
                  aria-label="Escolher cor personalizada do verso da carta"
                  value={theme.customBackColor}
                  onChange={(e) =>
                    onUpdateTheme({
                      backPreset: 'custom',
                      customBackColor: e.target.value,
                    })
                  }
                  className="w-7 h-7 rounded-md cursor-pointer border border-white/25 bg-transparent p-0"
                />
              </label>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {BACK_PRESETS.map((preset) => {
                const active = theme.backPreset === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdateTheme({ backPreset: preset.id })}
                    aria-label={`Verso ${preset.name}`}
                    aria-pressed={active}
                    className="flex flex-col items-center gap-1.5 group focus-visible:outline-2 focus-visible:outline-amber-300 rounded-xl p-1"
                  >
                    <div
                      className={`w-full aspect-[5/7] max-w-[46px] rounded-[7px] relative transition-transform group-active:scale-95 ${
                        active ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#141A18]' : ''
                      }`}
                    >
                      <CardBackArt theme={{ ...theme, backPreset: preset.id }} />
                    </div>
                    <span className="text-[11px] leading-tight text-center text-white/75 line-clamp-1">
                      {preset.name.split(' ')[0]}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          {/* 3. Card Face Style */}
          <section>
            <h3 className="text-sm font-semibold text-white/95 mb-2.5">Estilo da Carta</h3>
            <div className="grid grid-cols-4 gap-2">
              {FACE_PRESETS.map((preset) => {
                const active = theme.facePreset === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdateTheme({ facePreset: preset.id })}
                    aria-label={`Estilo de carta ${preset.name}`}
                    aria-pressed={active}
                    className={`rounded-xl p-2 border flex flex-col items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-amber-300 ${
                      active
                        ? 'border-amber-400 bg-white/10'
                        : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="w-full flex items-center justify-center -space-x-3 py-0.5 pointer-events-none">
                      <div className="w-9 shrink-0 -rotate-6">
                        <PlayingCard
                          card={PREVIEW_CARD_DIAMOND}
                          theme={{ ...theme, facePreset: preset.id }}
                          compact
                        />
                      </div>
                      <div className="w-9 shrink-0 rotate-6">
                        <PlayingCard
                          card={PREVIEW_CARD_CLUB}
                          theme={{ ...theme, facePreset: preset.id }}
                          compact
                        />
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-white/85 whitespace-nowrap">
                      {preset.id === 'vintage-cream' ? 'Creme' : preset.name}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          {/* 4. Audio & Haptics */}
          <section className="space-y-3 pt-1 border-t border-white/10">
            <h3 className="text-sm font-semibold text-white/95">Som e Vibração</h3>

            {/* Sound toggle */}
            <button
              type="button"
              onClick={() => {
                const nextEnabled = !theme.soundEnabled
                onUpdateTheme({ soundEnabled: nextEnabled })
                if (nextEnabled) {
                  soundFX.configure(true, theme.soundProfile, theme.soundVolume)
                  soundFX.playPreview(theme.soundProfile)
                }
              }}
              aria-pressed={theme.soundEnabled}
              className="w-full min-h-[44px] flex items-center justify-between text-left py-1 focus-visible:outline-2 focus-visible:outline-amber-300 rounded-lg"
            >
              <span className="text-sm text-white/85 flex items-center gap-2">
                {theme.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-amber-300" />
                ) : (
                  <VolumeX className="w-4 h-4 text-white/45" />
                )}
                Efeitos sonoros
              </span>
              <span
                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                  theme.soundEnabled ? 'bg-amber-400 justify-end' : 'bg-white/20 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </span>
            </button>

            {theme.soundEnabled && (
              <div className="space-y-3 rounded-xl bg-white/[0.04] border border-white/8 p-3">
                {/* Sound profile selector */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-white/75">Estilo dos sons</span>
                    <button
                      type="button"
                      onClick={() => {
                        soundFX.configure(true, theme.soundProfile, theme.soundVolume)
                        soundFX.playPreview(theme.soundProfile)
                      }}
                      aria-label="Testar efeito sonoro atual"
                      className="min-h-[30px] px-2.5 rounded-md bg-white/10 hover:bg-white/18 text-[11px] font-semibold text-amber-200 flex items-center gap-1 transition-colors focus-visible:outline-2 focus-visible:outline-amber-300"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Testar
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {SOUND_PROFILES.map((profile) => {
                      const active = theme.soundProfile === profile.id
                      return (
                        <button
                          key={profile.id}
                          type="button"
                          aria-pressed={active}
                          aria-label={`Som ${profile.name}`}
                          onClick={() => {
                            onUpdateTheme({ soundProfile: profile.id })
                            soundFX.configure(true, profile.id, theme.soundVolume)
                            soundFX.playPreview(profile.id)
                          }}
                          className={`min-h-[38px] rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-300 ${
                            active
                              ? 'bg-amber-400 text-[#181207] border-amber-300'
                              : 'bg-white/[0.04] text-white/75 border-white/10 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          {profile.name}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Volume slider */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="sound-volume-slider" className="text-white/75 font-medium">
                      Volume
                    </label>
                    <span className="tabular-nums text-white/85 font-semibold">
                      {Math.round(theme.soundVolume * 100)}%
                    </span>
                  </div>
                  <input
                    id="sound-volume-slider"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(theme.soundVolume * 100)}
                    onChange={(e) => {
                      const nextVol = Number(e.target.value) / 100
                      onUpdateTheme({ soundVolume: nextVol })
                      soundFX.configure(true, theme.soundProfile, nextVol)
                    }}
                    onPointerUp={() => {
                      if (theme.soundVolume > 0) {
                        soundFX.playMove()
                      }
                    }}
                    aria-label="Volume dos efeitos sonoros"
                    className="w-full h-2 rounded-full bg-white/15 accent-amber-400 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* Haptic feedback toggle */}
            <button
              type="button"
              onClick={() => {
                const nextHaptics = !theme.hapticsEnabled
                onUpdateTheme({ hapticsEnabled: nextHaptics })
                if (nextHaptics) {
                  triggerHaptic('preview', true, theme.hapticIntensity)
                }
              }}
              aria-pressed={theme.hapticsEnabled}
              className="w-full min-h-[44px] flex items-center justify-between text-left py-1 focus-visible:outline-2 focus-visible:outline-amber-300 rounded-lg"
            >
              <div className="flex items-center gap-2">
                <Smartphone
                  className={`w-4 h-4 shrink-0 ${
                    theme.hapticsEnabled ? 'text-amber-300' : 'text-white/45'
                  }`}
                />
                <div>
                  <span className="text-sm text-white/85 block">Feedback tátil</span>
                  <span className="text-[11px] text-white/55 block">
                    Vibração leve ao mover cartas
                  </span>
                </div>
              </div>
              <span
                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                  theme.hapticsEnabled ? 'bg-amber-400 justify-end' : 'bg-white/20 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </span>
            </button>

            {theme.hapticsEnabled && (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] border border-white/8 px-3 py-2">
                <span className="text-xs font-medium text-white/75">Intensidade</span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-white/8 rounded-lg border border-white/10">
                  {HAPTIC_INTENSITIES.map((item) => {
                    const active = theme.hapticIntensity === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        aria-label={`Intensidade da vibração ${item.name}`}
                        onClick={() => {
                          onUpdateTheme({ hapticIntensity: item.id })
                          triggerHaptic('preview', true, item.id)
                        }}
                        className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-300 ${
                          active ? 'bg-amber-400 text-[#181207]' : 'text-white/75 hover:text-white'
                        }`}
                      >
                        {item.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </section>

          {/* 5. Gameplay Preferences */}
          <section className="space-y-3 pt-1 border-t border-white/10">
            <h3 className="text-sm font-semibold text-white/95">Preferências</h3>

            {/* Draw mode */}
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-white/85">Compra do monte</span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-white/8 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => onChangeDrawCount(1)}
                  className={`min-h-[36px] px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    drawCount === 1
                      ? 'bg-amber-400 text-[#181207]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  1 carta
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDrawCount(3)}
                  className={`min-h-[36px] px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    drawCount === 3
                      ? 'bg-amber-400 text-[#181207]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  3 cartas
                </button>
              </div>
            </div>

            {/* Large card index */}
            <button
              type="button"
              onClick={() => onUpdateTheme({ largeIndex: !theme.largeIndex })}
              aria-pressed={theme.largeIndex}
              className="w-full min-h-[44px] flex items-center justify-between text-left py-1 focus-visible:outline-2 focus-visible:outline-amber-300 rounded-lg"
            >
              <div>
                <span className="text-sm text-white/85 block">Índice grande</span>
                <span className="text-[11px] text-white/55 block">
                  Números e naipes maiores nas cartas
                </span>
              </div>
              <span
                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                  theme.largeIndex ? 'bg-amber-400 justify-end' : 'bg-white/20 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </span>
            </button>

            {/* Advanced strategy hints */}
            <button
              type="button"
              onClick={() => onUpdateTheme({ strategyHintsEnabled: !theme.strategyHintsEnabled })}
              aria-pressed={theme.strategyHintsEnabled}
              className="w-full min-h-[44px] flex items-center justify-between text-left py-1 focus-visible:outline-2 focus-visible:outline-amber-300 rounded-lg"
            >
              <div>
                <span className="text-sm text-white/85 block">Dica estratégica</span>
                <span className="text-[11px] text-white/55 block">
                  Destaca sequências para fundações e ordem na mesa
                </span>
              </div>
              <span
                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                  theme.strategyHintsEnabled
                    ? 'bg-amber-400 justify-end'
                    : 'bg-white/20 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </span>
            </button>

            {/* Left-handed layout */}
            <button
              type="button"
              onClick={() => onUpdateTheme({ leftHanded: !theme.leftHanded })}
              aria-pressed={theme.leftHanded}
              className="w-full min-h-[44px] flex items-center justify-between text-left py-1 focus-visible:outline-2 focus-visible:outline-amber-300 rounded-lg"
            >
              <div>
                <span className="text-sm text-white/85 block">Modo canhoto</span>
                <span className="text-[11px] text-white/55 block">
                  Coloca o monte do lado direito
                </span>
              </div>
              <span
                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                  theme.leftHanded ? 'bg-amber-400 justify-end' : 'bg-white/20 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </span>
            </button>

            {/* Auto-complete */}
            <button
              type="button"
              onClick={() => onUpdateTheme({ autoCompleteEnabled: !theme.autoCompleteEnabled })}
              aria-pressed={theme.autoCompleteEnabled}
              className="w-full min-h-[44px] flex items-center justify-between text-left py-1 focus-visible:outline-2 focus-visible:outline-amber-300 rounded-lg"
            >
              <div>
                <span className="text-sm text-white/85 block">Completar automaticamente</span>
                <span className="text-[11px] text-white/55 block">
                  Oferece finalizar quando todas as cartas abrirem
                </span>
              </div>
              <span
                className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                  theme.autoCompleteEnabled
                    ? 'bg-amber-400 justify-end'
                    : 'bg-white/20 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </span>
            </button>
          </section>
        </div>

        {/* Footer actions */}
        <div className="px-5 py-3 border-t border-white/10 flex items-center justify-between gap-3 shrink-0 pb-safe bg-[#101614]">
          <button
            type="button"
            onClick={onResetTheme}
            className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-white/70 hover:text-white hover:bg-white/8 transition-colors whitespace-nowrap"
          >
            Restaurar padrão
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 rounded-xl bg-amber-400 text-[#181207] font-bold text-sm hover:bg-amber-300 transition-colors whitespace-nowrap"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  )
}
