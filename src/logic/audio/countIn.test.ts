import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { fakeAudio } from '@/test/fakeAudio';
import { countIn } from './countIn';

let audio: ReturnType<typeof fakeAudio>;
beforeEach(() => {
  audio = fakeAudio();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('clicks once for each beat, the first one strong, then says that the music begins', () => {
  const onBeat = vi.fn();
  const onEnd = vi.fn();
  countIn({ beats: 3, seconds: 0.5, level: 0.6, onBeat, onEnd });
  expect(audio.gains.map((g) => g.level)).toEqual([0.6]);
  const [clicks] = audio.buffers.at(-1)!;
  const loudest = (from: number, to: number) =>
    clicks.slice(from * 22_050, to * 22_050).reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  expect(loudest(0, 0.05)).toBeGreaterThan(loudest(0.5, 0.55));
  expect(loudest(0.5, 0.55)).toBeGreaterThan(0.1);
  expect(loudest(0.2, 0.45)).toBeLessThan(0.01);
  vi.advanceTimersByTime(0);
  expect(onBeat.mock.calls).toEqual([[1]]);
  vi.advanceTimersByTime(1000);
  expect(onBeat.mock.calls).toEqual([[1], [2], [3]]);
  expect(onEnd).not.toHaveBeenCalled();
  vi.advanceTimersByTime(500);
  expect(onEnd).toHaveBeenCalledOnce();
  expect(audio.closed).toBe(true);
});

test('stops at once when asked, and calls nothing more', () => {
  const onBeat = vi.fn();
  const onEnd = vi.fn();
  const stop = countIn({ beats: 4, seconds: 0.5, level: 1, onBeat, onEnd });
  vi.advanceTimersByTime(600);
  stop();
  vi.advanceTimersByTime(5000);
  expect(onBeat).toHaveBeenCalledTimes(2);
  expect(onEnd).not.toHaveBeenCalled();
  expect(audio.closed).toBe(true);
});
