import type { Strip } from '@claudiamatosa/fortissimo-core/sheet/types';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const tesseract = vi.hoisted(() => ({
  recognize: vi.fn(),
  terminate: vi.fn(async () => undefined),
  createWorker: vi.fn(),
}));
vi.mock('tesseract.js', () => ({
  OEM: { LSTM_ONLY: 1 },
  createWorker: tesseract.createWorker,
}));

const { readStripsInBrowser } = await import('./textRecognition');

const strip: Strip = { measure: 0, top: 0, bottom: 0.2, width: 2, height: 1, data: new Uint8ClampedArray(8) };
const answer = (text: string) => ({
  data: {
    blocks: [
      {
        paragraphs: [{ lines: [{ words: [{ text, confidence: 91.6, bbox: { x0: 10, y0: 5, x1: 70, y1: 25 } }] }] }],
      },
    ],
  },
});

beforeEach(() => {
  tesseract.createWorker.mockResolvedValue({ recognize: tesseract.recognize, terminate: tesseract.terminate });
  // jsdom has neither; the browser draws the strip on one to pass it to Tesseract.
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext = () => ({ putImageData: () => {} });
    },
  );
  vi.stubGlobal(
    'ImageData',
    class {
      constructor(
        readonly data: Uint8ClampedArray,
        readonly width: number,
      ) {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

test('reads each strip with Tesseract’s files from this site, then ends its worker', async () => {
  tesseract.recognize.mockResolvedValueOnce(answer('Courante')).mockResolvedValueOnce(answer('Adagio'));
  const words = await readStripsInBrowser([strip, strip], new AbortController().signal);
  expect(words).toEqual([
    [{ text: 'Courante', left: 10, top: 5, width: 60, height: 20, confidence: 91.6 }],
    [{ text: 'Adagio', left: 10, top: 5, width: 60, height: 20, confidence: 91.6 }],
  ]);
  const [language, engine, options] = tesseract.createWorker.mock.calls[0];
  expect([language, engine]).toEqual(['eng', 1]);
  const base = new URL('runtime/tesseract/', document.baseURI).href;
  expect(options).toMatchObject({
    workerPath: `${base}worker.min.js`,
    corePath: base,
    langPath: base,
    cacheMethod: 'none',
    workerBlobURL: false,
  });
  expect(tesseract.terminate).toHaveBeenCalledTimes(1);
});

test('ends the worker when recognition fails', async () => {
  tesseract.recognize.mockRejectedValue(new Error('out of memory'));
  await expect(readStripsInBrowser([strip], new AbortController().signal)).rejects.toThrow('out of memory');
  expect(tesseract.terminate).toHaveBeenCalledTimes(1);
});

test('ends the worker at once when stopped', async () => {
  const controller = new AbortController();
  tesseract.recognize.mockImplementation(() => new Promise(() => {}));
  const reading = readStripsInBrowser([strip], controller.signal);
  await vi.waitFor(() => expect(tesseract.recognize).toHaveBeenCalled());
  controller.abort(new DOMException('Stopped', 'AbortError'));
  await expect(reading).rejects.toThrow('Stopped');
  expect(tesseract.terminate).toHaveBeenCalled();
});

test('doesn’t start when already stopped', async () => {
  const controller = new AbortController();
  controller.abort(new DOMException('Stopped', 'AbortError'));
  await expect(readStripsInBrowser([strip], controller.signal)).rejects.toThrow('Stopped');
  expect(tesseract.createWorker).not.toHaveBeenCalled();
});
