import { createReader, MODELS, type Model, ReadError, type ReadErrorKind } from '@claudiamatosa/homr-web';
import { MAX_SECONDS } from '@/core/audio/decode';
import { EngineError, type FailureReason } from '@/core/engine/types';
import { DEFAULT_BPM } from '@/core/score/movementSpeeds';
import { loadSheetModel } from './models';
import { type ReadStrips, wordsOnPages } from './recognise';
import { readStripsInBrowser } from './textRecognition';
import type { SheetReader } from './types';

const REASONS: Record<ReadErrorKind, FailureReason> = {
  'no-music': 'no-music',
  unreadable: 'unreadable',
  'too-large': 'too-large',
  model: 'reading-download',
  memory: 'failed',
};

/** The limits of homr-web, checked here as well so that nobody waits for the models first. */
const LARGEST_FILE = 200 * 1024 ** 2;
const MOST_FILES = 200;
/**
 * Music longer than this can't become a song, so reading stops as soon as the pages read so far add up to more. Music
 * read from pages has no tempo, so the check at the end uses 96 a minute too.
 */
const MOST_QUARTERS = (MAX_SECONDS * DEFAULT_BPM) / 60;

interface Parts {
  createReader: typeof createReader;
  loadModel: (model: Model, onBytes: (received: number) => void, signal: AbortSignal) => Promise<ArrayBuffer>;
  models: readonly Model[];
  /** Whether this is a phone or tablet, where the graphics card is left alone. */
  isHandheld: () => boolean;
  /** Text recognition, for the words above the music of pictures and scans. */
  readStrips: ReadStrips;
}

/** A sheet reader made of homr-web and the model download; the parts are given in tests. */
export function makeSheetReader({ createReader, loadModel, models, isHandheld, readStrips }: Parts): SheetReader {
  const total = models.reduce((sum, m) => sum + m.bytes, 0);
  return {
    async read(files, onUpdate, signal) {
      if (files.length > MOST_FILES || files.some((file) => file.size > LARGEST_FILE))
        throw new EngineError('too-large');
      let finished = 0;
      // Stops the read for a stop from outside, or once the music is too long.
      const reading = new AbortController();
      const stop = () => reading.abort(signal.reason);
      signal.addEventListener('abort', stop, { once: true });
      const reader = await createReader({
        // The models are fetched by a worker: the page itself may only contact its own site.
        loadModel: async (model) => {
          signal.throwIfAborted();
          const bytes = await loadModel(
            model,
            (received) => onUpdate({ step: 'tools', done: finished + received, total }),
            signal,
          );
          finished += model.bytes;
          return bytes;
        },
        onProgress: ({ step, done, total: pages, quarters = 0 }) => {
          if (step !== 'pages') return;
          onUpdate({ step, done, total: pages });
          // After the last page nothing is saved by stopping, and the check at the end gives the precise reason, such
          // as a time signature that was misread.
          if (quarters > MOST_QUARTERS && done < pages) reading.abort(new EngineError('too-long'));
        },
        assets: new URL('pdfjs/', document.baseURI),
        // On an iPhone the graphics card took about 1 GB more as reading started, and the page was closed. Without
        // it a page takes about four times longer to read.
        providers: isHandheld() ? 'wasm' : 'auto',
      }).catch((error) => {
        signal.removeEventListener('abort', stop);
        throw error instanceof ReadError ? new EngineError(REASONS[error.kind], error.message) : error;
      });
      let read: Awaited<ReturnType<typeof reader.read>>;
      try {
        signal.throwIfAborted();
        // Says that reading has started: homr-web reports a page only once it is read.
        onUpdate({ step: 'pages', done: 0, total: 0 });
        read = await reader.read(files, { signal: reading.signal });
      } catch (error) {
        if (reading.signal.reason instanceof EngineError) throw reading.signal.reason;
        if (error instanceof ReadError) throw new EngineError(REASONS[error.kind], error.message);
        throw error;
      } finally {
        signal.removeEventListener('abort', stop);
        // Closing ends the worker, which is what gives back the memory of the models.
        reader.close();
      }
      const { musicXml, warnings } = read;
      // Only once the models have gone: a phone can't hold them and text recognition together.
      const layout = read.layout && (await wordsOnPages(read.layout, readStrips, signal));
      return { musicXml, hardToRead: warnings.some((w) => w.kind === 'low-resolution'), ...(layout && { layout }) };
    },
  };
}

/** Phones and tablets: a finger is the main way to point. */
const isHandheld = () => matchMedia('(pointer: coarse)').matches;

export const browserSheetReader = makeSheetReader({
  createReader,
  loadModel: loadSheetModel,
  models: MODELS,
  isHandheld,
  readStrips: readStripsInBrowser,
});
