import { barStart } from '@claudiamatosa/fortissimo-core/score/bars';
import { gridOf } from '@claudiamatosa/fortissimo-core/score/grid';
import { perform } from '@claudiamatosa/fortissimo-core/score/performance';
import { secondsAt } from '@claudiamatosa/fortissimo-core/score/rhythm';
import { expect, test } from 'vitest';
import { mixedMeters } from '@/test/projects';
import { ownSpeed, practicePace, practiceSpeed } from './practicePace';

const score = { ...mixedMeters(), bpm: 120, movements: [{ measure: 0 }, { measure: 1, bpm: 60 }] };
const grid = gridOf(score);
const change = secondsAt(grid, barStart(score, 1));
const length = grid.beats.at(-1)!;
const settings = { difficulty: 'Beginner', accompaniment: 'none', position: 0 } as const;

test('gives each movement the speed chosen for it, and others the speed of the song', () => {
  expect(practiceSpeed({ speed: 0.8, speeds: { 4: 0.5 } }, 4)).toBe(0.5);
  expect(practiceSpeed({ speed: 0.8, speeds: { 4: 0.5 } }, 0)).toBe(0.8);
  expect(practiceSpeed({}, 0)).toBe(1);
});

test('has one speed when the movements do, as in a song saved before', () => {
  const { cuts } = perform(score, grid, length, true);
  expect(practicePace(score, { grid, settings: { ...settings, speed: 0.8 } }, cuts)).toEqual([{ from: 0, speed: 0.8 }]);
});

test('changes speed where the next movement starts', () => {
  const { cuts } = perform(score, grid, length, true);
  expect(practicePace(score, { grid, settings: { ...settings, speeds: { 1: 0.5 } } }, cuts)).toEqual([
    { from: 0, speed: 1 },
    { from: change, speed: 0.5 },
  ]);
});

test('goes back to the speed of a movement that is heard again', () => {
  const cuts = [
    { from: 0, to: length, at: 0 },
    { from: 0, to: change, at: length },
  ];
  expect(practicePace(score, { grid, settings: { ...settings, speeds: { 1: 0.5 } } }, cuts)).toEqual([
    { from: 0, speed: 1 },
    { from: change, speed: 0.5 },
    { from: length, speed: 1 },
  ]);
});

test('reads the speed a movement is written in from the beats of an imported song', () => {
  expect(ownSpeed({ sheet: score, grid }, score)).toBe(120);
  expect(ownSpeed({ sheet: score, grid }, score, 1)).toBe(60);
  // A recording has one.
  expect(ownSpeed({ grid }, score, 1)).toBe(120);
});
