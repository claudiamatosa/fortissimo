import { EngineError, type FailureReason } from '@/logic/engine/types';
import type { RecordingResult, ServerUpdate, SheetResult } from './client';
import type { ServerReply, ServerRequest } from './serverWorker';
import type { Server } from './setting';

/** How long the worker may take to tell the server that nobody waits any more. */
const LAST_WORDS = 5000;

function ask(
  request: Exclude<ServerRequest, { type: 'stop' }>,
  onUpdate: (update: ServerUpdate) => void,
  signal?: AbortSignal,
): Promise<RecordingResult | SheetResult | undefined> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const worker = new Worker(new URL('./serverWorker.ts', import.meta.url), { type: 'module' });
    const finish = () => {
      signal?.removeEventListener('abort', stop);
      worker.terminate();
    };
    const stop = () => {
      // The page goes on at once, and the worker ends by itself after cancelling the job on the server.
      worker.postMessage({ type: 'stop' } satisfies ServerRequest);
      setTimeout(finish, LAST_WORDS);
      reject(signal!.reason);
    };
    signal?.addEventListener('abort', stop);
    worker.onerror = (event) => {
      finish();
      reject(new EngineError('failed', event.message));
    };
    worker.onmessage = ({ data }: MessageEvent<ServerReply>) => {
      if (data.type === 'update') return signal?.aborted ? undefined : onUpdate(data.update);
      finish();
      if (data.type === 'done') resolve(data.result);
      else reject(new EngineError(data.reason, data.detail));
    };
    worker.postMessage(request);
  });
}

/** Makes a score on the server, from one recording or from pages in order. */
export const runOnServer = (
  server: Server,
  kind: 'recording' | 'sheet',
  files: File[],
  onUpdate: (update: ServerUpdate) => void,
  signal: AbortSignal,
) => ask({ type: 'run', server, kind, files }, onUpdate, signal);

/** Tries the address and the key, without sending any music. The reason it can't be used, or nothing when it can. */
export const checkServer = (server: Server): Promise<FailureReason | undefined> =>
  ask({ type: 'check', server }, () => {}).then(
    () => undefined,
    (error) => (error instanceof EngineError ? error.reason : 'server-failed'),
  );
