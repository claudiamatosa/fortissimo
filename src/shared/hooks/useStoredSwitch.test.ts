import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useStoredSwitch } from './useStoredSwitch';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

test('keeps the value for every song', () => {
  const one = renderHook(() => useStoredSwitch('music-text', false));
  const two = renderHook(() => useStoredSwitch('music-text', false));
  expect(one.result.current[0]).toBe(false);
  act(() => one.result.current[1](true));
  expect(two.result.current[0]).toBe(true);
  expect(localStorage.getItem('music-text')).toBe('on');
  act(() => two.result.current[1](false));
  expect(one.result.current[0]).toBe(false);
  expect(localStorage.getItem('music-text')).toBe('off');
});

test('starts at the fallback until it is changed', () => {
  expect(renderHook(() => useStoredSwitch('shortcuts', true)).result.current[0]).toBe(true);
  localStorage.setItem('shortcuts', 'off');
  expect(renderHook(() => useStoredSwitch('shortcuts', true)).result.current[0]).toBe(false);
});

test('reads as the fallback and does not throw when storage is refused', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('refused');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('refused');
  });
  const { result } = renderHook(() => useStoredSwitch('music-text', false));
  expect(result.current[0]).toBe(false);
  expect(() => act(() => result.current[1](true))).not.toThrow();
  expect(result.current[0]).toBe(false);
});
