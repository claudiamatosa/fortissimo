import { expect, test } from 'vitest';
import { SHEET_STEPS, STEPS } from '@/logic/engine/types';
import { overallProgress } from './overallProgress';

test('goes from 0 to 100 without ever moving back', () => {
  const values = STEPS.flatMap((step) => [0, 0.5, 1].map((fraction) => overallProgress({ step, fraction })));
  expect(values).toEqual([...values].sort((a, b) => a - b));
  expect([values[0], values.at(-1)]).toEqual([0, 100]);
});

test('goes from 0 to 100 while sheet music is read', () => {
  const values = SHEET_STEPS.flatMap((step) => [0, 0.5, 1].map((fraction) => overallProgress({ step, fraction })));
  expect(values).toEqual([...values].sort((a, b) => a - b));
  expect([values[0], values.at(-1)]).toEqual([0, 100]);
});
