import type { OfflineFiles } from './files';

/** Each version of the app has its own, so that a page still open on the last one finds its files. */
const APP = 'fortissimo-app-';
/** The large files, once used. Kept across versions while they are part of the app. */
const LATER = 'fortissimo-later';
/** What was kept when the app was called ffortissimo, on the same site. */
const BEFORE_RENAME = 'ffortissimo-';

/** Fresh from the site, never from what the browser kept of an older version. */
const fresh = (url: string) => new Request(url, { cache: 'reload' });

/** Keeps every file a page needs to open, before this version takes over. */
export async function keepFiles(files: OfflineFiles, scope: string, storage: CacheStorage) {
  const cache = await storage.open(APP + files.version);
  await cache.addAll(files.kept.map((path) => fresh(new URL(path, scope).href)));
}

/**
 * Lets go of older versions once this one has taken over: all but the last, which a page opened before the update may
 * still need, and everything kept before the app was renamed. Other caches, such as the models, are left alone.
 */
export async function forgetOlder(files: OfflineFiles, scope: string, storage: CacheStorage) {
  const current = APP + files.version;
  for (const name of await storage.keys()) if (name.startsWith(BEFORE_RENAME)) await storage.delete(name);
  // In the order they were made.
  const older = (await storage.keys()).filter((name) => name.startsWith(APP) && name !== current);
  for (const name of older.slice(0, -1)) await storage.delete(name);
  if (!(await storage.has(LATER))) return;
  const later = await storage.open(LATER);
  const wanted = new Set(files.later.map((path) => new URL(path, scope).href));
  for (const request of await later.keys()) if (!wanted.has(request.url)) await later.delete(request);
}

/**
 * The answer to a request from the app, or `undefined` for one this worker leaves to the browser: anything that isn't a
 * file of the app, such as Storybook or the models. The app's files come from what was kept, so it opens offline.
 */
export function answer(
  request: Request,
  files: OfflineFiles,
  scope: string,
  storage: CacheStorage,
  load: typeof fetch,
): Promise<Response> | undefined {
  if (request.method !== 'GET') return undefined;
  const url = new URL(request.url);
  if (!url.href.startsWith(scope)) return undefined;
  const path = url.pathname.slice(new URL(scope).pathname.length);
  // Any address of the page, such as one that starts a walkthrough, opens the page that was kept.
  const isPage = request.mode === 'navigate' && (path === '' || path === 'index.html');
  if (isPage) return fromCache(new URL('./', scope).href, files, storage, () => load(request));
  if (files.kept.includes(path)) return fromCache(url.href, files, storage, () => load(request));
  if (files.later.includes(path)) return keptOnceUsed(request, storage, load);
  return undefined;
}

/** From this version first, as the page has the same address in every version. Then from the last, if it is there. */
async function fromCache(key: string, files: OfflineFiles, storage: CacheStorage, otherwise: () => Promise<Response>) {
  const current = await storage.open(APP + files.version);
  return (
    (await current.match(key, { ignoreSearch: true })) ??
    (await storage.match(key, { ignoreSearch: true })) ??
    otherwise()
  );
}

async function keptOnceUsed(request: Request, storage: CacheStorage, load: typeof fetch) {
  const kept = await storage.match(request.url);
  if (kept) return kept;
  const response = await load(request);
  if (response.ok) {
    const cache = await storage.open(LATER);
    await cache.put(request.url, response.clone());
  }
  return response;
}
