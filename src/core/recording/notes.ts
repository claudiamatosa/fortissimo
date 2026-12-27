import { cleanMelody } from '@claudiamatosa/fortissimo-core/score/melody';
import { findKey } from '@claudiamatosa/fortissimo-core/score/score';
import type { Key, SungNote } from '@claudiamatosa/fortissimo-core/score/types';
import { HEARD_PER_SECOND, type Heard } from './pitch';

/** Wide enough to even out vibrato, in hundredths of a second to each side. */
const VIBRATO = 9;
/** How much quieter than the usual level is a pause. */
const PAUSE = 0.12;
/** The same note again has a dip before it, to below this share of the sound around it. */
const DIP = 0.45;
const AROUND_DIP = 12;
/** Shorter than this is a slide or a noise, in hundredths of a second. */
const SHORTEST = 7;
/** Pieces of one note this close are joined, when one of them is short. In seconds. */
const GAP = 0.1;
const SHORT = 0.14;
const SHORTEST_NOTE = 0.09;
/** Further than this from a note, in half steps, the key decides. */
const BETWEEN = 0.25;

/** A short note this far from both notes around it is an overtone or a squeak of the bow, in half steps. */
const FAR = 9;
const SQUEAK = 0.18;

const isSqueak = (note: SungNote, before?: SungNote, after?: SungNote) =>
  Boolean(before && after) &&
  note.end - note.start < SQUEAK &&
  [before, after].every((other) => Math.abs(other!.midi - note.midi) >= FAR);

const middle = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];

/** How far everything is from being in tune, in half steps, from all the pitches together. */
function tuningOf(pitches: number[]) {
  let x = 0;
  let y = 0;
  for (const pitch of pitches) {
    x += Math.cos(2 * Math.PI * pitch);
    y += Math.sin(2 * Math.PI * pitch);
  }
  return Math.atan2(y, x) / (2 * Math.PI);
}

/** Splits what was heard where the pitch settles on another note, or where the sound dips. */
function split(heard: Heard[]): SungNote[] {
  const steady = heard.map(({ pitch }, i) => {
    if (!pitch) return 0;
    const near = heard.slice(Math.max(0, i - VIBRATO), i + VIBRATO + 1).flatMap((h) => h.pitch || []);
    return near.length > VIBRATO / 2 ? middle(near) : 0;
  });
  const tuning = tuningOf(steady.filter(Boolean));
  const levels = heard.map((h) => h.level);
  const usual = [...levels].sort((a, b) => a - b)[Math.floor(levels.length * 0.7)] ?? 0;
  const notes = steady.map((pitch, i) => (pitch && levels[i] > usual * PAUSE ? Math.round(pitch - tuning) : 0));
  const dips = (i: number) =>
    levels[i] <
    DIP *
      Math.min(Math.max(...levels.slice(Math.max(0, i - AROUND_DIP), i)), Math.max(...levels.slice(i, i + AROUND_DIP)));
  const found: SungNote[] = [];
  let from = 0;
  for (let i = 1; i <= notes.length; i++) {
    if (i < notes.length && notes[i] === notes[from] && !(i - from > SHORTEST && notes[i] && dips(i))) continue;
    if (notes[from] && i - from >= SHORTEST)
      found.push({ start: from / HEARD_PER_SECOND, end: i / HEARD_PER_SECOND, midi: notes[from] });
    from = i;
  }
  return found;
}

/**
 * The notes in what was heard. A note between two pitches follows the key, which is worked out from all of them when
 * the song doesn't have one yet.
 */
export function notesIn(heard: Heard[], songKey?: Key): SungNote[] {
  const rough = cleanMelody(split(heard).filter((n, i, all) => !isSqueak(n, all[i - 1], all[i + 1])));
  if (!rough.length) return [];
  const exact = rough.map(({ start, end, midi }) => {
    // Without the beginning and the end, which slide.
    const [from, to] = [start + (end - start) * 0.2, start + (end - start) * 0.9];
    const pitches = heard
      .slice(Math.round(from * HEARD_PER_SECOND), Math.round(to * HEARD_PER_SECOND))
      .flatMap(({ pitch }) => (Math.abs(pitch - midi) < 1.5 ? pitch : []));
    return { start, end, pitch: middle(pitches) ?? midi };
  });
  const tuning = tuningOf(exact.map((n) => n.pitch));
  const { scale } = songKey ?? findKey(rough);
  const isInKey = (midi: number) => scale.includes(midi % 12);
  const notes: SungNote[] = [];
  for (const { start, end, pitch } of exact) {
    const inTune = pitch - tuning;
    const nearest = Math.round(inTune);
    const other = inTune > nearest ? nearest + 1 : nearest - 1;
    const isBetween = Math.abs(inTune - nearest) > BETWEEN;
    const midi = isBetween && !isInKey(nearest) && isInKey(other) ? other : nearest;
    const last = notes.at(-1);
    const isPiece = last && (end - start < SHORT || last.end - last.start < SHORT);
    if (isPiece && last.midi === midi && start - last.end < GAP) last.end = end;
    else notes.push({ start, end, midi });
  }
  return notes.filter((n) => n.end - n.start >= SHORTEST_NOTE);
}
