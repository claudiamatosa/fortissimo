import { afterEach, beforeEach, expect, test, vi } from 'vitest';

interface Processor {
  port: { postMessage: ReturnType<typeof vi.fn> };
  process: (inputs: Float32Array[][]) => boolean;
}
let Capture: new () => Processor;

beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal('sampleRate', 48_000);
  vi.stubGlobal('currentTime', 0);
  vi.stubGlobal(
    'AudioWorkletProcessor',
    class {
      port = { postMessage: vi.fn() };
    },
  );
  vi.stubGlobal('registerProcessor', (_name: string, processor: typeof Capture) => {
    Capture = processor;
  });
  // @ts-expect-error: it runs apart from the page, so it exports nothing.
  await import('./capture.worklet.js');
});
afterEach(() => vi.unstubAllGlobals());

test('sends pieces with the time they began, and keeps a pause as silence', () => {
  const capture = new Capture();
  for (let block = 0; block < 16; block++) {
    vi.stubGlobal('currentTime', 1 + (block * 128) / 48_000);
    // Nothing arrives for the second block.
    expect(capture.process(block === 1 ? [[]] : [[new Float32Array(128).fill(0.5)]])).toBe(true);
  }
  expect(capture.port.postMessage).toHaveBeenCalledOnce();
  const { piece, at } = capture.port.postMessage.mock.lastCall![0];
  expect(at).toBeCloseTo(1);
  expect(piece).toHaveLength(2048);
  expect([piece[127], piece[128], piece[255], piece[256]]).toEqual([0.5, 0, 0, 0.5]);
});
