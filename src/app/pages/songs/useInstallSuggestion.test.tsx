import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { InstallState } from '@/logic/install/installState';
import { savedSongs } from '@/test/songs';
import { useInstallSuggestion } from './useInstallSuggestion';

let state: InstallState = 'prompt';
vi.mock('@/app/hooks/useInstall', () => ({ useInstall: () => ({ state, install: vi.fn() }) }));

const songs = savedSongs();
beforeEach(() => {
  localStorage.clear();
  state = 'prompt';
});
afterEach(() => vi.restoreAllMocks());

test('is not due with no songs, and is due with one', () => {
  expect(renderHook(() => useInstallSuggestion([])).result.current.isDue).toBe(false);
  expect(renderHook(() => useInstallSuggestion(songs.slice(0, 1))).result.current.isDue).toBe(true);
});

test.each(['prompt', 'ios', 'mac'] as const)('is due where the state is %s', (next) => {
  state = next;
  expect(renderHook(() => useInstallSuggestion(songs)).result.current.isDue).toBe(true);
});

test.each(['installed', 'unavailable'] as const)('is not due where the state is %s', (next) => {
  state = next;
  expect(renderHook(() => useInstallSuggestion(songs)).result.current.isDue).toBe(false);
});

test('stays away after "Not now", also in a new visit', () => {
  const first = renderHook(() => useInstallSuggestion(songs));
  act(() => first.result.current.notNow());
  expect(first.result.current.isDue).toBe(false);
  expect(renderHook(() => useInstallSuggestion(songs)).result.current.isDue).toBe(false);
});

test('stays away for the rest of the visit where the browser keeps no settings', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('Blocked', 'SecurityError');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Blocked', 'SecurityError');
  });
  const { result } = renderHook(() => useInstallSuggestion(songs));
  expect(result.current.isDue).toBe(true);
  act(() => result.current.notNow());
  expect(result.current.isDue).toBe(false);
});
