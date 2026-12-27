// @vitest-environment node

import { strToU8, zipSync } from 'fflate';
import { expect, test } from 'vitest';
import { markOf, readMusicFile, startMusicFile } from './musicFile';
import { openPracticeFile, savePracticeFile } from './practiceFile';
import type { Project } from './types';

const song = (id: string, title: string): Project => ({
  id,
  title,
  fileName: `${title}.mp3`,
  duration: 2 / 44100,
  melody: [{ start: 0, end: 1, midi: 64 }],
  grid: { beats: [0, 0.5, 1], beatsPerBar: 4, bpm: 120 },
  original: { left: new Float32Array([0.5, 0]), right: new Float32Array([0, 0.5]) },
  backing: { left: new Float32Array([0.25, 0]), right: new Float32Array([0, -0.25]) },
  settings: { difficulty: 'Expert', accompaniment: 'metronome', position: 12.5 },
  edits: {
    Expert: {
      past: [null],
      present: { notes: [{ start: 0, length: 4, midi: 64, marks: ['hold'], spans: {} }], rests: [], changes: 1 },
      future: [],
    },
  },
});

async function fileOf(...songs: Project[]) {
  const file = startMusicFile();
  for (const piece of songs)
    await file.add({ id: piece.id, title: piece.title, mark: await markOf(piece) }, savePracticeFile(piece));
  return file.finish();
}

const zipOf = (list: unknown, extra: Record<string, Uint8Array> = {}) =>
  new Blob([zipSync({ 'music.json': strToU8(JSON.stringify(list)), ...extra }) as Uint8Array<ArrayBuffer>]);

test('keeps several pieces in one file, and opens each of them again', async () => {
  const before = Date.now();
  const music = (await readMusicFile(await fileOf(song('one', 'Northbound'), song('two', 'Ode to Joy'))))!;
  expect(music.savedAt).toBeGreaterThanOrEqual(before);
  expect(music.pieces).toEqual([
    { id: 'one', title: 'Northbound', mark: expect.stringMatching(/^[0-9a-f]{64}$/) },
    { id: 'two', title: 'Ode to Joy', mark: expect.stringMatching(/^[0-9a-f]{64}$/) },
  ]);
  const second = await music.open(1);
  expect(second.title).toBe('Ode to Joy');
  expect(second.edits).toEqual(song('two', 'Ode to Joy').edits);
  expect(second.original?.left[0]).toBeCloseTo(0.5, 3);
});

test('gives the same mark to a piece before and after it has been in a file', async () => {
  const piece = song('one', 'Northbound');
  const opened = await openPracticeFile(savePracticeFile(piece));
  expect(await markOf(opened)).toBe(await markOf(piece));
});

test('marks a piece by its name and notes, not by its place, speed or what can be undone', async () => {
  const piece = song('one', 'Northbound');
  const mark = await markOf(piece);
  expect(await markOf({ ...piece, id: 'other', settings: { ...piece.settings, position: 3, speed: 0.5 } })).toBe(mark);
  expect(await markOf({ ...piece, edits: { Expert: { ...piece.edits!.Expert!, past: [] } } })).toBe(mark);
  expect(await markOf({ ...piece, title: 'Southbound' })).not.toBe(mark);
  expect(await markOf({ ...piece, composer: 'Noor Haddad' })).not.toBe(mark);
  expect(await markOf({ ...piece, edits: undefined })).not.toBe(mark);
});

test('leaves a file with one song, or one that is no archive, to be opened as a song', async () => {
  expect(await readMusicFile(savePracticeFile(song('one', 'Northbound')))).toBeUndefined();
  expect(await readMusicFile(new Blob(['not an archive']))).toBeUndefined();
});

const mark = 'a'.repeat(64);
const good = { version: 1, savedAt: 1, pieces: [{ id: 'one', title: 'Northbound', mark }] };

test.each([
  ['no pieces', { ...good, pieces: [] }],
  ['no date', { ...good, savedAt: 'today' }],
  ['a place that isn’t one', { ...good, pieces: [{ id: '../one', title: 'x', mark }] }],
  ['the same place twice', { ...good, pieces: [good.pieces[0], good.pieces[0]] }],
  ['a mark that isn’t one', { ...good, pieces: [{ id: 'one', title: 'x', mark: 'abc' }] }],
  ['a name that isn’t text', { ...good, pieces: [{ id: 'one', title: 4, mark }] }],
  ['an unknown version', { ...good, version: 0 }],
  ['a list that is no list', 'music'],
])('refuses a file with %s', async (_what, list) => {
  await expect(readMusicFile(zipOf(list))).rejects.toMatchObject({ reason: 'not-practice' });
});

test('says when the file is from a newer version of the app', async () => {
  await expect(readMusicFile(zipOf({ ...good, version: 2 }))).rejects.toMatchObject({ reason: 'newer-practice' });
});

test('refuses a piece that is missing, or that isn’t a song', async () => {
  const missing = (await readMusicFile(zipOf(good)))!;
  await expect(missing.open(0)).rejects.toMatchObject({ reason: 'not-practice' });
  const wrong = (await readMusicFile(zipOf(good, { 'pieces/0.fortissimo': strToU8('not a song') })))!;
  await expect(wrong.open(0)).rejects.toMatchObject({ reason: 'not-practice' });
});

test('shortens a very long name from a file', async () => {
  const music = await readMusicFile(zipOf({ ...good, pieces: [{ id: 'one', title: 'x'.repeat(5000), mark }] }));
  expect(music!.pieces[0].title).toHaveLength(300);
});
