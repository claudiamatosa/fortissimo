import type { Instrument } from '@claudiamatosa/fortissimo-core/score/instruments';
import type { TimedNote } from '@claudiamatosa/fortissimo-core/score/performance';
import { addPiano, lowerPeak, pianoSounds } from './render';

/** A note of the backing. Without an instrument, the piano plays it. */
export type EnsembleNote = TimedNote & { instrument?: Instrument };

interface Voice {
  /** How strong each harmonic is, from the lowest. Fewer and softer than those of the violin, which stays in front. */
  harmonics: number[];
  /** Several players are never quite together: each sounds this much higher than written, in hertz, and this loud. */
  players: { higher: number; level: number; vibrato: number }[];
  /** How far the pitch moves with the vibrato, as a share of it. */
  depth: number;
  /** How long a note takes to begin and to end, in seconds. */
  attack: number;
  release: number;
  level: number;
}

const VOICES: Record<Instrument, Voice> = {
  strings: {
    harmonics: [1, 0.5, 0.32, 0.2, 0.13, 0.08],
    players: [
      { higher: 0, level: 0.75, vibrato: 5.1 },
      { higher: 1, level: 0.25, vibrato: 5.9 },
    ],
    depth: 0.0025,
    attack: 0.06,
    release: 0.12,
    level: 0.075,
  },
  winds: {
    harmonics: [1, 0.25, 0.4, 0.1, 0.12],
    players: [{ higher: 0, level: 1, vibrato: 4.6 }],
    depth: 0.0012,
    attack: 0.035,
    release: 0.07,
    level: 0.07,
  },
};

const CYCLE = 4096;
/** The vibrato is slow, so it is worked out once in so many samples. Working out a sine for every one is slow. */
const STEADY = 64;
const cycles = new Map<string, Float32Array>();

/** One turn of the wave with the first `count` harmonics, worked out once. */
function cycleOf(instrument: Instrument, count: number) {
  const key = `${instrument} ${count}`;
  const known = cycles.get(key);
  if (known) return known;
  const harmonics = VOICES[instrument].harmonics.slice(0, count);
  const cycle = Float32Array.from({ length: CYCLE + 1 }, (_, i) =>
    harmonics.reduce((sum, weight, h) => sum + weight * Math.sin((2 * Math.PI * (h + 1) * i) / CYCLE), 0),
  );
  cycles.set(key, cycle);
  return cycle;
}

/** How long a note takes to work out, as the seconds of sound to add up. A held note doesn't fade as a piano does. */
export function ensembleSounds(note: EnsembleNote): number {
  if (!note.instrument) return pianoSounds(note);
  const { players, release } = VOICES[note.instrument];
  return players.length * (note.end - note.start + release);
}

function addHeld(out: Float32Array, note: TimedNote & { instrument: Instrument }, rate: number) {
  const voice = VOICES[note.instrument];
  const from = Math.max(0, Math.round(note.start * rate));
  const release = Math.round(note.end * rate);
  const fade = Math.round(voice.release * rate);
  // The song can end before the note has faded, or even before it is let go.
  const to = Math.min(out.length, release + fade);
  // A quick note begins faster, or it would end before it is heard.
  const attack = Math.max(1, Math.min(voice.attack * rate, (release - from) / 2));
  const pitch = 440 * 2 ** ((note.midi - 69) / 12);
  const count = voice.harmonics.filter((_, h) => pitch * (h + 1) < rate * 0.45).length;
  const cycle = cycleOf(note.instrument, count);
  for (const player of voice.players) {
    const level = voice.level * player.level;
    let phase = 0;
    for (let block = from; block < to; block += STEADY) {
      const t = (block - from) / rate;
      const vibrato = 1 + voice.depth * Math.min(1, t * 3) * Math.sin(2 * Math.PI * player.vibrato * t);
      const step = (CYCLE * (pitch + player.higher) * vibrato) / rate;
      const end = Math.min(to, block + STEADY);
      for (let i = block; i < end; i++) {
        const at = Math.floor(phase);
        const sample = cycle[at] + (phase - at) * (cycle[at + 1] - cycle[at]);
        const shape = Math.min(1, (i - from) / attack, (release + fade - i) / fade);
        out[i] += sample * level * shape;
        phase = (phase + step) % CYCLE;
      }
    }
  }
}

/** The parts of a backing together, each with the sound of its kind of instrument. */
export function renderEnsemble(notes: EnsembleNote[], duration: number, rate: number): Float32Array {
  const out = new Float32Array(Math.ceil(duration * rate));
  for (const note of notes) {
    const { instrument } = note;
    if (instrument) addHeld(out, { ...note, instrument }, rate);
    else addPiano(out, note, rate);
  }
  return lowerPeak(out);
}
