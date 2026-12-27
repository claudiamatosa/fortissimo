// @vitest-environment node
import { expect, test, vi } from 'vitest';
import type { OfflineFiles } from './files';
import { answer, forgetOlder, keepFiles } from './offlineCache';

const SCOPE = 'https://example.org/fortissimo/';
const site = (path: string) => new URL(path, SCOPE).href;

/** What the site would send: each file says which version it is from. */
const server = (version: string) =>
  vi.fn(async (input: RequestInfo | URL) => {
    const url = input instanceof Request ? input.url : String(input);
    return url.includes('missing') ? new Response('', { status: 404 }) : new Response(`${version} ${url}`);
  });

/** The browser's caches, in memory, as far as the worker uses them. */
function fakeCaches(load: typeof fetch) {
  const all = new Map<string, Map<string, Response>>();
  const urlOf = (key: RequestInfo | URL) => (key instanceof Request ? key.url : String(key));
  const strip = (url: string) => url.split('?')[0];
  const find = (cache: Map<string, Response>, key: RequestInfo | URL, options?: CacheQueryOptions) => {
    const url = urlOf(key);
    const found = options?.ignoreSearch ? [...cache].find(([kept]) => strip(kept) === strip(url))?.[1] : cache.get(url);
    return found?.clone();
  };
  const cacheOf = (cache: Map<string, Response>) =>
    ({
      addAll: async (requests: Request[]) => {
        for (const request of requests) cache.set(request.url, await load(request));
      },
      put: async (key: RequestInfo | URL, response: Response) => void cache.set(urlOf(key), response),
      match: async (key: RequestInfo | URL, options?: CacheQueryOptions) => find(cache, key, options),
      keys: async () => [...cache.keys()].map((url) => new Request(url)),
      delete: async (key: RequestInfo | URL) => cache.delete(urlOf(key)),
    }) as unknown as Cache;
  const storage = {
    open: async (name: string) => {
      if (!all.has(name)) all.set(name, new Map());
      return cacheOf(all.get(name)!);
    },
    keys: async () => [...all.keys()],
    has: async (name: string) => all.has(name),
    delete: async (name: string) => all.delete(name),
    match: async (key: RequestInfo | URL, options?: CacheQueryOptions) => {
      for (const cache of all.values()) {
        const found = find(cache, key, options);
        if (found) return found;
      }
      return undefined;
    },
  } as unknown as CacheStorage;
  return { storage, all };
}

const files = (version: string, later = ['assets/big.wasm']): OfflineFiles => ({
  version,
  kept: ['./', 'index.html', 'assets/index-1.js'],
  later,
});
/** Opening the page. Only browsers can make such a request, so the mode is added. */
const page = (url = SCOPE) => Object.defineProperty(new Request(url), 'mode', { value: 'navigate' });
const text = async (response?: Promise<Response>) => (await response)?.text();

test('keeps the page and its files, and opens them without a connection', async () => {
  const { storage } = fakeCaches(server('v1'));
  await keepFiles(files('v1'), SCOPE, storage);
  const offline = vi.fn(async () => Promise.reject(new TypeError('offline')));
  expect(await text(answer(page(), files('v1'), SCOPE, storage, offline))).toBe(`v1 ${SCOPE}`);
  // An address that starts a walkthrough opens the same page.
  expect(await text(answer(page(`${SCOPE}?walkthrough=student`), files('v1'), SCOPE, storage, offline))).toBe(
    `v1 ${SCOPE}`,
  );
  const script = new Request(site('assets/index-1.js'));
  expect(await text(answer(script, files('v1'), SCOPE, storage, offline))).toBe(`v1 ${site('assets/index-1.js')}`);
  expect(offline).not.toHaveBeenCalled();
});

test('keeps a large file the first time it is used', async () => {
  const load = server('v1');
  const { storage } = fakeCaches(load);
  const big = () => new Request(site('assets/big.wasm'));
  expect(await text(answer(big(), files('v1'), SCOPE, storage, load))).toBe(`v1 ${site('assets/big.wasm')}`);
  expect(load).toHaveBeenCalledOnce();
  const offline = vi.fn(async () => Promise.reject(new TypeError('offline')));
  expect(await text(answer(big(), files('v1'), SCOPE, storage, offline))).toBe(`v1 ${site('assets/big.wasm')}`);
});

test('doesn’t keep a large file that couldn’t be fetched', async () => {
  const load = server('v1');
  const { storage, all } = fakeCaches(load);
  const missing = new Request(site('assets/missing.wasm'));
  expect((await answer(missing, files('v1', ['assets/missing.wasm']), SCOPE, storage, load))?.status).toBe(404);
  expect(all.get('fortissimo-later')?.size ?? 0).toBe(0);
});

test('leaves to the browser what isn’t a file of the app', () => {
  const { storage } = fakeCaches(server('v1'));
  const load = server('v1');
  for (const request of [
    new Request(site('storybook/index.html')),
    new Request('https://huggingface.co/model.onnx'),
    new Request(site('assets/index-1.js'), { method: 'POST', body: 'x' }),
  ])
    expect(answer(request, files('v1'), SCOPE, storage, load)).toBeUndefined();
});

test('opens the new version once it is kept, and lets go of all but the last older one', async () => {
  let version = 'v1';
  const { storage, all } = fakeCaches(vi.fn(async (request: RequestInfo | URL) => server(version)(request)));
  for (version of ['v1', 'v2', 'v3']) await keepFiles(files(version), SCOPE, storage);
  await storage.open('counterpart-models-v1');
  await forgetOlder(files('v3'), SCOPE, storage);
  expect([...all.keys()]).toEqual(['fortissimo-app-v2', 'fortissimo-app-v3', 'counterpart-models-v1']);
  const offline = vi.fn(async () => Promise.reject(new TypeError('offline')));
  expect(await text(answer(page(), files('v3'), SCOPE, storage, offline))).toBe(`v3 ${SCOPE}`);
});

test('lets go of large files that are no longer part of the app', async () => {
  const load = server('v1');
  const { storage, all } = fakeCaches(load);
  await answer(new Request(site('assets/old.wasm')), files('v1', ['assets/old.wasm']), SCOPE, storage, load);
  await answer(new Request(site('assets/big.wasm')), files('v1'), SCOPE, storage, load);
  await forgetOlder(files('v2'), SCOPE, storage);
  expect([...all.get('fortissimo-later')!.keys()]).toEqual([site('assets/big.wasm')]);
});

test('lets go of what was kept when the app was called ffortissimo', async () => {
  const load = server('v1');
  const { storage, all } = fakeCaches(load);
  await storage.open('ffortissimo-app-v9');
  await storage.open('ffortissimo-later');
  await keepFiles(files('v1'), SCOPE, storage);
  await forgetOlder(files('v1'), SCOPE, storage);
  expect([...all.keys()]).toEqual(['fortissimo-app-v1']);
});
