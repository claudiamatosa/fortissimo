import type { Score, WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import { expect, test } from 'vitest';
import {
  chooseEnding,
  deleteEnding,
  type Ending,
  endingToIdea,
  keepEnding,
  moveEndings,
  renameEnding,
  tryAnother,
} from './endings';
import { applyHistory, marksIn, recordMarks, recordPage, type ScoreHistory, takesIn, undo } from './history';
import type { KeptChange } from './kept';
import { EMPTY_SCORE } from './newSong';

const BAR = 3840;
const note = (bar: number, midi: number, more: Partial<WrittenNote> = {}): WrittenNote => ({
  start: bar * BAR,
  length: BAR,
  midi,
  ...more,
});
const four: Score = {
  ...EMPTY_SCORE,
  notes: [note(0, 60), note(1, 62), note(2, 64), note(3, 65)],
  rests: [],
  signs: {},
};
const start = (score = four, more = {}) => recordPage(undefined, score, more);
const score = (history?: ScoreHistory) => applyHistory(EMPTY_SCORE, history);
const apply = (history: ScoreHistory, ...changes: KeptChange[]) =>
  changes.reduce((now, change) => change(now, score(now))!, history);
const pitches = (history?: ScoreHistory) => score(history).notes.map((n) => n.midi);
const endings = (history: ScoreHistory) => history.present!.endings!;
/** Writes one note in a measure, as the editor would. */
const add = (history: ScoreHistory, bar: number, midi: number) => {
  const now = score(history);
  return recordPage(history, { ...now, notes: [...now.notes, note(bar, midi)] });
};

test('keeps what is there and starts on an empty page from that bar', () => {
  const tried = apply(start(), tryAnother(2));
  expect(pitches(tried)).toEqual([60, 62]);
  expect(score(tried).measures).toBe(4);
  expect(endings(tried)).toMatchObject({ measure: 2, chosen: 2, list: [{ id: 1 }, { id: 2 }] });
  expect(pitches(undo(tried))).toEqual([60, 62, 64, 65]);
  expect(undo(tried).present!.endings).toBeUndefined();
});

test('switches back and forth without losing anything', () => {
  const second = add(apply(start(), tryAnother(2)), 2, 70);
  const first = apply(second, chooseEnding(1));
  expect(score(first)).toEqual(four);
  expect(pitches(apply(first, chooseEnding(2)))).toEqual([60, 62, 70]);
  expect(apply(first, chooseEnding(1))).toBe(first);
  expect(apply(first, chooseEnding(9))).toBe(first);
  expect(pitches(undo(first))).toEqual([60, 62, 70]);
});

test('shares a correction at the beginning, and begins every ending at the same measure', () => {
  const second = add(apply(start(), tryAnother(2)), 2, 70);
  const now = score(second);
  const corrected = recordPage(second, {
    ...now,
    notes: now.notes.map((n) => (n.midi === 60 ? { ...n, midi: 59 } : n)),
  });
  expect(pitches(apply(corrected, chooseEnding(1)))).toEqual([59, 62, 64, 65]);
  const third = apply(corrected, tryAnother(0));
  expect(pitches(third)).toEqual([59, 62]);
  expect(endings(third)).toMatchObject({ measure: 2, chosen: 3 });
});

test('can begin at the first measure', () => {
  const tried = apply(start(), tryAnother(0));
  expect(pitches(tried)).toEqual([]);
  expect(pitches(apply(tried, chooseEnding(1)))).toEqual([60, 62, 64, 65]);
});

test('has endings of different lengths', () => {
  const tried = apply(start(), tryAnother(2));
  const long = recordPage(tried, { ...score(tried), measures: 8, notes: [...score(tried).notes, note(7, 72)] });
  expect(score(apply(long, chooseEnding(1))).measures).toBe(4);
  expect(score(apply(long, chooseEnding(1), chooseEnding(2)))).toMatchObject({ measures: 8 });
});

test('ends slurs at the place, and begins a held note again', () => {
  const held: Score = {
    ...four,
    notes: [
      note(0, 60, { spans: { slur: 2 * BAR } }),
      { ...note(1, 62), length: 1.5 * BAR },
      { ...note(2, 64), start: 2.5 * BAR },
    ],
  };
  const tried = apply(start(held), tryAnother(2));
  expect(score(tried).notes).toEqual([note(0, 60, { spans: { slur: BAR } }), note(1, 62)]);
  const back = score(apply(tried, chooseEnding(1))).notes;
  expect(back.map((n) => [n.start / BAR, n.length / BAR, n.midi])).toEqual([
    [0, 1, 60],
    [1, 1, 62],
    [2, 0.5, 62],
    [2.5, 1, 64],
  ]);
});

test('keeps rests, triplets, signs and slurs of each ending', () => {
  const rich: Score = {
    ...four,
    notes: [note(0, 60), note(2, 64, { spans: { slur: 3 * BAR } }), note(3, 65)],
    rests: [{ start: BAR, length: BAR }],
    tuplets: [{ start: 2 * BAR, end: 2 * BAR + 960, actual: 3, normal: 2 }],
    signs: { 0: ['segno'], 3: ['final-bar'] },
  };
  const tried = apply(start(rich), tryAnother(2));
  expect(score(tried)).toMatchObject({ signs: { 0: ['segno'] }, rests: [{ start: BAR, length: BAR }] });
  expect(score(tried)).not.toHaveProperty('tuplets.0');
  expect(score(apply(tried, chooseEnding(1)))).toEqual(rich);
});

test('follows the key and tempo of the song', () => {
  const tried = apply(start({ ...four, notes: [note(3, 66, { alter: 1 })] }), tryAnother(2));
  const key = { tonic: 7, minor: false, fifths: 1, scale: [7, 9, 11, 0, 2, 4, 6] };
  const changed = apply(recordPage(tried, { ...score(tried), key, bpm: 100 }), chooseEnding(1));
  expect(score(changed)).toMatchObject({ key, bpm: 100, notes: [note(3, 66)] });
  expect(score(changed).notes[0]).not.toHaveProperty('alter');
});

test('takes recordings and pencil marks along', () => {
  const piece = { take: 'a', at: BAR, from: 0, length: 2 * BAR };
  const mark = {
    id: 0,
    kind: 'words' as const,
    colour: 'red' as const,
    text: 'soft',
    at: 3 * BAR,
    by: [0, 0] as [number, number],
  };
  const history = recordMarks(start(four, { pieces: [piece] }), [mark]);
  const tried = apply(history, tryAnother(2));
  expect(tried.present!.pieces).toEqual([{ ...piece, length: BAR }]);
  expect(marksIn(tried)).toEqual([]);
  expect([...takesIn({ ...tried, past: [] })]).toEqual(['a']);
  const back = apply(tried, chooseEnding(1));
  expect(back.present!.pieces!.reduce((sum, p) => sum + p.length, 0)).toBe(2 * BAR);
  expect(marksIn(back)).toMatchObject([{ text: 'soft', at: 3 * BAR }]);
  expect(marksIn(undo(back))).toEqual([]);
});

const nameOf = ({ id, name }: Ending) => name ?? `Ending ${id}`;

test('renames, deletes and keeps', () => {
  const three = apply(start(), tryAnother(2), tryAnother(2));
  const named = apply(three, renameEnding(1, 'Slow'));
  expect(endings(named).list[0]).toMatchObject({ id: 1, name: 'Slow' });
  expect(endings(apply(named, renameEnding(1, ''))).list[0]).not.toHaveProperty('name');
  const two = apply(named, deleteEnding);
  expect(endings(two)).toMatchObject({ chosen: 2, list: [{ id: 1 }, { id: 2 }] });
  const one = apply(two, deleteEnding);
  expect(one.present!.endings).toBeUndefined();
  expect(pitches(one)).toEqual([60, 62, 64, 65]);
  const kept = apply(named, chooseEnding(1), keepEnding(nameOf));
  expect(kept.present!.endings).toBeUndefined();
  expect(pitches(kept)).toEqual([60, 62, 64, 65]);
  expect(endings(undo(kept)).list).toHaveLength(3);
  // Without endings there is nothing to do.
  for (const change of [
    deleteEnding,
    keepEnding(nameOf),
    endingToIdea(() => 'x'),
    chooseEnding(1),
    renameEnding(1, 'x'),
  ])
    expect(apply(kept, change)).toBe(kept);
});

test('moves with measures before it', () => {
  const now = endings(apply(start(), tryAnother(2)));
  const longer = { ...four, measures: 5 };
  const shorter = { ...four, measures: 3 };
  expect(moveEndings(now, four, longer, (at) => (at >= BAR ? at + BAR : at)).measure).toBe(3);
  expect(moveEndings(now, four, longer, (at) => (at >= 3 * BAR ? at + BAR : at)).measure).toBe(2);
  expect(moveEndings(now, four, shorter, (at) => (at < BAR ? undefined : at - BAR)).measure).toBe(1);
});

test('makes ideas of the endings that are not kept', () => {
  const second = add(apply(start(), tryAnother(2)), 2, 70);
  const third = apply(second, renameEnding(1, 'Slow'), tryAnother(2), chooseEnding(2));
  const kept = apply(third, keepEnding(nameOf));
  // The third one was empty.
  expect(kept.present!.ideas).toMatchObject([{ id: 1, name: 'Slow' }]);
  expect(kept.present!.ideas![0].kept.score.notes.map((n) => [n.start, n.midi])).toEqual([
    [0, 64],
    [BAR, 65],
  ]);
  expect(undo(kept).present!.ideas).toBeUndefined();

  const moved = apply(
    second,
    endingToIdea(() => 'Ending 2'),
  );
  expect(pitches(moved)).toEqual([60, 62, 64, 65]);
  expect(moved.present!.ideas).toMatchObject([{ name: 'Ending 2' }]);
  expect(moved.present!.ideas![0].kept.score.notes.map((n) => n.midi)).toEqual([70]);
  // One step.
  expect(pitches(undo(moved))).toEqual([60, 62, 70]);
});
