import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { expect, test } from 'vitest';
import { expectedHeight } from './expectedHeight';

/** Eight bars with the same number of notes in each. */
const bars = (notes: number): Score => ({
  notes: Array.from({ length: 8 * notes }, (_, i) => ({ start: (i * 3840) / notes, length: 3840 / notes, midi: 67 })),
  key: { tonic: 0, minor: false, fifths: 0, scale: [] },
  meters: [{ measure: 0, beats: 4, beatType: 4 }],
  bpm: 120,
  measures: 8,
});

// The heights that the notation library gave, in a browser.
test.each([
  [4, 296, 407],
  [4, 466, 413],
  [4, 576, 413],
  [4, 736, 304],
  [4, 1216, 195],
  [8, 296, 756],
  [8, 466, 971],
  [8, 576, 535],
  [8, 736, 447],
  [8, 1216, 317],
  [8, 1856, 208],
  [1, 466, 304],
  [1, 736, 195],
])('comes close for %s notes a bar, %s pixels wide', (notes, width, drawn) => {
  expect(Math.abs(expectedHeight(bars(notes), 1, 8, width) - drawn)).toBeLessThanOrEqual(40);
});

test('counts only the bars that are shown', () => {
  expect(expectedHeight(bars(4), 3, 4, 736)).toBeLessThan(expectedHeight(bars(4), 1, 8, 736));
});
