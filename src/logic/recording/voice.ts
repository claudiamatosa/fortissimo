import { SAMPLE_RATE } from '@claudiamatosa/fortissimo-core/audio/types';
import { secondsAt } from '@claudiamatosa/fortissimo-core/score/rhythm';
import { TICKS_PER_QUARTER } from '@claudiamatosa/fortissimo-core/score/ticks';
import type { BeatGrid } from '@claudiamatosa/fortissimo-core/score/types';
import { stretcher } from '@/logic/audio/stretch';
import type { VoicePiece } from './pieces';
import { HEARD_PER_SECOND, PitchFinder } from './pitch';
import { delayOf, type Take, toViolin } from './take';

/** Where pieces begin and end, they fade for this long, so that no click is heard. In seconds. */
const FADE = 0.01;
/** A little of what is before the first beat, as a first consonant is early. In seconds. */
const BEFORE = 0.12;
/** How loud the loudest moment becomes, and the most that quiet singing is raised. */
const LOUDEST = 0.8;
const MOST_GAIN = 8;

const secondsIn = (ticks: number, bpm: number) => (ticks * 60) / (bpm * TICKS_PER_QUARTER);
/** Where the first beat is in the sound. What was sung late is put on the beat, as the notes are. */
const firstBeat = (take: Take) => take.lead + delayOf(take.notes, take.bpm);

/** Cuts a piece where the speed changes, as each part of it is played at one speed. `changes` are in ticks. */
function cutAt(piece: VoicePiece, changes: number[]): VoicePiece[] {
  const end = piece.at + piece.length;
  const starts = [piece.at, ...changes.filter((at) => at > piece.at && at < end)];
  return starts.map((at, i) => ({
    ...piece,
    at,
    from: piece.from + at - piece.at,
    length: (starts[i + 1] ?? end) - at,
  }));
}

/**
 * All the recordings in a score as one sound, at the rate of songs and in time with the beats of the song. `changes`
 * are the places where another speed starts, in ticks.
 */
export function mixVoice(
  pieces: VoicePiece[],
  takes: Take[],
  sounds: Record<string, Float32Array>,
  { grid, changes = [] }: { grid: BeatGrid; changes?: number[] },
  duration: number,
): Float32Array {
  const out = new Float32Array(Math.ceil(duration * SAMPLE_RATE));
  const gains = new Map<string, number>();
  for (const { take: id, at, from, length } of pieces.flatMap((piece) => cutAt(piece, changes))) {
    const take = takes.find((t) => t.id === id);
    const sound = sounds[id];
    if (!take || !sound) continue;
    let gain = gains.get(id);
    if (gain === undefined) {
      gain = Math.min(MOST_GAIN, LOUDEST / (sound.reduce((most, v) => Math.max(most, Math.abs(v)), 0) || 1));
      gains.set(id, gain);
    }
    const first = secondsAt(grid, at);
    const seconds = secondsAt(grid, at + length) - first;
    const speed = secondsIn(length, take.bpm) / seconds;
    const before = from === 0 ? Math.min(BEFORE, Math.max(0, first)) : 0;
    const start = Math.round((first - before) * SAMPLE_RATE);
    const size = Math.min(out.length - start, Math.round((before + seconds) * SAMPLE_RATE));
    if (size <= 0) continue;
    const [heard] = stretcher(
      [sound],
      SAMPLE_RATE,
      speed,
      firstBeat(take) + secondsIn(from, take.bpm) - before * speed,
    ).read(size);
    const fade = Math.min(size >> 1, Math.round(FADE * SAMPLE_RATE));
    for (let i = 0; i < size; i++) out[start + i] += heard[i] * gain * Math.min(1, (i + 1) / fade, (size - i) / fade);
  }
  return out;
}

/** Half of the sound that a pitch is found in, as the pitch is that of its middle. In seconds. */
const MIDDLE = 0.035;
/** Evens out single wrong moments, in hundredths of a second to each side. */
const AROUND = 3;
/** Anything shorter is a noise, in hundredths of a second. */
const SHORTEST = 6;

/**
 * The exact pitch every hundredth of a second, and 0 in silence. It takes a moment for a long recording, so the page
 * gets a turn after each second of sound.
 */
export async function tracePitch(sound: Float32Array, signal: AbortSignal): Promise<Float32Array> {
  const finder = new PitchFinder(SAMPLE_RATE);
  for (let at = 0; at < sound.length; at += SAMPLE_RATE) {
    finder.add(sound.subarray(at, at + SAMPLE_RATE));
    await new Promise((resolve) => setTimeout(resolve, 0));
    signal.throwIfAborted();
  }
  const { heard } = finder;
  const trace = Float32Array.from(heard, ({ pitch }, i) => {
    if (!pitch) return 0;
    const near = heard.slice(Math.max(0, i - AROUND), i + AROUND + 1).flatMap((h) => h.pitch || []);
    return near.sort((a, b) => a - b)[near.length >> 1];
  });
  let from = 0;
  for (let i = 1; i <= trace.length; i++) {
    const goesOn = i < trace.length && trace[i] > 0 && Math.abs(trace[i] - trace[i - 1]) < 2;
    if (goesOn) continue;
    if (i - from < SHORTEST) trace.fill(0, from, i);
    from = i;
  }
  return trace;
}

/** A place in the score, in ticks, and the exact pitch there. */
export type VoicePoint = [at: number, pitch: number];
const EVERY = 2;

/** The lines to draw for a piece, one for each stretch without silence, in the octave its notes are written in. */
export function linesOf(piece: VoicePiece, take: Take, trace: Float32Array): VoicePoint[][] {
  const move = toViolin(take.notes.map((n) => n.midi));
  const beat = firstBeat(take);
  const lines: VoicePoint[][] = [];
  let line: VoicePoint[] = [];
  const finish = () => {
    if (line.length > 1) lines.push(line);
    line = [];
  };
  for (let i = 0; i < trace.length; i += EVERY) {
    const seconds = i / HEARD_PER_SECOND + MIDDLE - beat;
    const ticks = (seconds * take.bpm * TICKS_PER_QUARTER) / 60 - piece.from;
    if (ticks < 0) continue;
    if (ticks >= piece.length) break;
    const pitch = trace[i];
    const last = line.at(-1);
    if (!pitch) {
      finish();
      continue;
    }
    const near = Math.round(pitch);
    const written = pitch + move(near) - near;
    if (last && Math.abs(last[1] - written) > 6) finish();
    line.push([piece.at + ticks, written]);
  }
  finish();
  return lines;
}
