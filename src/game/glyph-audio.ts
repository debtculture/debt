/* Glyph Rain sounds, made on the fly with Web Audio. No files to load. */

import type { SoundName } from "./glyph-render";

export type SfxName = SoundName | "start";

export class Sfx {
  muted = false;
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  /** Call from a click or key press: browsers only allow sound after one. */
  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const out = ctx.createGain();
      out.gain.value = 0.16;
      out.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 0.6);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.ctx = ctx;
      this.out = out;
      this.noiseBuffer = buffer;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, to?: number) {
    const ctx = this.ctx;
    const out = this.out;
    if (!ctx || !out) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private noise(dur: number, vol: number, delay = 0, cutoff = 1200) {
    const ctx = this.ctx;
    const out = this.out;
    if (!ctx || !out || !this.noiseBuffer) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  play(name: SfxName, n = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== "running") return;
    switch (name) {
      case "start":
        this.tone(330, 0.12, "square", 0.22);
        this.tone(495, 0.12, "square", 0.22, 0.1);
        this.tone(660, 0.22, "square", 0.22, 0.2);
        break;
      case "coin":
        this.tone(988, 0.07, "square", 0.2);
        this.tone(1319, 0.15, "square", 0.2, 0.06);
        break;
      case "near":
        this.tone(1500, 0.06, "sine", 0.22, 0, 2200);
        break;
      case "hit":
        this.noise(0.28, 0.7, 0, 900);
        this.tone(180, 0.32, "sawtooth", 0.32, 0, 50);
        break;
      case "shieldBreak":
        this.tone(720, 0.26, "triangle", 0.3, 0, 200);
        this.noise(0.16, 0.3, 0, 3200);
        break;
      case "pickup":
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.1, "triangle", 0.26, i * 0.055));
        break;
      case "phase":
        [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.15, "square", 0.17, i * 0.08));
        this.tone(98, 0.7, "sawtooth", 0.28, 0, 49);
        break;
      case "mult":
        this.tone(440 + n * 60, 0.1, "square", 0.2);
        this.tone(660 + n * 80, 0.14, "square", 0.18, 0.07);
        break;
      case "dash":
        this.noise(0.12, 0.28, 0, 2600);
        this.tone(500, 0.1, "sine", 0.1, 0, 1400);
        break;
      case "ready":
        this.tone(1760, 0.05, "sine", 0.12);
        this.tone(2349, 0.08, "sine", 0.1, 0.045);
        break;
      case "death":
        this.tone(330, 0.95, "sawtooth", 0.32, 0, 40);
        this.noise(0.7, 0.45, 0.04, 600);
        break;
      case "wall":
        this.tone(784, 0.08, "square", 0.16);
        this.tone(1046, 0.12, "square", 0.16, 0.06);
        break;
    }
  }
}
