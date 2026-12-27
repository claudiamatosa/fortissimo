/**
 * Everything that is sent to a server goes through this worker: the page itself may only contact its own site. Unlike
 * the workers that download models, this one takes an address from the page, because people choose the server.
 */
import { EngineError, type FailureReason } from '@/logic/engine/types';
import { readAddress } from './address';
import { type Parts, type RecordingResult, readLimits, runJob, type ServerUpdate, type SheetResult } from './client';
import type { Server } from './setting';
import { upload } from './upload';

export type ServerRequest =
  | { type: 'check'; server: Server }
  | { type: 'run'; server: Server; kind: 'recording' | 'sheet'; files: File[] }
  | { type: 'stop' };

export type ServerReply =
  | { type: 'update'; update: ServerUpdate }
  | { type: 'done'; result?: RecordingResult | SheetResult }
  | { type: 'failed'; reason: FailureReason; detail: string };

const reply = (message: ServerReply, transfer: Transferable[] = []) => self.postMessage(message, { transfer });

const parts: Parts = {
  fetch: (...request) => fetch(...request),
  upload,
  wait: (ms, signal) =>
    new Promise((resolve, reject) => {
      const stop = () => {
        clearTimeout(timer);
        reject(signal.reason);
      };
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', stop);
        resolve();
      }, ms);
      signal.addEventListener('abort', stop, { once: true });
    }),
};

const stopping = new AbortController();

self.onmessage = async ({ data }: MessageEvent<ServerRequest>) => {
  if (data.type === 'stop') return stopping.abort();
  const { signal } = stopping;
  try {
    if (readAddress(data.server.address) !== data.server.address) throw new EngineError('server-offline');
    if (data.type === 'check') {
      await readLimits(parts, data.server, signal);
      return reply({ type: 'done' });
    }
    const onUpdate = (update: ServerUpdate) => reply({ type: 'update', update });
    const result = await runJob(parts, data.server, data.kind, data.files, onUpdate, signal);
    reply({ type: 'done', result }, 'backing' in result ? [result.backing] : []);
  } catch (error) {
    const reason = error instanceof EngineError ? error.reason : 'server-failed';
    reply({ type: 'failed', reason, detail: String(error) });
  }
};
