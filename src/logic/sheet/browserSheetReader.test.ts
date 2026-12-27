import type { ReadStrips } from '@claudiamatosa/fortissimo-core/sheet/recognise';
import { ReadError } from '@claudiamatosa/homr-web';
import { expect, test, vi } from 'vitest';
import { makeSheetReader } from './browserSheetReader';
import type { SheetUpdate } from './types';

const files = [new File(['%PDF-'], 'tune.pdf')];
const LAYOUT = [{ file: 1, page: 1, lines: [{ measure: 0, top: 0.2, bottom: 0.25, left: 0.1, right: 0.9 }], text: [] }];
const result = (warnings: unknown[] = []) => ({ musicXml: '<score-partwise/>', pages: [], warnings, layout: LAYOUT });

/** A homr-web whose reader does what the test says, and remembers being closed. */
function fake(
  read: (
    onProgress: (p: { step: 'pages'; done: number; total: number; quarters?: number }) => void,
    signal?: AbortSignal,
  ) => Promise<unknown>,
  isHandheld = false,
  readStrips: ReadStrips = vi.fn(async () => []),
) {
  const close = vi.fn();
  const createReader = vi.fn(
    async (options: {
      loadModel(m: { bytes: number }): Promise<ArrayBuffer>;
      onProgress?(p: unknown): void;
      providers?: string;
    }) => {
      await options.loadModel({ bytes: 10 } as never);
      await options.loadModel({ bytes: 30 } as never);
      return {
        read: (_files: unknown, { signal }: { signal?: AbortSignal } = {}) =>
          read((p) => options.onProgress?.(p), signal),
        close,
      };
    },
  );
  const loadModel = vi.fn(async (model: { bytes: number }, onBytes: (n: number) => void) => {
    onBytes(model.bytes);
    return new ArrayBuffer(1);
  });
  return {
    reader: makeSheetReader({
      createReader: createReader as never,
      loadModel: loadModel as never,
      models: [{ bytes: 10 }, { bytes: 30 }] as never,
      isHandheld: () => isHandheld,
      readStrips,
    }),
    close,
    createReader,
  };
}

test('reports model bytes and pages as progress', async () => {
  const { reader } = fake(async (progress) => {
    progress({ step: 'pages', done: 1, total: 2 });
    return result();
  });
  const updates: SheetUpdate[] = [];
  await reader.read(files, (u) => updates.push(u), new AbortController().signal);
  expect(updates).toEqual([
    { step: 'tools', done: 10, total: 40 },
    { step: 'tools', done: 40, total: 40 },
    // Reading has started; how many pages there are is known after the first.
    { step: 'pages', done: 0, total: 0 },
    { step: 'pages', done: 1, total: 2 },
  ]);
});

/** A read of two pages that stops, as homr-web does, when its signal is aborted after the first. */
const twoPages = (quarters: number) => {
  const pagesRead: number[] = [];
  const homr = fake(async (progress, signal) => {
    progress({ step: 'pages', done: 1, total: 2, quarters });
    pagesRead.push(1);
    signal?.throwIfAborted();
    progress({ step: 'pages', done: 2, total: 2, quarters: quarters * 2 });
    pagesRead.push(2);
    return result();
  });
  return { ...homr, pagesRead };
};

test('stops reading as soon as the music is longer than ten minutes', async () => {
  // At 96 crotchets a minute, ten minutes are 960 of them.
  const { reader, close, pagesRead } = twoPages(961);
  await expect(reader.read(files, () => {}, new AbortController().signal)).rejects.toMatchObject({
    reason: 'too-long',
  });
  expect(pagesRead).toEqual([1]);
  expect(close).toHaveBeenCalled();
});

test('keeps reading music up to ten minutes long', async () => {
  const { reader, pagesRead } = twoPages(480);
  await reader.read(files, () => {}, new AbortController().signal);
  expect(pagesRead).toEqual([1, 2]);
});

test('leaves the last page to the check at the end, which knows a misread time signature from a long piece', async () => {
  // A 4/4 misread as 44/4 on a one-page piece: nothing is left to read, so nothing is saved by stopping.
  const { reader } = fake(async (progress, signal) => {
    progress({ step: 'pages', done: 1, total: 1, quarters: 1100 });
    signal?.throwIfAborted();
    return result();
  });
  await expect(reader.read(files, () => {}, new AbortController().signal)).resolves.toMatchObject({
    musicXml: '<score-partwise/>',
  });
});

