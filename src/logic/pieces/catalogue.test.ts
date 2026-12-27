import { readFileSync } from 'node:fs';
import { barLength, barStart, measureAt, meterAt } from '@claudiamatosa/fortissimo-core/score/bars';
import { playOrder } from '@claudiamatosa/fortissimo-core/score/playOrder';
import { readMusicXml } from '@claudiamatosa/fortissimo-core/score/readMusicXml';
import { strFromU8, unzipSync } from 'fflate';
import { beforeAll, describe, expect, it, test } from 'vitest';
import { isLink } from '@/logic/project/link';
import { sheetSong } from '@/logic/project/sheetSong';
import { summarise } from '@/test/summarise';
import { alternating, offeredPieces, PIECES, type Piece, pieceOf } from './catalogue';
import { summaryOf } from './summaries';

const file = (id: string) => {
  const bytes = readFileSync(`src/logic/pieces/music/${id}.mxl`);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};
const opened = new Map<string, ReturnType<typeof readMusicXml>>();
/** Opened once and shared. No test may change it. */
const music = (id: string) => {
  if (!opened.has(id)) opened.set(id, readMusicXml(file(id), `${id}.mxl`));
  return opened.get(id)!;
};
// The long pieces take a few seconds on a slow computer, which would use up the time of the first test.
beforeAll(() => {
  for (const { id } of PIECES) music(id);
}, 60_000);

test('has a name of its own for every piece', () => {
  for (const { id } of PIECES) expect(id).toMatch(/^[a-z0-9-]+$/);
  expect(new Set(PIECES.map(({ id }) => id)).size).toBe(PIECES.length);
});

describe.each(PIECES.map((piece) => [piece.id, piece] as const))('%s', (id, piece) => {
  it('has a credit with a source and a licence that can be opened', () => {
    const { source, link, licence, made } = piece.credit;
    for (const text of [source, licence.name]) expect(text.trim()).not.toBe('');
    for (const address of [link, licence.link]) expect(address).toMatch(/^https:\/\//);
    // It is kept as the link of the song, which couldn't be opened again with a bad one.
    expect(isLink(link)).toBe(true);
    expect(['converted', 'typeset']).toContain(made);
    expect(piece.credit.by).not.toBe('');
  });

  it('opens as a song with the title and composer of the catalogue', () => {
    const song = sheetSong(music(id), { title: 'no title', fileName: `${id}.mxl` });
    expect(song).toMatchObject({ title: piece.title, composer: piece.composer });
  });

  it('loses no note of the violin, except below the top of the last chord', () => {
    const zip = unzipSync(new Uint8Array(file(id)));
    const path = Object.keys(zip).find((name) => !name.startsWith('META-INF'))!;
    const xml = new DOMParser().parseFromString(strFromU8(zip[path]), 'application/xml');
    const notes = [...xml.querySelector('part')!.querySelectorAll('note')].filter((n) => n.querySelector('pitch'));
    const isChord = (n: Element) => n.querySelector('chord') !== null;
    const last = notes.findLastIndex((n) => !isChord(n));
    // Notes after the last one that starts by itself are the rest of its chord.
    expect(notes.slice(0, last).filter(isChord)).toEqual([]);
    const { score } = music(id);
    const graces = score.notes.flatMap((n) => n.graces ?? []);
    expect(score.notes.length + graces.length).toBe(last + 1);
  });

  it('has a movement only where the print has one', () => {
    const starts = music(id).score.movements?.map(({ measure }) => measure);
    expect(starts).toEqual(id === 'concerto-in-b-minor' ? [0, 84, 134] : undefined);
  });

  it('is shown with the opening bars of its music, from the first one the violin plays', () => {
    const { score } = summaryOf(id);
    expect(score.measures).toBeGreaterThan(1);
    expect(score.notes[0].start).toBeLessThan(barLength(meterAt(score, 0)));
    const full = music(id).score;
    const skipped = barStart(full, measureAt(full, full.notes[0].start));
    const opening = full.notes.slice(0, score.notes.length);
    expect(score.notes).toEqual(
      opening.map(({ start, length, midi, alter }) => ({
        start: start - skipped,
        length,
        midi,
        ...(alter !== undefined && { alter }),
      })),
    );
  });
});

test('plays the long first ending of Moto perpetuo only once', () => {
  const order = playOrder(music('moto-perpetuo').score);
  // All 147 measures, and again the 42 from the second to the one before the ending.
  expect(order).toHaveLength(147 + 42);
  expect(order.slice(46, 48)).toEqual([46, 1]);
  expect(order.slice(88, 91)).toEqual([42, 47, 48]);
});

// After a change to the music, `npx vitest run src/logic/pieces -u` writes the file again.
test('has a summary of every piece that matches its music', async () => {
  const all = Object.fromEntries(PIECES.map(({ id }) => [id, summarise(music(id))]));
  await expect(`${JSON.stringify(all)}\n`).toMatchFileSnapshot('./summaries.json');
});

const piece = (id: string, level: Piece['level']) => ({ ...PIECES[0], id, level });

test('has four pieces of each level', () => {
  const count = (level: Piece['level']) => PIECES.filter((piece) => piece.level === level).length;
  expect([count('beginner'), count('intermediate'), count('advanced')]).toEqual([4, 4, 4]);
});

test('keeps the pieces in order of level', () => {
  const order = ['beginner', 'intermediate', 'advanced'];
  const levels = PIECES.map(({ level }) => order.indexOf(level));
  expect(levels).toEqual([...levels].sort());
});

test('finds a piece by its id, and nothing for one that isn’t here', () => {
  expect(pieceOf('ode-to-joy')?.title).toBe('Ode to Joy');
  expect(pieceOf('gone')).toBeUndefined();
  expect(pieceOf()).toBeUndefined();
});

test('offers only the pieces that aren’t among the songs', () => {
  expect(offeredPieces([])).toEqual(PIECES);
  expect(offeredPieces([{ starter: 'ode-to-joy' }, {}, { starter: 'gone' }])).toEqual(
    PIECES.filter(({ id }) => id !== 'ode-to-joy'),
  );
});

test('takes one piece of each level in turn', () => {
  const levels = ['beginner', 'intermediate', 'advanced'] as const;
  const twelve = levels.flatMap((level) => [1, 2, 3, 4].map((i) => piece(`${level}-${i}`, level)));
  expect(alternating(twelve).map(({ level }) => level)).toEqual([...levels, ...levels, ...levels, ...levels]);
  expect(alternating(twelve)[3].id).toBe('beginner-2');
});

test('loses no piece where the levels have different sizes', () => {
  const some = [piece('a', 'beginner'), piece('b', 'beginner'), piece('c', 'beginner'), piece('d', 'advanced')];
  expect(alternating(some).map(({ id }) => id)).toEqual(['a', 'd', 'b', 'c']);
});

test('puts Ode to Joy in the middle of the row, between the pieces it is drawn with', () => {
  const row = alternating(PIECES).map(({ id }) => id);
  const at = row.indexOf('ode-to-joy');
  expect(row.slice(at - 2, at + 3)).toEqual(['greensleeves', 'gigue', 'ode-to-joy', 'spring', 'concerto-in-a-minor']);
});
