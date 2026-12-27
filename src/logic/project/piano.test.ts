import { SAMPLE_RATE } from '@claudiamatosa/fortissimo-core/audio/types';
import { expect, test } from 'vitest';
import { pianoBacking, playable } from './piano';

const grid = { beats: Array.from({ length: 61 }, (_, i) => i), beatsPerBar: 4, bpm: 60 };
const note = { start: 0, length: 4 * 960, midi: 57 };
/** Notes held for a minute each, which is too long for this many strings, but not for pianos that fade. */
const held = Array.from({ length: 200 }, (_, i) => ({
  start: 0,
  length: 60 * 960,
  midi: 40 + (i % 40),
  instrument: 'strings' as const,
}));

test('plays strings as strings, and a part without an instrument as the piano', () => {
  const late = (sound: Float32Array) => Math.max(...sound.slice(3.5 * SAMPLE_RATE, 3.7 * SAMPLE_RATE).map(Math.abs));
  const strings = pianoBacking([{ ...note, instrument: 'strings' }], grid, 5)!.left;
  expect(late(strings)).toBeGreaterThan(10 * late(pianoBacking([note], grid, 5)!.left));
});

test('has no backing without notes', () => expect(pianoBacking([], grid, 5)).toBeUndefined());

test('leaves notes as they are when their sound doesn’t take long to make', () => {
  const notes = [{ ...note, instrument: 'winds' as const }];
  expect(playable(notes, grid)).toBe(notes);
});

test('goes back to the piano where strings would take too long, and to nothing where the piano would too', () => {
  expect(playable(held, grid)).toEqual(held.map(({ instrument: _, ...rest }) => rest));
  expect(playable(Array.from({ length: 20 }, () => held).flat(), grid)).toBeUndefined();
});
