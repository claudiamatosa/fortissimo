import { MODELS as READING_MODELS } from '@claudiamatosa/homr-web';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { MODELS, prepareModel, removeModels, removeOldModels, storedModelBytes } from './models';

/** SHA-256 of the bytes 1, 2, 3, 4. */
const sha256 = '9f64a747e1b97f131fabb6b447296c9b6f0201e79fb3c5356e6c77e89b6a806a';
const model = { url: 'https://models.test/a.onnx', bytes: 4, sha256 };
const right = () => new Uint8Array([1, 2, 3, 4]);
const answer = (body: BodyInit | null, status = 200) => {
  const fetch = vi.fn(async () => new Response(body, { status }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
const load = async (onBytes = (_: number) => {}) => [...new Uint8Array(await (await prepareModel(model, onBytes))())];

/** The browser's Cache Storage, in memory. */
let stored: Map<string, Map<string, Response>>;
beforeEach(() => {
  stored = new Map();
  vi.stubGlobal('caches', {
    keys: async () => [...stored.keys()],
    has: async (name: string) => stored.has(name),
    delete: async (name: string) => stored.delete(name),
    open: async (name: string) => {
      const files = stored.get(name) ?? new Map<string, Response>();
      stored.set(name, files);
      return {
        keys: async () => [...files.keys()].map((url) => ({ url })),
        match: async (url: string) => files.get(url)?.clone(),
        put: async (url: string, response: Response) => void files.set(url, response),
        delete: async ({ url }: { url: string }) => files.delete(url),
      };
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

test('downloads a model once and keeps it', async () => {
  const fetch = answer(right());
  const progress = vi.fn();
  expect(await load(progress)).toEqual([1, 2, 3, 4]);
  expect(progress).toHaveBeenLastCalledWith(4);
  expect(await load(progress)).toEqual([1, 2, 3, 4]);
  expect(fetch).toHaveBeenCalledTimes(1);
});

test.each([
  ['the server refuses', () => answer(null, 404)],
  ['the file is cut short', () => answer(new Uint8Array(3))],
  ['the file is larger than expected', () => answer(new Uint8Array(5))],
  ['the file has been swapped for another of the same size', () => answer(new Uint8Array(4))],
  ['there is no connection', () => vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')))],
])('reports a failed download, and keeps nothing, when %s', async (_, setUp) => {
  setUp();
  await expect(load()).rejects.toMatchObject({ reason: 'download' });
  expect([...stored.values()].every((files) => files.size === 0)).toBe(true);
});

test.each([
  ['storage is blocked', { open: () => Promise.reject(new Error('blocked')) }],
  [
    'the disk is full',
    { open: async () => ({ match: async () => undefined, put: () => Promise.reject(new Error('full')) }) },
  ],
])('still works when %s', async (_, caches) => {
  vi.stubGlobal('caches', caches);
  answer(right());
  expect(await load()).toHaveLength(4);
});

test('says so when a model is removed before it is read', async () => {
  answer(right());
  const read = await prepareModel(model, () => {});
  stored.get('counterpart-models-v1')!.clear();
  await expect(read()).rejects.toMatchObject({ reason: 'download' });
});

test('measures and removes what is stored', async () => {
  expect(await storedModelBytes()).toBe(0);
  expect(await removeModels()).toBe(false);
  const cache = await caches.open('counterpart-models-v1');
  await cache.put(MODELS.beats.url, new Response());
  expect(await storedModelBytes()).toBe(MODELS.beats.bytes);
  expect(await removeModels()).toBe(true);
  expect(await storedModelBytes()).toBe(0);
});

test('clears out models from earlier versions, and nothing else', async () => {
  for (const name of ['counterpart-models-v0', 'another-app']) await caches.open(name);
  const cache = await caches.open('counterpart-models-v1');
  await cache.put(MODELS.beats.url, new Response());
  await cache.put('https://models.test/retired.onnx', new Response());
  await removeOldModels();
  expect([...stored.keys()]).toEqual(['another-app', 'counterpart-models-v1']);
  expect([...stored.get('counterpart-models-v1')!.keys()]).toEqual([MODELS.beats.url]);
});

test('asks for one exact version of every model', () => {
  for (const { url } of Object.values(MODELS)) expect(url).toMatch(/\/resolve\/[0-9a-f]{40}\//);
});

test('keeps the reading models when old models are removed', async () => {
  const cache = await caches.open('counterpart-models-v1');
  for (const { url } of READING_MODELS) await cache.put(url, new Response());
  await cache.put('https://models.test/retired.onnx', new Response());
  await removeOldModels();
  expect([...stored.get('counterpart-models-v1')!.keys()]).toEqual(READING_MODELS.map(({ url }) => url));
});

test('counts the reading models in the space used', async () => {
  const cache = await caches.open('counterpart-models-v1');
  for (const { url } of READING_MODELS) await cache.put(url, new Response());
  expect(await storedModelBytes()).toBe(READING_MODELS.reduce((sum, { bytes }) => sum + bytes, 0));
});
