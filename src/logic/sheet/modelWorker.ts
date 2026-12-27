/**
 * Downloads one model for reading sheet music, or reads it from the cache, in a worker: the page itself may only
 * contact its own site, and the models are cached where the audio models are.
 */
import { MODELS, type Model } from '@claudiamatosa/homr-web';
import { prepareModel } from '@/logic/engine/models';
import { EngineError, type FailureReason } from '@/logic/engine/types';

export type ModelReply =
  | { type: 'bytes'; received: number }
  | { type: 'done'; bytes: ArrayBuffer }
  | { type: 'failed'; reason: FailureReason; detail: string };

const reply = (message: ModelReply, transfer: Transferable[] = []) => self.postMessage(message, { transfer });

// The page names a model, and only a model from the pinned list is fetched: this worker has no security policy of
// its own, so it never takes an address from the page.
self.onmessage = async ({ data }: MessageEvent<{ name: Model['name'] }>) => {
  try {
    const model = MODELS.find(({ name }) => name === data.name);
    if (!model) throw new EngineError('download', `Unknown model ${String(data.name)}`);
    const read = await prepareModel(model, (received) => reply({ type: 'bytes', received }));
    const bytes = await read();
    reply({ type: 'done', bytes }, [bytes]);
  } catch (error) {
    reply({ type: 'failed', reason: error instanceof EngineError ? error.reason : 'download', detail: String(error) });
  }
};
