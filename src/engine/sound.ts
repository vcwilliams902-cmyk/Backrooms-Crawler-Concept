import { BiomeId } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal: number = 0.08,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playStep(biome: BiomeId, inWater: boolean) {
    if (inWater) {
      this.tone(260, 0.09, 'sine', 0.06, 480);
      return;
    }
    if (biome === 'bathhouse') {
      this.tone(190, 0.06, 'triangle', 0.05, 110);
    } else if (biome === 'apartments') {
      this.tone(145, 0.07, 'square', 0.035, 95);
    } else if (biome === 'dreamcore') {
      this.tone(220, 0.05, 'sine', 0.035, 160);
    } else {
      // Damp commercial carpet thud
      this.tone(105, 0.06, 'triangle', 0.05, 68);
    }
  }

  playTurn() {
    this.tone(180, 0.035, 'sine', 0.025, 140);
  }

  playDoor() {
    this.tone(160, 0.11, 'sawtooth', 0.045, 90);
    setTimeout(() => this.tone(240, 0.07, 'triangle', 0.04, 180), 55);
  }

  playDice() {
    this.tone(520, 0.04, 'square', 0.03, 380);
    setTimeout(() => this.tone(640, 0.04, 'square', 0.03, 460), 45);
  }

  playHit(crit: boolean = false) {
    this.tone(crit ? 280 : 170, crit ? 0.18 : 0.12, 'sawtooth', 0.08, 55);
    if (crit) {
      setTimeout(() => this.tone(540, 0.16, 'triangle', 0.07, 720), 60);
    }
  }

  playMiss() {
    this.tone(260, 0.09, 'sine', 0.04, 120);
  }

  playDamage() {
    this.tone(130, 0.16, 'sawtooth', 0.08, 52);
  }

  playScavenge() {
    this.tone(360, 0.07, 'triangle', 0.05, 520);
    setTimeout(() => this.tone(480, 0.08, 'triangle', 0.045, 640), 75);
  }

  playWater() {
    this.tone(420, 0.1, 'sine', 0.06, 680);
    setTimeout(() => this.tone(560, 0.12, 'sine', 0.05, 780), 90);
  }

  playBuild() {
    this.tone(190, 0.08, 'square', 0.05, 130);
    setTimeout(() => this.tone(280, 0.09, 'triangle', 0.05, 220), 90);
  }

  playVictory() {
    const notes = [330, 440, 554, 659];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, 0.22, 'triangle', 0.07), i * 110);
    });
  }
}

export const sound = new SoundEngine();
