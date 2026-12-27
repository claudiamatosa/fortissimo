import { afterEach, expect, test, vi } from 'vitest';
import { forgetUnfinished, noteUnfinished, wasClosedMidway } from './unfinished';

afterEach(() => {
  vi.restoreAllMocks();
  sessionStorage.clear();
});

test('notices a page that was closed while a score was being made', () => {
  expect(wasClosedMidway()).toBe(false);
  noteUnfinished();
  expect(wasClosedMidway()).toBe(true);
  forgetUnfinished();
  expect(wasClosedMidway()).toBe(false);
});

test('is clear again when the work ends', () => {
  noteUnfinished()();
  expect(wasClosedMidway()).toBe(false);
});

test('is clear again when the person leaves or reloads the page', () => {
  noteUnfinished();
  window.dispatchEvent(new Event('pagehide'));
  expect(wasClosedMidway()).toBe(false);
});

test('explains nothing where storage is blocked', () => {
  const blocked = () => {
    throw new DOMException('Blocked', 'SecurityError');
  };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);
  expect(() => noteUnfinished()()).not.toThrow();
  expect(wasClosedMidway()).toBe(false);
});
