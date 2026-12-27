import { expect, test } from 'vitest';
import { arrangeAudio } from './arrange';

const RATE = 44100;
/** Each tenth of a second has its own level. */
const side = Float32Array.from({ length: RATE }, (_, i) => Math.floor(i / 4410) / 10);
const at = (samples: Float32Array, seconds: number) => samples[Math.round(seconds * RATE)];

test('puts stretches of the recording where they belong', () => {
  const { left, right } = arrangeAudio(
    { left: side, right: side },
    [
      { from: 0.2, to: 0.4, at: 0 },
      { from: 0.2, to: 0.3, at: 0.5 },
    ],
    0.6,
  );
  expect(left).toHaveLength(0.6 * RATE);
  expect([0.05, 0.15, 0.45, 0.55].map((s) => at(left, s).toFixed(1))).toEqual(['0.2', '0.3', '0.0', '0.2']);
  expect(right).toEqual(left);
});

test('fades where it cuts, but not where the recording simply goes on', () => {
  const loud = { left: new Float32Array(RATE).fill(1), right: new Float32Array(RATE).fill(1) };
  const cuts = [
    { from: 0, to: 0.2, at: 0 },
    { from: 0.2, to: 0.4, at: 0.2 },
    { from: 0.1, to: 0.3, at: 0.4 },
  ];
  const { left } = arrangeAudio(loud, cuts, 0.6);
  expect(at(left, 0)).toBe(1);
  expect(at(left, 0.2)).toBe(1);
  expect(at(left, 0.4)).toBe(0);
  expect(left.at(-1)).toBe(1);
});
