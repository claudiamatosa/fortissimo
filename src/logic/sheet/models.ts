import type { Model } from '@claudiamatosa/homr-web';
import { EngineError } from '@/logic/engine/types';
import type { ModelReply } from './modelWorker';

/** The bytes of a model for reading sheet music, downloaded once and then read from the cache, through a worker. */
export const loadSheetModel = (
  model: Model,
  onBytes: (received: number) => void,
  signal?: AbortSignal,
): Promise<ArrayBuffer> =>
  new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const worker = new Worker(new URL('./modelWorker.ts', import.meta.url), { type: 'module' });
    // Ending the worker is what stops a download, so every ending goes through here.
    const finish = () => {
      signal?.removeEventListener('abort', stop);
      worker.terminate();
    };
    const stop = () => {
      finish();
      reject(signal!.reason);
    };
    signal?.addEventListener('abort', stop);
    worker.onerror = (event) => {
      finish();
      reject(new EngineError('download', event.message));
    };
    worker.onmessage = ({ data }: MessageEvent<ModelReply>) => {
      if (data.type === 'bytes') return onBytes(data.received);
      finish();
      if (data.type === 'done') resolve(data.bytes);
      else reject(new EngineError(data.reason, data.detail));
    };
    worker.postMessage({ name: model.name });
  });
