import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { SMALL_SCREEN, useMediaQuery } from './useMediaQuery';

afterEach(() => vi.unstubAllGlobals());

test('follows the size of the window', () => {
  const list = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => list);
  const { result } = renderHook(() => useMediaQuery(SMALL_SCREEN));
  expect(result.current).toBe(false);
  act(() => {
    list.matches = true;
    list.dispatchEvent(new Event('change'));
  });
  expect(result.current).toBe(true);
});
