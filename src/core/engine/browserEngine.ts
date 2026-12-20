import { SAMPLE_RATE, type Stereo } from '@/core/audio/types';
import { speedOf } from './hardware';
import { joinParts, partsOf } from './parts';
import { type Engine, EngineError, type Update } from './types';
import type { Reply, Request } from './worker';

/** Runs one request in a worker of its own, and ends the worker however it goes. */
function runWorker(
  request: Request,
  onUpdate: (update: Update) => void,
  signal: AbortSignal,
  transfer: Transferable[] = [],
): Promise<Exclude<Reply, { type: 'update' | 'failed' }>> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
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
      if (data.type === 'failed') reject(new EngineError(data.reason, data.detail));
      else resolve(data);
    };
    worker.postMessage(request, transfer);
  });
}

const slice = ({ left, right }: Stereo, start: number, end: number): Stereo => ({
  left: left.slice(start, end),
  right: right.slice(start, end),
});

/**
 * Runs the models in workers, so the page stays responsive and cancelling is immediate. The song is separated a part
 * at a time, each in a worker of its own, which keeps the memory used near that of a short song.
 */
export const browserEngine: Engine = {
  speed: () => speedOf(navigator.gpu, globalThis),
  async analyse(audio, onUpdate, signal, options = {}) {
    const allowSlow = options.allowSlow ?? false;
    const length = audio.left.length;
    const parts = partsOf(length, SAMPLE_RATE);
    const voices: { part: (typeof parts)[number]; vocals: Stereo }[] = [];
    for (const [index, part] of parts.entries()) {
      const reply = await runWorker(
        { type: 'separate', part: slice(audio, part.start, part.end), first: index === 0, allowSlow },
        (update) => {
          if (update.step === 'separate')
            onUpdate({ step: 'separate', fraction: (index + update.fraction) / parts.length });
          else if (index === 0) onUpdate(update);
        },
        signal,
      );
      if (reply.type !== 'separated') throw new EngineError('failed', `Expected a voice, got ${reply.type}`);
      voices.push({ part, vocals: reply.vocals });
    }
    onUpdate({ step: 'separate', fraction: 1, log: { id: 'log.separated' } });
    const vocals = parts.length === 1 ? voices[0].vocals : joinParts(voices, length);
    const pitchModelUrl = new URL('runtime/basic-pitch/model.json', document.baseURI).href;
    voices.length = 0;
    // The page needs the voice no more, so it is handed over rather than copied. The song stays: it is played.
    const reply = await runWorker({ type: 'finish', audio, vocals, pitchModelUrl, allowSlow }, onUpdate, signal, [
      vocals.left.buffer,
      vocals.right.buffer,
    ]);
    if (reply.type !== 'done') throw new EngineError('failed', `Expected a score, got ${reply.type}`);
    return reply.analysis;
  },
};
