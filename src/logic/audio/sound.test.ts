import { expect, test } from 'vitest';
import { BRIGHTEST, toneStrength, WARMEST } from './sound';

test('leaves a natural tone unchanged, and goes evenly to either end', () => {
  expect(toneStrength(0)).toBe(0);
  expect(toneStrength(WARMEST)).toBe(-12);
  expect(toneStrength(BRIGHTEST)).toBe(6);
  expect(toneStrength(-1)).toBeCloseTo(-2.4);
  expect(toneStrength(1)).toBeCloseTo(1.2);
});
