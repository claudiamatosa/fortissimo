import { perform } from '@claudiamatosa/fortissimo-core/score/performance';
import { sectionTimes } from '@claudiamatosa/fortissimo-core/score/section';
import { expect, test } from 'vitest';
import { sampleOpen } from '@/test/projects';

const { score, performance, project } = sampleOpen();

test('finds when measures are heard', () => {
  const times = sectionTimes({ first: 2, last: 3 }, score, performance)!;
  expect(times.from).toBeCloseTo(4);
  expect(times.to).toBeCloseTo(8, 2);
});

test('includes a repeat inside the section', () => {
  const repeated = { ...score, signs: { 2: ['repeat-start' as const], 3: ['repeat-end' as const] } };
  const played = perform(repeated, project.grid, project.duration, true);
  const times = sectionTimes({ first: 1, last: 4 }, repeated, played)!;
  // Bars 2, 3, 4, 3, 4 and 5, of two seconds each.
  expect(times.to - times.from).toBeCloseTo(12, 2);
});

test('stops where the recording does', () => {
  expect(sectionTimes({ first: 7, last: 7 }, score, { ...performance, duration: 15 })!.to).toBe(15);
  expect(sectionTimes({ first: 7, last: 7 }, score, { ...performance, duration: 10 })).toBeUndefined();
});

test('plays a section from the end of one movement into the next', () => {
  const twoMovements = { ...score, movements: [{ measure: 0 }, { measure: 3 }] };
  const played = perform(twoMovements, project.grid, project.duration, true);
  const times = sectionTimes({ first: 2, last: 3 }, twoMovements, played)!;
  expect(times.from).toBeCloseTo(4);
  expect(times.to).toBeCloseTo(8, 2);
});
