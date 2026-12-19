import { expect, test, vi } from 'vitest';
import { daysAgo, fileSlug, formatTime, megabytes } from './format';

test.each([
  [0, '0:00'],
  [9.9, '0:09'],
  [60, '1:00'],
  [59.9995, '1:00'],
  [605, '10:05'],
])('writes %s seconds as %s', (seconds, text) => {
  expect(formatTime(seconds)).toBe(text);
});

test.each([
  ['I Have To Tell You', 'i-have-to-tell-you'],
  ['  What?! (live)  ', 'what-live'],
  ['夜に駆ける', '夜に駆ける'.normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-')],
  ['???', 'score'],
])('names a file for "%s"', (title, slug) => {
  expect(fileSlug(title)).toBe(slug);
});

test('counts megabytes the way shops do', () => {
  expect(megabytes(69_854_488)).toBe(70);
});

test('counts days on the calendar', () => {
  vi.setSystemTime(new Date(2026, 11, 8, 0, 5));
  expect(daysAgo(new Date(2026, 11, 8, 0, 1).getTime())).toBe(0);
  expect(daysAgo(new Date(2026, 11, 7, 23, 59).getTime())).toBe(1);
  expect(daysAgo(new Date(2026, 11, 1, 12).getTime())).toBe(7);
  vi.useRealTimers();
});
