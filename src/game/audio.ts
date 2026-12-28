import { clampVolume, getSoundProfileParams } from './feedback';
import type { SoundProfileId } from './types';

class SolitaireAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private profile: SoundProfileId = 'classic';
  private volume = 0.75;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public setProfile(profile: SoundProfileId): void {
    this.profile = profile;
  }

  public setVolume(volume: number): void {
    this.volume = clampVolume(volume);
  }

  public configure(enabled: boolean, profile: SoundProfileId, volume: number): void {
    this.enabled = enabled;
    this.profile = profile;
    this.volume = clampVolume(volume);
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || this.volume <= 0 || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playNoiseBurst(
    duration: number,
    gainPeak: number,
    filterFreq: number,
    profileOverride?: SoundProfileId
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const params = getSoundProfileParams(profileOverride ?? this.profile, this.volume);
    const scaledGain = gainPeak * params.gainScale * params.noiseTypeScale;
    if (scaledGain <= 0.0005) return;

    const scaledDuration = Math.max(0.02, duration * params.durationScale);
    const now = ctx.currentTime;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * scaledDuration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      Math.max(240, Math.min(7200, filterFreq * params.filterFreqScale)),
      now
    );
    filter.Q.setValueAtTime(this.profile === 'crisp' ? 1.8 : 1.15, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(scaledGain, now + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + scaledDuration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + scaledDuration);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType | 'profile' | 'accent',
    gainPeak: number,
    delay = 0,
    profileOverride?: SoundProfileId
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const params = getSoundProfileParams(profileOverride ?? this.profile, this.volume);
    const scaledGain = gainPeak * params.gainScale;
    if (scaledGain <= 0.0005) return;

    const scaledDuration = Math.max(0.03, duration * params.durationScale);
    const oscType: OscillatorType =
      type === 'profile' ? params.toneType : type === 'accent' ? params.accentType : type;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    osc.type = oscType;
    osc.frequency.setValueAtTime(Math.max(80, freq * params.pitchScale), now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaledGain, now + 0.011);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + scaledDuration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + scaledDuration + 0.02);
  }

  public playDraw(): void {
    this.playNoiseBurst(0.055, 0.085, 1900);
  }

  public playRecycle(): void {
    this.playNoiseBurst(0.07, 0.07, 1300);
    this.playTone(260, 0.09, 'profile', 0.038, 0.02);
  }

  public playMove(): void {
    this.playNoiseBurst(0.045, 0.068, 1600);
    this.playTone(215 + Math.random() * 24, 0.055, 'accent', 0.032);
  }

  public playFlip(): void {
    this.playNoiseBurst(0.05, 0.06, 2400);
  }

  public playFoundation(rank: number): void {
    const semitone = Math.min(12, Math.max(0, rank - 1));
    const freq = 392 * Math.pow(2, semitone / 12);
    this.playTone(freq, 0.16, 'profile', 0.06);
    this.playTone(freq * 1.5, 0.18, 'accent', 0.026, 0.025);
  }

  public playUndo(): void {
    this.playTone(340, 0.06, 'profile', 0.035);
    this.playTone(260, 0.07, 'profile', 0.03, 0.03);
  }

  public playHint(): void {
    this.playTone(587.33, 0.12, 'profile', 0.042);
    this.playTone(880, 0.16, 'accent', 0.036, 0.07);
  }

  public playInvalid(): void {
    this.playTone(150, 0.08, 'accent', 0.038);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.42, 'profile', 0.07, idx * 0.11);
      this.playTone(n * 0.5, 0.42, 'accent', 0.026, idx * 0.11);
    });
  }

  public playPreview(profileOverride?: SoundProfileId): void {
    const p = profileOverride ?? this.profile;
    this.playNoiseBurst(0.045, 0.072, 1750, p);
    this.playTone(523.25, 0.12, 'profile', 0.055, 0.015, p);
    this.playTone(659.25, 0.14, 'accent', 0.034, 0.065, p);
  }
}

export const soundFX = new SolitaireAudio();
