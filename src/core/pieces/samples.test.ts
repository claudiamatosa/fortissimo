import { expect, test } from 'vitest';
import { pieceOf } from './catalogue';
import { SAMPLES, sampleSongs } from './samples';

const now = new Date(2026, 11, 25, 0, 0, 30).getTime();

test('makes a song of each sample that is in the catalogue, opened today, in order', () => {
  const songs = sampleSongs(now);
  expect(SAMPLES).toEqual(['ode-to-joy', 'long-long-ago', 'minuet-in-g', 'concerto-in-b-minor']);
  expect(songs.map(({ starter }) => starter)).toEqual(SAMPLES.filter((id) => pieceOf(id)));
  expect(songs[0]).toMatchObject({ title: 'Ode to Joy', composer: 'L. van Beethoven', fromSheet: true, bpm: 100 });
  // Just after midnight as well.
  for (const { openedAt } of songs) expect(new Date(openedAt).getDate()).toBe(25);
  expect(songs.map(({ openedAt }) => openedAt)).toEqual(
    songs.map(({ openedAt }) => openedAt).toSorted((a, b) => b - a),
  );
  expect(songs[0].score().notes.length).toBeGreaterThan(8);
});
