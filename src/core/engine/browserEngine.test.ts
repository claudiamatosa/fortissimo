import { afterEach, expect, test, vi } from 'vitest';
import { SAMPLE_RATE, type Stereo } from '@/core/audio/types';
import { browserEngine } from './browserEngine';
import type { Update } from './types';

class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage?: (event: { data: unknown }) => void;
  onerror?: (event: { message: string }) => void;
  terminate = vi.fn();
  postMessage = vi.fn();
  constructor() {
    FakeWorker.all.push(this);
  }
  get request() {
    return this.postMessage.mock.calls[0]?.[0];
  }
  reply(data: unknown) {
    this.onmessage!({ data });
  }
}
const song = (seconds: number): Stereo => ({
  left: new Float32Array(seconds * SAMPLE_RATE),
  right: new Float32Array(seconds * SAMPLE_RATE),
});
const voiceOf = (worker: FakeWorker) => {
  const { part } = worker.request;
  return { left: part.left.map(() => 0.2), right: part.right.map(() => 0.2) };
};
/** Lets the engine move on to the next worker. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

const start = (seconds = 10, signal = new AbortController().signal, options?: { allowSlow?: boolean }) => {
  FakeWorker.all = [];
  vi.stubGlobal('Worker', FakeWorker);
  const updates: Update[] = [];
  const result = browserEngine.analyse(song(seconds), (u) => updates.push(u), signal, options);
  result.catch(() => {});
  return { result, updates, workers: FakeWorker.all };
};
/** Answers every part, and returns the last worker, which finishes the song. */
const separateAll = async (workers: FakeWorker[]) => {
  while (workers.at(-1)?.request.type === 'separate') {
    const worker = workers.at(-1)!;
    worker.reply({ type: 'separated', vocals: voiceOf(worker) });
    await settle();
  }
  return workers.at(-1)!;
};
afterEach(() => vi.unstubAllGlobals());

test('separates a short song in one worker, then finishes it in another', async () => {
  const { result, workers } = start(10);
  const [first] = workers;
  expect(first.request).toMatchObject({ type: 'separate', first: true, allowSlow: false });
  expect(first.request.part.left.length).toBe(10 * SAMPLE_RATE);
  const last = await separateAll(workers);
  expect(first.terminate).toHaveBeenCalled();
  expect(workers).toHaveLength(2);
  expect(last.request).toMatchObject({
    type: 'finish',
    pitchModelUrl: expect.stringContaining('basic-pitch/model.json'),
    allowSlow: false,
  });
  expect(last.request.vocals.left[100]).toBeCloseTo(0.2);
  const analysis = { melody: [], grid: {}, backing: song(1) };
  last.reply({ type: 'done', analysis });
  await expect(result).resolves.toBe(analysis);
  expect(last.terminate).toHaveBeenCalled();
});

test('gives each two-minute part a worker of its own, one at a time', async () => {
  const { workers } = start(300);
  expect(workers).toHaveLength(1);
  workers[0].reply({ type: 'separated', vocals: voiceOf(workers[0]) });
  await settle();
  expect(workers[0].terminate).toHaveBeenCalled();
  expect(workers).toHaveLength(2);
  expect(workers[1].request).toMatchObject({ type: 'separate', first: false });
  expect(workers[1].request.part.left.length).toBe(130 * SAMPLE_RATE);
  await separateAll(workers);
  expect(workers.map((w) => w.request.type)).toEqual(['separate', 'separate', 'separate', 'finish']);
});

test('moves the progress on across parts and tells of the separation once', async () => {
  const { updates, workers } = start(300);
  workers[0].reply({ type: 'update', update: { step: 'tools', fraction: 1, log: { id: 'log.tools' } } });
  workers[0].reply({ type: 'update', update: { step: 'separate', fraction: 0.5 } });
  workers[0].reply({ type: 'separated', vocals: voiceOf(workers[0]) });
  await settle();
  workers[1].reply({ type: 'update', update: { step: 'tools', fraction: 1 } });
  workers[1].reply({ type: 'update', update: { step: 'separate', fraction: 0.5 } });
  const last = await separateAll(workers);
  last.reply({ type: 'update', update: { step: 'notes', fraction: 0.5 } });
  expect(updates.filter((u) => u.step === 'tools')).toEqual([{ step: 'tools', fraction: 1, log: { id: 'log.tools' } }]);
  const separating = updates.filter((u) => u.step === 'separate');
  expect(separating.map((u) => u.fraction)).toEqual([1 / 6, 3 / 6, 1]);
  expect(updates.filter((u) => u.log?.id === 'log.separated')).toHaveLength(1);
  expect(updates.at(-1)).toEqual({ step: 'notes', fraction: 0.5 });
});

test('stops the running worker and starts no more when cancelled', async () => {
  const controller = new AbortController();
  const { result, workers } = start(300, controller.signal);
  workers[0].reply({ type: 'separated', vocals: voiceOf(workers[0]) });
  await settle();
  controller.abort();
  await expect(result).rejects.toThrow();
  await settle();
  expect(workers[1].terminate).toHaveBeenCalled();
  expect(workers).toHaveLength(2);
});

test('stops at a part that fails, with its reason', async () => {
  const { result, workers } = start(300);
  workers[0].reply({ type: 'failed', reason: 'unsupported', detail: '' });
  await expect(result).rejects.toMatchObject({ reason: 'unsupported' });
  await settle();
  expect(workers[0].terminate).toHaveBeenCalled();
  expect(workers).toHaveLength(1);
});

test('reports a worker that crashes, and starts no more', async () => {
  const { result, workers } = start(300);
  workers[0].onerror!({ message: 'boom' });
  await expect(result).rejects.toMatchObject({ reason: 'failed' });
  await settle();
  expect(workers).toHaveLength(1);
});

test('fails the song when finishing it fails, and stops that worker', async () => {
  const { result, workers } = start(10);
  const last = await separateAll(workers);
  last.reply({ type: 'failed', reason: 'no-melody', detail: '' });
  await expect(result).rejects.toMatchObject({ reason: 'no-melody' });
  expect(last.terminate).toHaveBeenCalled();
});

test('lets go of a finished worker, even if the signal is used later', async () => {
  const controller = new AbortController();
  const { result, workers } = start(10, controller.signal);
  const last = await separateAll(workers);
  last.reply({ type: 'done', analysis: {} });
  await result;
  controller.abort();
  expect(last.terminate).toHaveBeenCalledOnce();
});

test('sends allowSlow to every worker', async () => {
  const { workers } = start(10, new AbortController().signal, { allowSlow: true });
  const last = await separateAll(workers);
  expect(workers[0].request.allowSlow).toBe(true);
  expect(last.request.allowSlow).toBe(true);
});

test('runs fast only with a WebGPU adapter', async () => {
  vi.stubGlobal('Worker', FakeWorker);
  vi.stubGlobal('navigator', { gpu: { requestAdapter: async () => ({}) } });
  expect(await browserEngine.speed()).toBe('fast');
  vi.stubGlobal('navigator', { gpu: { requestAdapter: async () => null } });
  expect(await browserEngine.speed()).toBe('slow');
});
