import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { EXAMPLE_ID, exampleSong, isExample } from './example';
import { newSong } from './newSong';

beforeEach(() => {
  vi.stubGlobal('fetch', async () => new Response(readFileSync('src/logic/pieces/music/ode-to-joy.mxl')));
});
afterEach(() => void vi.unstubAllGlobals());

test('the example is a short song from sheet music, with a backing', async () => {
  const song = await exampleSong();
  expect(song).toMatchObject({ id: EXAMPLE_ID, title: 'Ode to Joy', composer: 'L. van Beethoven' });
  expect(song.sheet).toMatchObject({ measures: 16, bpm: 100, key: { fifths: 2 } });
  expect(song.sheet!.notes).toHaveLength(62);
  expect(song.backing).toBeDefined();
  expect(song.settings.accompaniment).toBe('backing-metronome');
});

test('only the example is the example', async () => {
  expect(isExample(await exampleSong())).toBe(true);
  expect(isExample(newSong('Mine'))).toBe(false);
});
