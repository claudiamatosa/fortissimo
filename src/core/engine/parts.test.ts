import { expect, test } from 'vitest';
import { joinParts, type Part, partsOf } from './parts';

/** Samples a second, to keep the arrays small. */
const R = 100;

test('keeps a song under two and a half minutes in one part', () => {
  expect(partsOf(149 * R, R)).toEqual([{ start: 0, end: 149 * R }]);
});

test('cuts a long song into two-minute parts that overlap by five seconds each side', () => {
  expect(partsOf(300 * R, R)).toEqual([
    { start: 0, end: 125 * R },
    { start: 115 * R, end: 245 * R },
    { start: 235 * R, end: 300 * R },
  ]);
});

test('joins a short remainder to the part before', () => {
  expect(partsOf(259 * R, R)).toEqual([
    { start: 0, end: 125 * R },
    { start: 115 * R, end: 259 * R },
  ]);
});

test('keeps an empty song in one empty part', () => {
  expect(partsOf(0, R)).toEqual([{ start: 0, end: 0 }]);
});

const filled = (part: Part, value: number) => ({
  part,
  vocals: {
    left: new Float32Array(part.end - part.start).fill(value),
    right: new Float32Array(part.end - part.start).fill(value),
  },
});

test('crossfades the vocals where parts overlap, keeping the length', () => {
  const [a, b] = partsOf(260 * R, R);
  const { left, right } = joinParts([filled(a, 1), filled(b, 3)], 260 * R);
  expect(left.length).toBe(260 * R);
  expect(left[100 * R]).toBe(1);
  expect(left[120 * R]).toBeCloseTo(2, 1);
  expect(left[200 * R]).toBe(3);
  expect(right[200 * R]).toBe(3);
});

test('leaves a single part as it is', () => {
  const [only] = partsOf(60 * R, R);
  const { left } = joinParts([filled(only, 0.5)], 60 * R);
  expect(left.every((v) => v === 0.5)).toBe(true);
});
