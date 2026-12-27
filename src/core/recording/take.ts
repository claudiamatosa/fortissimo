import { barLength, barStart, measureAt, meterAt, totalLength } from '@claudiamatosa/fortissimo-core/score/bars';
import { addMeasure, type Edit, place, setKey } from '@claudiamatosa/fortissimo-core/score/edit';
import { split } from '@claudiamatosa/fortissimo-core/score/items';
import { usualLateness, writeRhythm } from '@claudiamatosa/fortissimo-core/score/rhythm';
import { findKey, violinRange } from '@claudiamatosa/fortissimo-core/score/score';
import { LOWEST } from '@claudiamatosa/fortissimo-core/score/spelling';
import { SIXTEENTH } from '@claudiamatosa/fortissimo-core/score/ticks';
import type { Key, Score, SungNote } from '@claudiamatosa/fortissimo-core/score/types';

/** One recording in a song that is written here. The sound itself is kept apart, under the same name. */
export interface Take {
  id: string;
  /** Where in the score it begins, in ticks. */
  start: number;
  /** The tempo of the clicks, in quarter notes a minute. */
  bpm: number;
  /** How much of the sound is before the first beat, in seconds. */
  lead: number;
  /** What was heard, in seconds from the first beat. */
  notes: SungNote[];
}

/** Simple rhythms, or close to how it was sung. */
export type TakeStyle = 'easy' | 'sung';
const LEVELS = { easy: 'Beginner', sung: 'Expert' } as const;

/** The highest note a tune is moved to as a whole: C6, which is still close to first position. */
const HIGHEST = 84;

/** An empty page in C major gets its key from what is sung. Any other was chosen. */
export const hasOwnKey = ({ notes, other, key }: Pick<Score, 'notes' | 'other' | 'key'>) =>
  notes.length > 0 || Boolean(other?.notes.length) || key.fifths !== 0 || key.minor;

/** From this many notes on, writeRhythm finds the delay itself. */
const MANY = 8;
/** The longest delay that is evened out, in sixteenths. More than that is a rhythm. */
const LATEST = 0.9;
/** People often sing a little before a click. */
const EARLIEST = -0.5;
const AGREED = 0.8;

/**
 * How late a recording is, in seconds. The clicks are exact, so even a few notes that agree say how long the sound took
 * to arrive, which not every browser reports.
 */
export function delayOf(notes: SungNote[], bpm: number) {
  const sixteenth = 15 / bpm;
  const onsets = notes.map((n) => n.start / sixteenth);
  if (notes.length >= MANY) return usualLateness(onsets) * sixteenth;
  let [x, y] = [0, 0];
  for (const onset of onsets) {
    x += Math.cos(Math.PI * onset);
    y += Math.sin(Math.PI * onset);
  }
  const late = Math.atan2(y, x) / Math.PI;
  return Math.hypot(x, y) / notes.length >= AGREED && late >= EARLIEST && late <= LATEST ? late * sixteenth : 0;
}

/**
 * Moves a tune by whole octaves, and only when it doesn't fit the violin as it is. Songs go to a comfortable middle
 * instead, but here someone chose where to sing or play.
 */
export function toViolin(pitches: number[]) {
  const fits = (shift: number) => pitches.every((p) => p + shift >= LOWEST && p + shift <= HIGHEST);
  const shift = [0, 12, 24, -12, 36].find(fits);
  return shift === undefined ? violinRange(pitches, HIGHEST) : (pitch: number) => pitch + shift;
}

/** The longest end of a note that is left out, so that it is one note and not two that are joined. */
const TAIL = 2 * SIXTEENTH;

/** Ends a note a little earlier where only its last moment would have to be joined on, as after a bar line. */
function simpler(score: Score, { start, length }: { start: number; length: number }) {
  const pieces = split(start, start + length, score, true);
  const last = pieces.at(-1)!.length;
  return pieces.length > 1 && last <= TAIL && length - last >= 2 * TAIL ? length - last : length;
}

/**
 * Writes a recording into the score. It takes the place of what was in its measures, up to the last one it has a note
 * in, and the score gets as many measures as it needs. `canGrow` says whether there can be one more.
 * An empty page gets the key of what was sung, unless another is given.
 */
export function writeTake(
  score: Score,
  { start, bpm, notes }: Pick<Take, 'start' | 'bpm' | 'notes'>,
  style: TakeStyle,
  canGrow: (score: Score) => boolean,
  key: Key = hasOwnKey(score) ? score.key : findKey(notes),
): Edit {
  if (!notes.length) return { score, at: start, removed: 0, shortened: 0 };
  const beats = Math.ceil((notes.at(-1)!.end * bpm) / 60) + 2;
  const grid = { beats: Array.from({ length: beats }, (_, i) => (i * 60) / bpm), beatsPerBar: 4, bpm };
  const delay = notes.length < MANY ? delayOf(notes, bpm) : 0;
  const onTime = notes.map((n) => ({ ...n, start: Math.max(0, n.start - delay), end: n.end - delay }));
  const rhythm = writeRhythm(onTime, grid, LEVELS[style]);
  const onViolin = toViolin(rhythm.map((n) => n.midi));
  const written = rhythm.map((n) => ({
    start: start + n.start * SIXTEENTH,
    length: n.length * SIXTEENTH,
    midi: onViolin(n.midi),
  }));
  const last = written.at(-1)!;

  let next = key === score.key ? score : setKey(score, key);
  while (totalLength(next) <= last.start + last.length && canGrow(next)) next = addMeasure(next).score;
  const end = totalLength(next);
  const measure = measureAt(next, Math.min(end, last.start + last.length) - 1);
  const until = barStart(next, measure) + barLength(meterAt(next, measure));
  // One long rest takes everything out, and the notes are written over it.
  const cleared = place(next, { start, length: until - start });
  const { removed, shortened } = cleared;
  const page = next;
  next = written
    .filter((note) => note.start < end)
    .map((note) => (style === 'easy' ? { ...note, length: simpler(page, note) } : note))
    .reduce((now, note) => place(now, note).score, cleared.score);
  return {
    score: { ...next, rests: (next.rests ?? []).filter((r) => r.start < start || r.start >= until) },
    at: start,
    removed,
    shortened,
  };
}
