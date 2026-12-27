import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { describe, expect, test } from 'vitest';
import { EMPTY_SCORE } from '@/logic/project/newSong';
import { writeTake } from './take';

const Q = 960;
/** Crotchets at 60 a minute, each a little late and a little short, as [beat, length, pitch]. */
const sung = (notes: [beat: number, length: number, midi: number][]) =>
  notes.map(([beat, length, midi]) => ({ start: beat + 0.04, end: beat + length - 0.03, midi }));
const take = (notes: [number, number, number][], start = 0) => ({ start, bpm: 60, notes: sung(notes) });
const shape = ({ notes }: Score) => notes.map((n) => [n.start / Q, n.length / Q, n.midi]);
const always = () => true;
const D = [62, 64, 66, 67, 69, 71, 73, 74].map((midi, i): [number, number, number] => [i, 1, midi]);

test('writes on an empty page, in the key of what was sung', () => {
  const { score } = writeTake(EMPTY_SCORE, take(D), 'easy', always);
  expect(shape(score)).toEqual(D.map(([beat, length, midi]) => [beat, length, midi]));
  expect(score.key).toMatchObject({ fifths: 2, minor: false });
  expect(score.measures).toBe(4);
});

test('keeps a key that someone chose', () => {
  const key = { tonic: 5, minor: false, fifths: -1, scale: [5, 7, 9, 10, 0, 2, 4] };
  expect(writeTake({ ...EMPTY_SCORE, key }, take(D), 'easy', always).score.key).toBe(key);
});

test('moves a low voice up by whole octaves', () => {
  const low = D.map(([beat, length, midi]): [number, number, number] => [beat, length, midi - 24]);
  expect(writeTake(EMPTY_SCORE, take(low), 'easy', always).score.notes.map((n) => n.midi)).toEqual([
    62, 64, 66, 67, 69, 71, 73, 74,
  ]);
});

test('stays closer to the rhythm when asked to', () => {
  const notes: [number, number, number][] = [
    [0, 0.75, 62],
    [0.75, 0.25, 64],
    [1, 1, 66],
    [2, 1, 67],
  ];
  expect(shape(writeTake(EMPTY_SCORE, take(notes), 'sung', always).score).slice(0, 2)).toEqual([
    [0, 0.75, 62],
    [0.75, 0.25, 64],
  ]);
  const easy = shape(writeTake(EMPTY_SCORE, take(notes), 'easy', always).score);
  expect(easy.every(([start, length]) => start % 0.5 === 0 && length % 0.5 === 0)).toBe(true);
});

test('takes the place of its own measures only', () => {
  const full: Score = {
    ...EMPTY_SCORE,
    notes: Array.from({ length: 16 }, (_, i) => ({ start: i * Q, length: Q, midi: 72 })),
  };
  const edit = writeTake(
    full,
    take(
      [
        [0, 1, 64],
        [1, 1, 65],
      ],
      4 * Q,
    ),
    'easy',
    always,
  );
  expect(edit).toMatchObject({ at: 4 * Q, removed: 4 });
  expect(shape(edit.score).slice(3, 8)).toEqual([
    [3, 1, 72],
    [4, 1, 64],
    [5, 1, 65],
    [8, 1, 72],
    [9, 1, 72],
  ]);
  // What is left of the measure is an ordinary silence, not a rest that someone placed.
  expect(edit.score.rests).toEqual([]);
});

test('gets as many measures as it needs, and one to go on in', () => {
  const long = Array.from({ length: 20 }, (_, i): [number, number, number] => [i, 1, 62 + (i % 3)]);
  expect(writeTake(EMPTY_SCORE, take(long), 'easy', always).score.measures).toBe(6);
  // Or as many as there can be.
  const { score } = writeTake(EMPTY_SCORE, take(long), 'easy', () => false);
  expect([score.measures, score.notes.length]).toEqual([4, 16]);
});

test('changes nothing when nothing was heard', () => {
  expect(writeTake(EMPTY_SCORE, take([]), 'easy', always).score).toBe(EMPTY_SCORE);
});

test('keeps the octave of what already fits the violin', () => {
  const low = [55, 57, 59, 60].map((midi, i): [number, number, number] => [i, 1, midi]);
  for (const notes of [low, low.slice(0, 1)])
    expect(writeTake(EMPTY_SCORE, take(notes), 'easy', always).score.notes.map((n) => n.midi)).toEqual(
      notes.map(([, , midi]) => midi),
    );
  // A tune with a wider range than that has only its last notes moved.
  const wide = writeTake(
    EMPTY_SCORE,
    take([
      [0, 1, 40],
      [1, 1, 60],
      [2, 1, 90],
    ]),
    'easy',
    always,
  );
  expect(wide.score.notes.every((n) => n.midi >= 55 && n.midi <= 84)).toBe(true);
});

test('evens out a delay in a few notes, and not a rhythm between the beats', () => {
  const late = (by: number, beats: number[]) => ({
    start: 0,
    bpm: 60,
    notes: beats.map((beat) => ({ start: beat + by, end: beat + by + 0.9, midi: 62 })),
  });
  const starts = (written: Parameters<typeof writeTake>[1]) =>
    writeTake(EMPTY_SCORE, written, 'sung', always).score.notes.map((n) => n.start / Q);
  expect(starts(late(0.2, [0, 1, 2, 3]))).toEqual([0, 1, 2, 3]);
  expect(starts(late(0, [0.25, 1.25, 2.25]))).toEqual([0.25, 1.25, 2.25]);
});

describe('notes that are held a little too long', () => {
  /** Crotchets last a second, and `held` are the ends in quarters. */
  const write = (notes: [start: number, end: number][], style: 'easy' | 'sung') =>
    writeTake(
      EMPTY_SCORE,
      { start: 0, bpm: 60, notes: notes.map(([start, end], i) => ({ start, end, midi: 62 + i })) },
      style,
      () => true,
    ).score.notes.map((n) => n.length / 960);

  test('are one note that is easy to read, instead of two that are joined', () => {
    // Half a beat more than a minim, and half a beat over the bar line.
    expect(
      write(
        [
          [0, 2.5],
          [2.5, 3],
          [3, 4],
        ],
        'easy',
      )[0],
    ).toBe(2);
    expect(
      write(
        [
          [0, 1],
          [1, 2],
          [2, 4.5],
          [4.5, 5],
        ],
        'easy',
      )[2],
    ).toBe(2);
  });

  test('stay as long as they were in the rhythm that was sung', () => {
    expect(
      write(
        [
          [0, 2.5],
          [2.5, 3],
          [3, 4],
        ],
        'sung',
      )[0],
    ).toBe(2.5);
  });

  test('keep a note that is really held into the next measure', () => {
    expect(
      write(
        [
          [0, 1],
          [1, 2],
          [2, 3],
          [3, 5],
          [5, 6],
        ],
        'easy',
      )[3],
    ).toBe(2);
  });
});
