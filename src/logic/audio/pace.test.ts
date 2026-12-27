import { expect, test } from 'vitest';
import { evenPace, nextChange, placeAt, speedAt, timeAt } from './pace';

const pace = [
  { from: 0, speed: 1 },
  { from: 10, speed: 0.5 },
  { from: 20, speed: 2 },
];

test('takes longer where it is slower, and finds the same place again', () => {
  expect([0, 5, 10, 15, 20, 24].map((place) => timeAt(pace, place))).toEqual([0, 5, 10, 20, 30, 32]);
  expect([0, 5, 10, 20, 30, 32].map((time) => placeAt(pace, time))).toEqual([0, 5, 10, 15, 20, 24]);
});

test('is one speed throughout when it is even', () => {
  expect(timeAt(evenPace(0.5), 8)).toBe(16);
  expect(placeAt(evenPace(0.5), 16)).toBe(8);
  expect(nextChange(evenPace(0.5), 3)).toBe(Infinity);
});

test('gives the speed at a place, and where the next one starts', () => {
  expect([0, 9.9, 10, 25].map((place) => speedAt(pace, place))).toEqual([1, 1, 0.5, 2]);
  expect([0, 10, 25].map((place) => nextChange(pace, place))).toEqual([10, 20, Infinity]);
});
