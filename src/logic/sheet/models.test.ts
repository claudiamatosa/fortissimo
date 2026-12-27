import { afterEach, expect, test, vi } from 'vitest';
import { loadSheetModel } from './models';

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
afterEach(() => vi.unstubAllGlobals());
const model = {
  name: 'numbers' as const,
  url: 'https://huggingface.co/x/resolve/abc/numbers.onnx',
  bytes: 4,
  sha256: 'ab',
};

test('downloads a reading model once, in a worker, and hands its bytes back', async () => {
  vi.stubGlobal('Worker', FakeWorker);
  const progress = vi.fn();
  const loading = loadSheetModel(model, progress);
  const worker = FakeWorker.last;
  // Only the name: the worker takes the address and fingerprint from the pinned list in homr-web.
  expect(worker.postMessage).toHaveBeenCalledWith({ name: 'numbers' });
  worker.onmessage!({ data: { type: 'bytes', received: 2 } });
  const bytes = new Uint8Array([1, 2, 3, 4]).buffer;
  worker.onmessage!({ data: { type: 'done', bytes } });
  expect(await loading).toBe(bytes);
  expect(progress).toHaveBeenCalledWith(2);
  expect(worker.terminate).toHaveBeenCalled();
});

test('says when a reading model does not download', async () => {
  vi.stubGlobal('Worker', FakeWorker);
  const loading = loadSheetModel(model, () => {});
  FakeWorker.last.onmessage!({ data: { type: 'failed', reason: 'download', detail: 'offline' } });
  await expect(loading).rejects.toMatchObject({ reason: 'download' });
  expect(FakeWorker.last.terminate).toHaveBeenCalled();
});

test('stops a download at once when asked', async () => {
  vi.stubGlobal('Worker', FakeWorker);
  const controller = new AbortController();
  const loading = loadSheetModel(model, () => {}, controller.signal);
  controller.abort();
  await expect(loading).rejects.toMatchObject({ name: 'AbortError' });
  expect(FakeWorker.last.terminate).toHaveBeenCalled();
});
