import { expect, test } from 'vitest';
import { ACCEPTED_FILES, fromFile, isAcceptedFile } from './sources';

test('names a song after its file', async () => {
  const bytes = new ArrayBuffer(3);
  const file = Object.assign(new File([], 'My Song.M4A'), { arrayBuffer: async () => bytes });
  const source = fromFile(file);
  expect(source).toMatchObject({ title: 'My Song', fileName: 'My Song.M4A' });
  expect(await source.load(new AbortController().signal)).toBe(bytes);
});

test('does not read a file that is far too big', async () => {
  const file = Object.defineProperty(new File([], 'film.wav'), 'size', { value: 2e9 });
  await expect(fromFile(file).load(new AbortController().signal)).rejects.toMatchObject({ reason: 'too-long' });
});

test('takes recordings and sheet music', () => {
  expect(['a.mp3', 'b.FLAC', 'c.musicxml', 'd.mxl', 'e.xml'].map(isAcceptedFile)).toEqual([
    true,
    true,
    true,
    true,
    true,
  ]);
  expect(['notes.txt', 'song.fortissimo', 'score.docx'].map(isAcceptedFile)).toEqual([false, false, false]);
  expect(ACCEPTED_FILES.split(',')).toEqual(expect.arrayContaining(['.mp3', '.musicxml', '.mxl']));
});

test('names a song after its file, without the extension', () => {
  expect(fromFile(new File(['x'], 'Ode to Joy.musicxml')).title).toBe('Ode to Joy');
  expect(fromFile(new File(['x'], 'Northbound.mp3')).title).toBe('Northbound');
});

test('takes PDFs and pictures of sheet music', () => {
  for (const name of ['a.pdf', 'b.PNG', 'c.jpg', 'd.jpeg', 'e.webp']) expect(isAcceptedFile(name), name).toBe(true);
  expect(ACCEPTED_FILES).toContain('.pdf');
});
