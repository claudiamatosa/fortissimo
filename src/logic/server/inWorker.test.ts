import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { checkServer, runOnServer } from './inWorker';

class FakeWorker {
  static last: FakeWorker;
  onmessage?: (event: { data: unknown }) => void;
  onerror?: (event: { message: string }) => void;
  terminate = vi.fn();
  postMessage = vi.fn();
  constructor() {
    FakeWorker.last = this;
  }
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const server = { address: 'https://scores.example.org' };
const start = (signal = new AbortController().signal) => {
  const updates: unknown[] = [];
  const files = [new File([], 'a.pdf')];
  const result = runOnServer(server, 'sheet', files, (update) => updates.push(update), signal);
  return { result, updates, files, worker: FakeWorker.last };
};

test('passes the files on, then the progress and the result back', async () => {
  const { result, updates, files, worker } = start();
  expect(worker.postMessage).toHaveBeenCalledWith({ type: 'run', server, kind: 'sheet', files });
  worker.onmessage!({ data: { type: 'update', update: { step: 'pages', fraction: 1 } } });
  worker.onmessage!({ data: { type: 'done', result: { musicXml: '', hardToRead: false } } });
  await expect(result).resolves.toEqual({ musicXml: '', hardToRead: false });
  expect(updates).toEqual([{ step: 'pages', fraction: 1 }]);
  expect(worker.terminate).toHaveBeenCalledOnce();
});

test('stops at once, and leaves the worker a moment to cancel the job', async () => {
  const controller = new AbortController();
  const { result, updates, worker } = start(controller.signal);
  controller.abort();
  await expect(result).rejects.toMatchObject({ name: 'AbortError' });
  expect(worker.postMessage).toHaveBeenLastCalledWith({ type: 'stop' });
  expect(worker.terminate).not.toHaveBeenCalled();
  worker.onmessage!({ data: { type: 'update', update: {} } });
  expect(updates).toEqual([]);
  vi.advanceTimersByTime(5000);
  expect(worker.terminate).toHaveBeenCalled();
});

test('reports a worker that crashes', async () => {
  const { result, worker } = start();
  worker.onerror!({ message: 'boom' });
  await expect(result).rejects.toMatchObject({ reason: 'failed' });
});

test('tries a server, and gives the reason when it can’t be used', async () => {
  const works = checkServer(server);
  expect(FakeWorker.last.postMessage).toHaveBeenCalledWith({ type: 'check', server });
  FakeWorker.last.onmessage!({ data: { type: 'done' } });
  await expect(works).resolves.toBeUndefined();
  const fails = checkServer(server);
  FakeWorker.last.onmessage!({ data: { type: 'failed', reason: 'server-key', detail: '' } });
  await expect(fails).resolves.toBe('server-key');
});
