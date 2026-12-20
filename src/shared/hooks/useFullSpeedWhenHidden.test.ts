import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useFullSpeedWhenHidden } from './useFullSpeedWhenHidden';

const made: FakeContext[] = [];

class FakeContext {
  destination = {};
  resume = vi.fn(async () => {});
  close = vi.fn(async () => {});
  source = { offset: { value: 1 }, connect: vi.fn(), start: vi.fn() };
  createConstantSource = vi.fn(() => this.source);
  constructor() {
    made.push(this);
  }
}

const inChrome = (isChrome: boolean) =>
  isChrome
    ? Object.defineProperty(navigator, 'userAgentData', { value: {}, configurable: true })
    : Reflect.deleteProperty(navigator, 'userAgentData');
const onComputer = (isComputer: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: fine)' && isComputer }));

beforeEach(() => {
  made.length = 0;
  vi.stubGlobal('AudioContext', FakeContext);
  onComputer(true);
  inChrome(true);
});
afterEach(() => {
  vi.unstubAllGlobals();
  inChrome(false);
});

test('plays silence while the work runs, and stops with it', () => {
  const { rerender } = renderHook(({ isWorking }) => useFullSpeedWhenHidden(isWorking), {
    initialProps: { isWorking: false },
  });
  expect(made).toHaveLength(0);
  rerender({ isWorking: true });
  expect(made).toHaveLength(1);
  const [context] = made;
  expect(context.source.offset.value).toBe(0);
  expect(context.source.connect).toHaveBeenCalledWith(context.destination);
  expect(context.source.start).toHaveBeenCalledOnce();
  expect(context.resume).toHaveBeenCalledOnce();
  rerender({ isWorking: false });
  expect(context.close).toHaveBeenCalledOnce();
});

test('stops when the page closes midway', () => {
  const { unmount } = renderHook(() => useFullSpeedWhenHidden(true));
  unmount();
  expect(made[0].close).toHaveBeenCalledOnce();
});

test('does nothing on phones and tablets, where sound could pause music in other apps', () => {
  onComputer(false);
  renderHook(() => useFullSpeedWhenHidden(true));
  expect(made).toHaveLength(0);
});

test('does nothing in Safari and Firefox, where playing straight after the silence could stay at the start', () => {
  inChrome(false);
  renderHook(() => useFullSpeedWhenHidden(true));
  expect(made).toHaveLength(0);
});

test('does nothing where there is no Web Audio', () => {
  vi.stubGlobal('AudioContext', undefined);
  expect(() => renderHook(() => useFullSpeedWhenHidden(true))).not.toThrow();
});

test('carries on when the browser refuses to start the sound', async () => {
  vi.stubGlobal(
    'AudioContext',
    class extends FakeContext {
      resume = vi.fn(async () => Promise.reject(new Error('not allowed')));
    },
  );
  const { unmount } = renderHook(() => useFullSpeedWhenHidden(true));
  await Promise.resolve();
  unmount();
  expect(made[0].close).toHaveBeenCalledOnce();
});
