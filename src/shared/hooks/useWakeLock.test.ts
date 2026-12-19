import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useWakeLock } from './useWakeLock';

const settle = () => act(async () => {});
const fakeLock = () => {
  const release = vi.fn(async () => {});
  const request = vi.fn(async () => ({ release }));
  vi.stubGlobal('navigator', { wakeLock: { request } });
  return { request, release };
};
const show = (state: 'visible' | 'hidden') => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('keeps the screen on until it is no longer needed', async () => {
  const { request, release } = fakeLock();
  const { unmount } = renderHook(() => useWakeLock());
  await settle();
  expect(request).toHaveBeenCalledExactlyOnceWith('screen');
  unmount();
  await settle();
  expect(release).toHaveBeenCalledOnce();
});

test('asks again when the tab is back, as browsers stop while it is hidden', async () => {
  const { request, release } = fakeLock();
  const { unmount } = renderHook(() => useWakeLock());
  await settle();
  show('hidden');
  await settle();
  expect(request).toHaveBeenCalledOnce();
  show('visible');
  await settle();
  expect(request).toHaveBeenCalledTimes(2);
  // The first one is given back, and then the second.
  expect(release).toHaveBeenCalledOnce();
  unmount();
  expect(release).toHaveBeenCalledTimes(2);
});

test('lets go of a lock that arrives too late', async () => {
  const release = vi.fn(async () => {});
  let arrive = (_: { release: typeof release }) => {};
  vi.stubGlobal('navigator', { wakeLock: { request: () => new Promise((resolve) => (arrive = resolve)) } });
  const { unmount } = renderHook(() => useWakeLock());
  unmount();
  arrive({ release });
  await settle();
  expect(release).toHaveBeenCalledOnce();
});

test('does without where it is not allowed or does not exist', async () => {
  vi.stubGlobal('navigator', { wakeLock: { request: async () => Promise.reject(new Error('Low battery')) } });
  renderHook(() => useWakeLock()).unmount();
  await settle();
  vi.stubGlobal('navigator', {});
  expect(() => renderHook(() => useWakeLock())).not.toThrow();
});
