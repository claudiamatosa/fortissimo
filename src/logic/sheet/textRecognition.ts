import type { ReadStrips, Word } from '@claudiamatosa/fortissimo-core/sheet/recognise';
import { createWorker, OEM, type RecognizeResult } from 'tesseract.js';

/** The words of one strip, with their boxes in its pixels. */
const wordsOf = ({ data }: RecognizeResult): Word[] =>
  (data.blocks ?? []).flatMap((block) =>
    block.paragraphs.flatMap((paragraph) =>
      paragraph.lines.flatMap((line) =>
        line.words.map(({ text, confidence, bbox }) => ({
          text,
          left: bbox.x0,
          top: bbox.y0,
          width: bbox.x1 - bbox.x0,
          height: bbox.y1 - bbox.y0,
          confidence,
        })),
      ),
    ),
  );

/**
 * Reads the words of strips with Tesseract.js, in a worker of its own that ends afterwards, which frees its memory.
 * Its worker, its WebAssembly and the English data (about 7 MB) come from this site, copied there from the pinned
 * packages by scripts/copy-runtime.mjs, so the page contacts nothing else and keeps them for offline use.
 */
export const readStripsInBrowser: ReadStrips = async (strips, signal) => {
  signal.throwIfAborted();
  const files = new URL('runtime/tesseract/', document.baseURI).href;
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: `${files}worker.min.js`,
    corePath: files,
    langPath: files,
    // The service worker keeps the files; Tesseract's own cache would be a second copy.
    cacheMethod: 'none',
    workerBlobURL: false,
  });
  let stop: () => void = () => {};
  const stopped = new Promise<never>((_, reject) => {
    stop = () => reject(signal.reason);
  });
  // A stop between two strips is seen by throwIfAborted, with nothing waiting on this.
  stopped.catch(() => {});
  signal.addEventListener('abort', stop);
  try {
    const words: Word[][] = [];
    for (const strip of strips) {
      signal.throwIfAborted();
      const canvas = new OffscreenCanvas(strip.width, strip.height);
      // The pixels come from the worker in a plain ArrayBuffer, never a shared one.
      const pixels = strip.data as Uint8ClampedArray<ArrayBuffer>;
      canvas.getContext('2d')?.putImageData(new ImageData(pixels, strip.width, strip.height), 0, 0);
      words.push(wordsOf(await Promise.race([worker.recognize(canvas, {}, { blocks: true }), stopped])));
    }
    return words;
  } finally {
    signal.removeEventListener('abort', stop);
    await worker.terminate().catch(() => {});
  }
};
