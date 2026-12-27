import { AUDIO_MODELS, type Model } from '@claudiamatosa/fortissimo-core/engine/models';
import { MODELS as READING_MODELS } from '@claudiamatosa/homr-web';
import { EngineError } from './types';

/** The app's first name. Another one here would leave 264 MB behind in people's browsers. */
const PREFIX = 'counterpart-models';
const CACHE = `${PREFIX}-v1`;

/**
 * Each address names one exact version, and the fingerprint is checked too, so nobody can swap a model for another.
 * To update one, take both from its page on Hugging Face.
 *
 * The voice is separated with HTDemucs here, and not with the model in fortissimo-core: that one is too slow on a
 * graphics card until onnxruntime-web runs it faster (issue 52).
 */
export const MODELS = {
  separation: {
    url: 'https://huggingface.co/timcsy/demucs-web-onnx/resolve/92e33df61cfc9eb820272aaa62d2ef6dcf4d950d/htdemucs_embedded.onnx',
    bytes: 180_534_758,
    sha256: 'e5e425c17683f163a472462eb5f5a4ffcd11c31858d57fbd0833b012d8b88077',
  },
  beats: AUDIO_MODELS.beats,
} satisfies Record<string, Model>;

/**
 * Makes sure a model is in the browser, downloading it once. Returns how to read it, which works one time.
 * Reading later keeps a large model out of memory until it is needed.
 */
export async function prepareModel(model: Model, onBytes: (n: number) => void): Promise<() => Promise<ArrayBuffer>> {
  const cache = await caches.open(CACHE).catch(() => undefined);
  const read = async () => (await cache?.match(model.url))?.arrayBuffer();
  const readStored = async () => {
    const bytes = await read();
    if (!bytes) throw new EngineError('download', 'The stored model has gone');
    return bytes;
  };
  if (await cache?.match(model.url)) {
    onBytes(model.bytes);
    return readStored;
  }

  let bytes: Uint8Array<ArrayBuffer> | undefined = await download(model, onBytes);
  // A full disk only means downloading again next time.
  const isStored = await cache?.put(model.url, new Response(bytes)).then(
    () => true,
    () => false,
  );
  if (isStored) {
    bytes = undefined;
    return readStored;
  }
  return async () => {
    const { buffer } = bytes!;
    bytes = undefined;
    return buffer;
  };
}

async function download(model: Model, onBytes: (n: number) => void) {
  const bytes = new Uint8Array(model.bytes);
  let received = 0;
  try {
    const response = await fetch(model.url);
    if (!response.ok || !response.body) throw new Error(`Status ${response.status}`);
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes.set(value, received);
      received += value.length;
      onBytes(received);
    }
    if (received !== model.bytes) throw new Error(`Expected ${model.bytes} bytes, got ${received}`);
    if ((await fingerprint(bytes)) !== model.sha256) throw new Error('This is not the expected model');
  } catch (error) {
    throw new EngineError('download', String(error));
  }
  return bytes;
}

const fingerprint = async (bytes: Uint8Array<ArrayBuffer>) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

/** Deletes models that this version of the app no longer uses. */
export async function removeOldModels() {
  // The models that read sheet music share the cache.
  const current = new Set([...Object.values(MODELS), ...READING_MODELS].map(({ url }) => url));
  for (const name of await caches.keys()) {
    if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
  }
  if (!(await caches.has(CACHE))) return;
  const cache = await caches.open(CACHE);
  for (const request of await cache.keys()) if (!current.has(request.url)) await cache.delete(request);
}

/** The space the models take in this browser. */
export async function storedModelBytes() {
  if (!(await caches.has(CACHE))) return 0;
  const urls = new Set((await (await caches.open(CACHE)).keys()).map(({ url }) => url));
  return [...Object.values(MODELS), ...READING_MODELS].reduce(
    (sum, { url, bytes }) => sum + (urls.has(url) ? bytes : 0),
    0,
  );
}

/** Deletes every model. They download again for the next song. Says whether there was anything to delete. */
export const removeModels = async () => caches.delete(CACHE);
