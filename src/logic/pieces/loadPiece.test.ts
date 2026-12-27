import { readFileSync } from 'node:fs';
import { afterEach, expect, test, vi } from 'vitest';
import { PIECES } from './catalogue';
import { loadPiece } from './loadPiece';

const ode = PIECES.find(({ id }) => id === 'ode-to-joy')!;
afterEach(() => vi.unstubAllGlobals());
const answer = (response: () => Response) => {
  const fetched = vi.fn(async (_url: string, _init?: RequestInit) => response());
  vi.stubGlobal('fetch', fetched);
  return fetched;
};

test('makes a song of its own from a piece, with where it came from', async () => {
  const fetched = answer(() => new Response(readFileSync('src/logic/pieces/music/ode-to-joy.mxl')));
  const [one, two] = [await loadPiece(ode), await loadPiece(ode)];
  expect(one).toMatchObject({ title: 'Ode to Joy', composer: 'L. van Beethoven', starter: 'ode-to-joy' });
  expect(one.link).toBe(ode.credit.link);
  expect(one.sheet?.measures).toBe(16);
  expect(one.backing).toBeDefined();
  expect(one.id).not.toBe(two.id);
  expect(fetched.mock.calls[0][0]).toBe(ode.url);
});

test('stops when the file isn’t there', async () => {
  answer(() => new Response('gone', { status: 404 }));
  await expect(loadPiece(ode)).rejects.toThrow('404');
});

test('stops in the same way without a connection', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
  await expect(loadPiece(ode)).rejects.toThrow('Failed to fetch');
});
