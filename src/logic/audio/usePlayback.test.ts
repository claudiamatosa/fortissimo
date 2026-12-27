import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fakeAudio } from '@/test/fakeAudio';
import { evenPace } from './pace';
import { usePlayback } from './usePlayback';

const tracks = { song: { channels: [new Float32Array(10)], sampleRate: 10 } };
const tick = () => act(() => vi.advanceTimersByTimeAsync(50));
let audio: ReturnType<typeof fakeAudio>;

beforeEach(() => {
  vi.useFakeTimers();
  audio = fakeAudio();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const start = (startAt = 0) =>
  renderHook(({ levels }) => usePlayback(tracks, levels, 10, { startAt }), { initialProps: { levels: { song: 1 } } });

test('follows the song while it plays, and holds its place when paused', async () => {
  const { result } = start();
  act(() => result.current.toggle());
  await tick();
  audio.now = 4.05;
  await tick();
  expect(result.current).toMatchObject({ playing: true, duration: 10 });
  expect(result.current.position).toBeCloseTo(4);
  act(() => result.current.toggle());
  audio.now = 8;
  await tick();
  expect(result.current.playing).toBe(false);
  expect(result.current.position).toBeCloseTo(4);
});

test('starts at the saved place', async () => {
  const { result } = start(6);
  expect(result.current.position).toBe(6);
  act(() => result.current.toggle());
  await tick();
  expect(audio.sounding[0].offset).toBe(6);
});

test('moves to a chosen place', () => {
  const { result } = start();
  act(() => result.current.seek(5));
  expect(result.current.position).toBe(5);
});

test('stops and goes back to the beginning at the end', async () => {
  const { result } = start();
  act(() => result.current.toggle());
  await tick();
  audio.now = 11;
  await tick();
  expect(result.current).toMatchObject({ playing: false, position: 0 });
  expect(audio.sounding).toHaveLength(0);
});

test('changes volume without interrupting', async () => {
  const { result, rerender } = start();
  act(() => result.current.toggle());
  await tick();
  rerender({ levels: { song: 0.2 } });
  expect(audio.gains[0].level).toBe(0.2);
  expect(audio.sources).toHaveLength(1);
});

test('goes silent when its page closes', async () => {
  const { result, unmount } = start();
  act(() => result.current.toggle());
  await tick();
  unmount();
  expect(audio.sounding).toHaveLength(0);
  expect(audio.closed).toBe(true);
});

test('repeats a section instead of stopping at the end', async () => {
  const { result } = renderHook(() => usePlayback(tracks, { song: 1 }, 10, { loop: { from: 4, to: 10 } }));
  act(() => result.current.toggle());
  await tick();
  audio.now = 8.05;
  await tick();
  expect(result.current.playing).toBe(true);
  expect(result.current.position).toBeCloseTo(6);
});

test('keeps playing when the speed changes', async () => {
  const { result, rerender } = renderHook(
    ({ speed }) => usePlayback(tracks, { song: 1 }, 10, { pace: evenPace(speed) }),
    {
      initialProps: { speed: 1 },
    },
  );
  act(() => result.current.toggle());
  await tick();
  audio.now = 2.05;
  await tick();
  rerender({ speed: 0.5 });
  await tick();
  expect(result.current).toMatchObject({ playing: true, pace: evenPace(0.5) });
  audio.now = 4.1;
  await tick();
  expect(result.current.position).toBeCloseTo(3);
});

test('keeps the tone when the tracks change', async () => {
  const { result, rerender } = renderHook(({ tracks, tones }) => usePlayback(tracks, { song: 1 }, 10, { tones }), {
    initialProps: { tracks, tones: { song: -12 } },
  });
  act(() => result.current.toggle());
  await tick();
  expect(audio.filters).toEqual([{ strength: -12 }]);
  rerender({ tracks, tones: { song: 6 } });
  expect(audio.filters).toEqual([{ strength: 6 }]);
  rerender({ tracks: { ...tracks }, tones: { song: 6 } });
  act(() => result.current.toggle());
  await tick();
  expect(audio.filters).toEqual([{ strength: 6 }, { strength: 6 }]);
});
