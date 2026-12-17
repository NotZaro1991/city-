class SoundFX {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private sfxGainScale = 0.85;

  setVolumes(sfxPercent: number): void {
    this.sfxGainScale = Math.max(0, Math.min(1.5, sfxPercent / 100));
    this.enabled = sfxPercent > 0;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || this.sfxGainScale <= 0) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.08, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const scaledVol = Math.max(0.0015, volume * this.sfxGainScale);
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(scaledVol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Realistic wooden/ivory dice collision & bounce clack */
  diceImpact(intensity = 0.7, isDiceToDice = false): void {
    const clamped = Math.max(0.15, Math.min(1.2, intensity));
    const baseFreq = isDiceToDice ? 920 + Math.random() * 280 : 320 + Math.random() * 190;
    this.playTone(baseFreq, 0.042, 'triangle', 0.075 * clamped, 0);
    this.playTone(baseFreq * 1.95, 0.028, 'sine', 0.035 * clamped, 0.004);
  }

  diceRoll(): void {
    for (let i = 0; i < 6; i++) {
      this.playTone(240 + Math.random() * 290, 0.045, 'triangle', 0.055, i * 0.055);
    }
  }

  doubleDiceFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === notes.length - 1 ? 0.42 : 0.14, 'triangle', 0.095, idx * 0.065);
    });
    this.playTone(261.63, 0.45, 'sine', 0.065, 0.04);
  }

  specialEventChime(isPositive = true): void {
    if (isPositive) {
      this.playTone(587.33, 0.14, 'sine', 0.08, 0);
      this.playTone(739.99, 0.14, 'sine', 0.08, 0.08);
      this.playTone(880, 0.28, 'triangle', 0.09, 0.16);
    } else {
      this.playTone(392, 0.15, 'sawtooth', 0.045, 0);
      this.playTone(329.63, 0.18, 'triangle', 0.065, 0.11);
      this.playTone(261.63, 0.28, 'triangle', 0.07, 0.22);
    }
  }

  bankruptcyAlert(): void {
    this.playTone(220, 0.22, 'sawtooth', 0.05, 0);
    this.playTone(196, 0.24, 'sawtooth', 0.055, 0.2);
    this.playTone(164.81, 0.42, 'triangle', 0.08, 0.42);
  }

  cashGain(): void {
    this.playTone(587.33, 0.14, 'sine', 0.08, 0);
    this.playTone(880, 0.22, 'sine', 0.09, 0.09);
  }

  cashSpend(): void {
    this.playTone(392, 0.12, 'triangle', 0.07, 0);
    this.playTone(311.13, 0.16, 'triangle', 0.06, 0.08);
  }

  buildUpgrade(level = 1): void {
    const tier = Math.max(1, Math.min(5, Math.round(level)));
    const semitonesByTier = [0, 2, 4, 7, 12];
    const semitones = semitonesByTier[tier - 1];
    const pitchScale = Math.pow(2, semitones / 12);
    const rootHz = 261.63 * pitchScale;

    const bassHz = 130.81 * Math.pow(2, (semitones * 0.5) / 12);
    this.playTone(bassHz, 0.14 + tier * 0.02, 'triangle', 0.045 + tier * 0.005, 0);

    const ratiosByTier: Record<number, number[]> = {
      1: [1, 1.25, 1.5],
      2: [1, 1.25, 2.0],
      3: [1, 1.25, 1.5, 2.0],
      4: [1, 1.25, 1.5, 2.0],
      5: [1, 1.25, 1.5, 1.875, 2.0],
    };
    const ratios = ratiosByTier[tier];
    const stepDelay = Math.max(0.055, 0.085 - (tier - 1) * 0.007);

    ratios.forEach((ratio, idx) => {
      const isPeak = idx === ratios.length - 1;
      const delay = idx * stepDelay;
      const freq = rootHz * ratio;
      const wave: OscillatorType = isPeak ? 'triangle' : tier >= 4 ? 'triangle' : 'square';
      const vol = isPeak ? 0.075 + tier * 0.006 : 0.038 + tier * 0.004;
      const dur = isPeak ? 0.24 + tier * 0.045 : 0.11;
      this.playTone(freq, dur, wave, vol, delay);
    });

    const peakDelay = (ratios.length - 1) * stepDelay;
    if (tier >= 3) {
      this.playTone(rootHz * 2.5, 0.26 + tier * 0.03, 'sine', 0.03 + tier * 0.004, peakDelay + 0.02);
    }
    if (tier >= 4) {
      this.playTone(rootHz * 3.0, 0.34, 'sine', 0.035, peakDelay + 0.05);
    }
    if (tier === 5) {
      this.playTone(rootHz * 2.0, 0.52, 'sine', 0.06, peakDelay + 0.04);
      this.playTone(rootHz * 2.5, 0.48, 'sine', 0.045, peakDelay + 0.08);
      this.playTone(rootHz * 3.0, 0.56, 'sine', 0.04, peakDelay + 0.12);
      this.playTone(rootHz * 4.0, 0.62, 'sine', 0.028, peakDelay + 0.16);
    }
  }

  auctionBid(): void {
    this.playTone(440, 0.08, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.14, 'sine', 0.08, 0.06);
  }

  wheelSpin(): void {
    for (let i = 0; i < 8; i++) {
      this.playTone(420 + i * 55, 0.05, 'sine', 0.05, i * 0.06);
    }
  }

  victory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this.playTone(n, 0.28, 'triangle', 0.09, idx * 0.12));
  }

  coinRain(): void {
    const freqs = [1174.66, 1318.51, 1567.98, 1760, 2093, 1567.98, 2349.32];
    freqs.forEach((f, idx) => {
      this.playTone(f, 0.11, 'sine', 0.06, idx * 0.055);
    });
  }

  fireworks(): void {
    this.playTone(220, 0.18, 'triangle', 0.08, 0);
    this.playTone(587.33, 0.22, 'sine', 0.075, 0.09);
    this.playTone(880, 0.26, 'triangle', 0.085, 0.16);
    this.playTone(1318.51, 0.36, 'sine', 0.075, 0.24);
    this.playTone(1760, 0.42, 'sine', 0.06, 0.32);
  }

  vaultOpen(): void {
    this.playTone(196, 0.14, 'triangle', 0.07, 0);
    this.playTone(261.63, 0.14, 'triangle', 0.07, 0.1);
    this.playTone(392, 0.18, 'triangle', 0.08, 0.2);
    this.playTone(783.99, 0.36, 'sine', 0.09, 0.32);
  }

  auctionReveal(): void {
    const chord = [440, 554.37, 659.25, 880, 1108.73];
    chord.forEach((f, idx) => {
      this.playTone(f, 0.32, idx % 2 === 0 ? 'triangle' : 'sine', 0.08, idx * 0.07);
    });
  }

  levelUp(): void {
    const arpeggio = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    arpeggio.forEach((f, idx) => {
      this.playTone(f, idx === arpeggio.length - 1 ? 0.5 : 0.16, 'triangle', 0.09, idx * 0.075);
    });
  }
}

export const soundFx = new SoundFX();

