import { expect, test } from 'vitest';
import {
  lastPlace,
  nextPlace,
  stopAt,
  WALKTHROUGH_NAMES,
  WALKTHROUGHS,
  type WalkthroughPlace,
  walkthroughIn,
  withoutWalkthrough,
} from './walkthroughs';

test('every walkthrough has every stop once', () => {
  for (const name of WALKTHROUGH_NAMES)
    expect([...WALKTHROUGHS[name]].sort()).toEqual(['add', 'arrange', 'compose', 'practice', 'songs']);
});

test('each walkthrough starts with what matters most to that person', () => {
  expect(WALKTHROUGHS.student[0]).toBe('practice');
  expect(WALKTHROUGHS.teacher.slice(0, 2)).toEqual(['add', 'arrange']);
  expect(WALKTHROUGHS.composer[0]).toBe('compose');
});

test('reads the walkthrough from an address', () => {
  expect(walkthroughIn('?walkthrough=teacher')).toBe('teacher');
  expect(walkthroughIn('?a=1&walkthrough=composer')).toBe('composer');
  expect(walkthroughIn('?walkthrough=everyone')).toBeUndefined();
  expect(walkthroughIn('')).toBeUndefined();
});

test('takes the walkthrough out of an address, and keeps the rest', () => {
  expect(withoutWalkthrough('?walkthrough=student')).toBe('');
  expect(withoutWalkthrough('?a=1&walkthrough=student')).toBe('?a=1');
});

test('goes from the start through every stop to the end, and back', () => {
  let place: WalkthroughPlace = { at: 'start', name: 'student' };
  const stops = [];
  for (place = nextPlace(place); place.at !== 'end'; place = nextPlace(place)) stops.push(stopAt(place));
  expect(stops).toEqual(WALKTHROUGHS.student);
  expect(stopAt(place)).toBeUndefined();
  expect(nextPlace(place)).toBe(place);
  expect(lastPlace({ at: 1, name: 'student' })).toEqual({ at: 0, name: 'student' });
  expect(lastPlace({ at: 0, name: 'student' })).toEqual({ at: 'start', name: 'student' });
  expect(nextPlace({ at: 'choice' })).toEqual({ at: 'choice' });
});
