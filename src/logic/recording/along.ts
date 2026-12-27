import { barLength, barStart, meterAt } from '@claudiamatosa/fortissimo-core/score/bars';
import { endOf, soundingNotes } from '@claudiamatosa/fortissimo-core/score/items';
import { TICKS_PER_QUARTER } from '@claudiamatosa/fortissimo-core/score/ticks';
import type { Score, WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import { renderViolin } from '@/logic/audio/render';

/** The violin that is being recorded stops this long before the first beat, so that the microphone doesn't hear it. */
const QUIET_BEFORE = 0.12;

interface Levels {
  /** The violin that is recorded, in the measure before. From 0 to 1, and without one it isn't heard. */
  own?: number;
  /** The other violin, from the measure before to its end. */
  other?: number;
}

/** What is heard while someone records, from the beginning of the measure that is counted. */
export function musicAlong(score: Score, measure: number, { own, other }: Levels, rate: number): Float32Array {
  const bar = barLength(meterAt(score, measure));
  const first = barStart(score, measure);
  const from = first - bar;
  const seconds = (ticks: number) => (ticks * 60) / (TICKS_PER_QUARTER * score.bpm);
  const play = (notes: WrittenNote[], until: number, level: number, quiet = 0) => {
    const timed = soundingNotes(notes).flatMap((note) => {
      const [start, end] = [Math.max(note.start, from), Math.min(endOf(note), until)];
      return end > start ? [{ start: seconds(start - from), end: seconds(end - from) - quiet, midi: note.midi }] : [];
    });
    if (!timed.length) return [];
    return [renderViolin(timed, seconds(until - from), rate).map((v) => v * level)];
  };
  // Where the measure before is in another time signature, it wouldn't end with the count.
  const isEven = measure > 0 && barLength(meterAt(score, measure - 1)) === bar;
  const line = score.other?.notes ?? [];
  const last = line.length ? Math.max(first, endOf(line.at(-1)!)) : first;
  const parts = [
    ...(own !== undefined && isEven ? play(score.notes, first, own, QUIET_BEFORE) : []),
    ...(other !== undefined ? play(line, last, other) : []),
  ];
  const sound = new Float32Array(Math.max(0, ...parts.map((part) => part.length)));
  for (const part of parts) for (let i = 0; i < part.length; i++) sound[i] += part[i];
  return sound;
}
