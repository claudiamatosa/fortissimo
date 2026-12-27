import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { expect, test } from 'vitest';
import { EMPTY_SCORE } from '@/logic/project/newSong';
import { musicAlong } from './along';

const RATE = 1000;
const BAR = 3840;
const whole = (bar: number) => ({ start: bar * BAR, length: BAR, midi: 69 });
/** Two seconds a measure. The first violin has the first two, and the second one the last two. */
const score: Score = {
  ...EMPTY_SCORE,
  bpm: 120,
  notes: [whole(0), whole(1)],
  other: { violin: 2, notes: [whole(2), whole(3)] },
};
/** How loud each half second is. */
const loudness = (sound: Float32Array) =>
  Array.from({ length: Math.floor(sound.length / (RATE / 2)) }, (_, i) =>
    sound.slice((i * RATE) / 2, ((i + 1) * RATE) / 2).reduce((most, v) => Math.max(most, Math.abs(v)), 0),
  );
const isHeard = (sound: Float32Array) => loudness(sound).map((v) => v > 0.01);

test('plays the measure before, and is over a moment before the first beat', () => {
  const sound = musicAlong(score, 2, { own: 1 }, RATE);
  expect(sound).toHaveLength(2 * RATE);
  expect(isHeard(sound)).toEqual([true, true, true, true]);
  expect(Math.max(...sound.slice(-50))).toBe(0);
});

test('plays the other violin from the count to its last note', () => {
  const sound = musicAlong(score, 2, { other: 0.5 }, RATE);
  // One bar of count, in which it has nothing yet, and two of music.
  expect(sound).toHaveLength(6 * RATE);
  expect(isHeard(sound)).toEqual([...Array(4).fill(false), ...Array(8).fill(true)]);
  const loud = musicAlong(score, 2, { other: 1 }, RATE);
  expect(Math.max(...loudness(loud))).toBeCloseTo(2 * Math.max(...loudness(sound)), 5);
  // From the third measure on, it plays while the beats are counted.
  expect(isHeard(musicAlong(score, 3, { other: 1 }, RATE))).toEqual(Array(8).fill(true));
});

test('waits for the first beat at the beginning of the song', () => {
  const early = { ...score, other: { violin: 2 as const, notes: [whole(0)] } };
  expect(isHeard(musicAlong(early, 0, { other: 1 }, RATE))).toEqual([...Array(4).fill(false), ...Array(4).fill(true)]);
});

test('plays both, or nothing', () => {
  expect(isHeard(musicAlong(score, 2, { own: 1, other: 1 }, RATE))).toEqual(Array(12).fill(true));
  expect(musicAlong(score, 2, {}, RATE)).toHaveLength(0);
  expect(musicAlong({ ...score, other: undefined }, 2, { other: 1 }, RATE)).toHaveLength(0);
  expect(musicAlong(score, 0, { own: 1 }, RATE)).toHaveLength(0);
});
