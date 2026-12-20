import { speedOf } from './hardware';
import { type Engine, EngineError } from './types';
import type { Reply, Request } from './worker';

/** Runs the models in a worker, so the page stays responsive and cancelling is immediate. */
export const browserEngine: Engine = {
  speed: () => speedOf(navigator.gpu, globalThis),
  analyse: (audio, onUpdate, signal, options = {}) =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
      // Stopping the worker is what gives back the models' memory, so every ending goes through here.
      const finish = () => {
        signal.removeEventListener('abort', cancel);
        worker.terminate();
      };
      const cancel = () => {
        finish();
        reject(signal.reason);
      };
      signal.addEventListener('abort', cancel);
      worker.onerror = (event) => {
        finish();
        reject(new EngineError('failed', event.message));
      };
      worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        if (data.type === 'update') return onUpdate(data.update);
        finish();
        if (data.type === 'done') resolve(data.analysis);
        else reject(new EngineError(data.reason, data.detail));
      };
      const pitchModelUrl = new URL('runtime/basic-pitch/model.json', document.baseURI).href;
      worker.postMessage({ audio, pitchModelUrl, allowSlow: options.allowSlow ?? false } satisfies Request);
    }),
};
