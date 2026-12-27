import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { ServerRequest } from './serverWorker';

const posted = vi.fn();
beforeEach(async () => {
  vi.resetModules();
  posted.mockClear();
  vi.stubGlobal('postMessage', posted);
  await import('./serverWorker');
});
afterEach(() => {
  self.onmessage = null;
  vi.unstubAllGlobals();
});
const send = (data: ServerRequest) => self.onmessage!.call(window, new MessageEvent('message', { data }));
const server = { address: 'https://scores.example.org' };

test('tries a server', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ data: { limits: { fileBytes: 1, files: 1 } } }));
  await send({ type: 'check', server });
  expect(posted).toHaveBeenCalledWith({ type: 'done' }, { transfer: [] });
});

test('gives the reason of a failure', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 401 }));
  await send({ type: 'run', server, kind: 'sheet', files: [] });
  expect(posted).toHaveBeenCalledWith(expect.objectContaining({ type: 'failed', reason: 'server-key' }), {
    transfer: [],
  });
});

test('contacts no address that couldn’t have been typed', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  await send({ type: 'check', server: { address: 'http://scores.example.org' } });
  expect(fetch).not.toHaveBeenCalled();
  expect(posted).toHaveBeenCalledWith(expect.objectContaining({ reason: 'server-offline' }), { transfer: [] });
});
