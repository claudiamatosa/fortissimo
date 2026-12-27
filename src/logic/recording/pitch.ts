import { halveSampleRate } from '@claudiamatosa/fortissimo-core/engine/signal';

/** What is heard at one moment, every hundredth of a second. */
export interface Heard {
  /** The exact pitch, where 69 is A4, or 0 when there is none. */
  pitch: number;
  /** How loud it is, from 0 to 1. */
  level: number;
}

export const HEARD_PER_SECOND = 100;
/** The sound that each pitch is found in, in samples at half the rate: long enough for two waves of a low voice. */
const WINDOW = 1024;
/** The lowest and highest pitches that are looked for, in hertz. Below and above what people sing and violins play. */
const LOWEST = 70;
const HIGHEST = 2200;
/** Quieter than this is silence. */
const SILENT = 0.004;
/** How much a sound may differ from itself one wave later. Noise differs more. */
const UNSURE = 0.15;
/** More than the filter of halveSampleRate looks around each sample. */
const AROUND = 64;

/**
 * Finds the pitch of one voice or instrument while it goes on, without a model. It looks for how long a wave takes to
 * come back, as in the YIN method: https://doi.org/10.1121/1.1458024
 */
export class PitchFinder {
  readonly heard: Heard[] = [];
  private samples = new Float32Array(0);
  /** How many samples went before those that are kept. */
  private dropped = 0;
  private readonly rate: number;
  private readonly hop: number;
  private readonly longest: number;

  constructor(readonly sampleRate: number) {
    this.rate = sampleRate / 2;
    this.hop = this.rate / HEARD_PER_SECOND;
    this.longest = Math.ceil(this.rate / LOWEST);
  }

  /** Takes the next piece of sound. The end of it waits for what comes after. */
  add(piece: Float32Array) {
    const all = new Float32Array(this.samples.length + piece.length);
    all.set(this.samples);
    all.set(piece, this.samples.length);
    const half = halveSampleRate(all);
    // In samples at half the rate, from the first that is kept.
    const offset = this.dropped / 2;
    const ready = half.length - AROUND / 2 - WINDOW - this.longest;
    for (;;) {
      const at = Math.round(this.heard.length * this.hop) - offset;
      if (at > ready) break;
      this.heard.push(this.hear(half, at));
    }
    // Always an even number, so that every second sample stays the same one.
    const next = 2 * Math.floor(Math.round(this.heard.length * this.hop) - offset) - AROUND;
    const drop = Math.max(0, Math.min(all.length, next - (next % 2)));
    this.samples = all.slice(drop);
    this.dropped += drop;
  }

  private hear(sound: Float32Array, at: number): Heard {
    let energy = 0;
    for (let i = 0; i < WINDOW; i++) energy += sound[at + i] ** 2;
    const level = Math.sqrt(energy / WINDOW);
    if (level < SILENT) return { pitch: 0, level };
    const shortest = Math.floor(this.rate / HIGHEST);
    const difference = new Float32Array(this.longest + 1);
    let sum = 0;
    for (let lag = 1; lag <= this.longest; lag++) {
      let d = 0;
      // Every second sample says enough.
      for (let i = 0; i < WINDOW; i += 2) d += (sound[at + i] - sound[at + i + lag]) ** 2;
      sum += d;
      difference[lag] = sum ? (d * lag) / sum : 1;
    }
    let lag = shortest;
    while (lag < this.longest && difference[lag] >= UNSURE) lag++;
    if (lag >= this.longest) return { pitch: 0, level };
    while (lag + 1 < this.longest && difference[lag + 1] < difference[lag]) lag++;
    const [before, here, after] = [difference[lag - 1], difference[lag], difference[lag + 1]];
    const wave = lag + (before - after) / (2 * (before - 2 * here + after) || 1);
    return { pitch: 69 + 12 * Math.log2(this.rate / wave / 440), level };
  }
}