test('says a piece is hard to read when a page is low-resolution', async () => {
  const low = fake(async () => result([{ kind: 'low-resolution', file: 1, page: 1, staffSpace: 7 }]));
  expect(await low.reader.read(files, () => {}, new AbortController().signal)).toEqual({
    musicXml: '<score-partwise/>',
    hardToRead: true,
    layout: LAYOUT,
  });
  const fine = fake(async () => result([{ kind: 'empty-page', file: 1, page: 2 }]));
  expect((await fine.reader.read(files, () => {}, new AbortController().signal)).hardToRead).toBe(false);
});

test.each([
  ['no-music', 'no-music'],
  ['unreadable', 'unreadable'],
  ['too-large', 'too-large'],
  ['model', 'reading-download'],
  ['memory', 'failed'],
] as const)('maps homr-web’s %s to %s', async (kind, reason) => {
  const { reader, close } = fake(async () => {
    throw new ReadError(kind, 'x');
  });
  await expect(reader.read(files, () => {}, new AbortController().signal)).rejects.toMatchObject({ reason });
  expect(close).toHaveBeenCalled();
});

test('closes the reader after a read, and lets a stop through as it is', async () => {
  const done = fake(async () => result());
  await done.reader.read(files, () => {}, new AbortController().signal);
  expect(done.close).toHaveBeenCalled();
  const controller = new AbortController();
  const stopped = fake(async () => {
    controller.abort();
    throw controller.signal.reason;
  });
  await expect(stopped.reader.read(files, () => {}, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(stopped.close).toHaveBeenCalled();
});

test('passes the stop on to the model download', async () => {
  const controller = new AbortController();
  const loadModel = vi.fn(async (_model: unknown, _onBytes: unknown, signal: AbortSignal) => {
    controller.abort();
    signal.throwIfAborted();
    return new ArrayBuffer(1);
  });
  const createReader = async (options: { loadModel(m: unknown): Promise<ArrayBuffer> }) =>
    options.loadModel({ bytes: 1 });
  const reader = makeSheetReader({
    createReader: createReader as never,
    loadModel: loadModel as never,
    models: [],
    isHandheld: () => false,
    readStrips: vi.fn(),
  });
  await expect(reader.read(files, () => {}, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
  expect(loadModel).toHaveBeenCalledWith(expect.anything(), expect.anything(), controller.signal);
});

test('refuses files that are too large before downloading anything', async () => {
  const createReader = vi.fn();
  const reader = makeSheetReader({
    createReader,
    loadModel: vi.fn(),
    models: [],
    isHandheld: () => false,
    readStrips: vi.fn(),
  });
  const large = new File(['%PDF-'], 'large.pdf');
  Object.defineProperty(large, 'size', { value: 300 * 1024 ** 2 });
  const many = Array.from({ length: 201 }, (_, i) => new File(['x'], `${i}.png`));
  for (const tooMuch of [[large], many])
    await expect(reader.read(tooMuch, () => {}, new AbortController().signal)).rejects.toMatchObject({
      reason: 'too-large',
    });
  expect(createReader).not.toHaveBeenCalled();
});

test('leaves the graphics card alone on phones and tablets, where it takes too much memory', async () => {
  for (const [isHandheld, providers] of [
    [true, 'wasm'],
    [false, 'auto'],
  ] as const) {
    const { reader, createReader } = fake(async () => result(), isHandheld);
    await reader.read(files, () => {}, new AbortController().signal);
    expect(createReader).toHaveBeenCalledWith(expect.objectContaining({ providers }));
  }
});

test('reads the words above the music of pictures once the reader is closed, which frees its memory', async () => {
  const strip = { measure: 0, top: 0, bottom: 0.2, width: 10, height: 2, data: new Uint8ClampedArray(80) };
  const pictures = [{ ...LAYOUT[0], strips: [strip] }];
  const order: string[] = [];
  const readStrips = vi.fn(async () => {
    order.push('words');
    return [[{ text: 'Sonata', left: 4, top: 0, width: 2, height: 1, confidence: 95 }]];
  });
  const { reader, close } = fake(async () => ({ ...result(), layout: pictures }), false, readStrips);
  close.mockImplementation(() => order.push('closed'));
  const { layout } = await reader.read(files, () => {}, new AbortController().signal);
  expect(order).toEqual(['closed', 'words']);
  expect(layout![0].strips).toBeUndefined();
  expect(layout![0].text.map(({ text }) => text)).toEqual(['Sonata']);
});

test('downloads nothing for text recognition when every page has its words', async () => {
  const readStrips = vi.fn();
  const { reader } = fake(async () => result(), false, readStrips);
  await reader.read(files, () => {}, new AbortController().signal);
  expect(readStrips).not.toHaveBeenCalled();
});
