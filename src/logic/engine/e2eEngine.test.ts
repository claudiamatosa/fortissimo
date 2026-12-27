import { makeScore } from '@claudiamatosa/fortissimo-core/score/score';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { e2eEngine } from './e2eEngine';
import { STEPS, type Update } from './types';

const audio = { left: new Float32Array([1]), right: new Float32Array([1]) };
const run = (scenario: string, signal = new AbortController().signal) => {
  history.replaceState(null, '', `?engine=${scenario}`);
  const updates: Update[] = [];
  return { updates, result: e2eEngine.analyse(audio, (u) => updates.push(u), signal) };
};
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  history.replaceState(null, '', '/');
});

test('goes through every step and returns a song that can be written down', async () => {
  const { result, updates } = run('ok');
  await vi.runAllTimersAsync();
  const { melody, grid } = await result;
  expect([...new Set(updates.map((u) => u.step))]).toEqual([...STEPS]);
  expect(makeScore(melody, grid, 'Expert').notes.length).toBeGreaterThan(
    makeScore(melody, grid, 'Beginner').notes.length,
  );
});

test.each(['unsupported', 'download', 'failed', 'no-melody', 'no-beat'])('can fail with "%s"', async (reason) => {
  const failure = expect(run(reason).result).rejects.toMatchObject({ reason });
  await vi.runAllTimersAsync();
  await failure;
});

test('stops when cancelled', async () => {
  const controller = new AbortController();
  const stopped = expect(run('slow', controller.signal).result).rejects.toThrow();
  controller.abort();
  await vi.runAllTimersAsync();
  await stopped;
});

test('can pretend there is no WebGPU', async () => {
  history.replaceState(null, '', '?gpu=none');
  expect(await e2eEngine.speed()).toBe('slow');
  const refused = expect(e2eEngine.analyse(audio, () => {}, new AbortController().signal)).rejects.toMatchObject({
    reason: 'unsupported',
  });
  await vi.runAllTimersAsync();
  await refused;
  const allowed = e2eEngine.analyse(audio, () => {}, new AbortController().signal, { allowSlow: true });
  await vi.runAllTimersAsync();
  await expect(allowed).resolves.toMatchObject({ grid: { bpm: 120 } });
  history.replaceState(null, '', '/');
  expect(await e2eEngine.speed()).toBe('fast');
  history.replaceState(null, '', '?gpu=none&wasm=none');
  expect(await e2eEngine.speed()).toBe('none');
  history.replaceState(null, '', '/');
});
