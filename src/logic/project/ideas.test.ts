import type { Score, WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import { expect, test } from 'vitest';
import { applyHistory, marksIn, recordMarks, recordPage, type ScoreHistory, takesIn, undo } from './history';
import { addIdea, deleteIdea, keepMeasures, putIdea, renameIdea, rewriteIdea } from './ideas';
import { type KeptChange, type KeptMusic, nextIdea } from './kept';
import { EMPTY_SCORE } from './newSong';

const BAR = 3840;
const note = (bar: number, midi: number, more: Partial<WrittenNote> = {}): WrittenNote => ({
  start: bar * BAR,
  length: BAR,
  midi,
  ...more,
});
const page = (pitches: number[], over: Partial<Score> = {}): Score => ({
  ...EMPTY_SCORE,
  notes: pitches.map((midi, i) => note(i, midi)),
  rests: [],
  measures: pitches.length,
  ...over,
});
const start = (score = page([60, 62, 64, 65]), more = {}) => recordPage(undefined, score, more);
const score = (history?: ScoreHistory) => applyHistory(EMPTY_SCORE, history);
const apply = (history: ScoreHistory | undefined, ...changes: KeptChange[]) =>
  changes.reduce<ScoreHistory | undefined>((now, change) => change(now, score(now)), history)!;
const pitches = (history: ScoreHistory) => score(history).notes.map((n) => [n.start / BAR, n.midi]);
const ideas = (history: ScoreHistory) => history.present!.ideas!;
const tune: KeptMusic = { score: page([71, 72]) };

test('keeps ideas without changing the page', () => {
  const two = apply(start(), addIdea(tune), addIdea(tune));
  expect(ideas(two).map((idea) => idea.id)).toEqual([1, 2]);
  expect(score(two).notes).toEqual(score(start()).notes);
  expect(nextIdea(ideas(apply(two, deleteIdea(1))))).toBe(3);
  expect(nextIdea()).toBe(1);
});

test('can be the first thing in a song', () => {
  expect(ideas(apply(undefined, addIdea(tune)))).toHaveLength(1);
});

test('keeps some measures, with what was recorded and written there', () => {
  const piece = { take: 'a', at: 0, from: 0, length: 4 * BAR };
  const words = (at: number) => ({
    id: 0,
    kind: 'words' as const,
    colour: 'red' as const,
    text: 'x',
    at,
    by: [0, 0] as [number, number],
  });
  const history = recordMarks(start(undefined, { pieces: [piece] }), [words(BAR), words(3 * BAR)]);
  const { kept } = ideas(apply(history, keepMeasures(1, 3)))[0];
  expect(kept.score).toMatchObject({ measures: 2, notes: [note(0, 62), note(1, 64)] });
  expect(kept.pieces).toEqual([{ take: 'a', at: 0, from: BAR, length: 2 * BAR }]);
  expect(kept.marks).toMatchObject([{ id: 0, at: 0 }]);
});

test('puts an idea in the place of as many measures, and keeps it', () => {
  const put = apply(start(), addIdea(tune), putIdea(1, 1));
  expect(pitches(put)).toEqual([
    [0, 60],
    [1, 71],
    [2, 72],
    [3, 65],
  ]);
  expect(ideas(put)).toHaveLength(1);
  expect(pitches(undo(put))).toEqual(pitches(start()));
  expect(apply(put, putIdea(9, 0))).toBe(put);
});

test('makes the song longer at the end', () => {
  const put = apply(start(), addIdea(tune), putIdea(1, 4));
  expect(score(put).measures).toBe(6);
  expect(pitches(put).slice(4)).toEqual([
    [4, 71],
    [5, 72],
  ]);
  expect(score(apply(start(), addIdea(tune), putIdea(1, 3))).measures).toBe(5);
});

test('fits into another time signature, also with a triplet that a bar line would cut', () => {
  const tuplets = [{ start: 2400, end: 3360, actual: 3, normal: 2 }];
  const three = page([60], { meters: [{ measure: 0, beats: 3, beatType: 4 }], notes: [], measures: 4 });
  const put = apply(start(three), addIdea({ score: { ...page([71, 72]), tuplets } }), putIdea(1, 1));
  const after = score(put);
  expect(after.meters).toEqual(three.meters);
  expect(after.notes[0]).toMatchObject({ start: 2880, midi: 71 });
  expect(after).not.toHaveProperty('tuplets.0');
});

test('gives an empty page the key of the first idea, and no other', () => {
  const key = { tonic: 2, minor: false, fifths: 2, scale: [2, 4, 6, 7, 9, 11, 1] };
  const idea = addIdea({ score: { ...tune.score, key } });
  expect(score(apply(undefined, idea, putIdea(1, 0))).key).toEqual(key);
  expect(score(apply(start(), idea, putIdea(1, 0))).key).toEqual(EMPTY_SCORE.key);
});

test('brings recordings and pencil marks along, and leaves those around it', () => {
  const pieces = [{ take: 'a', at: 0, from: 0, length: 4 * BAR }];
  const kept = {
    ...tune,
    pieces: [{ take: 'b', at: 0, from: 0, length: 2 * BAR }],
    marks: [
      { id: 0, kind: 'words' as const, colour: 'red' as const, text: 'new', at: BAR, by: [0, 0] as [number, number] },
    ],
  };
  const history = recordMarks(start(undefined, { pieces }), [{ ...kept.marks[0], text: 'old', at: 2 * BAR }]);
  const put = apply(history, addIdea(kept), putIdea(1, 1));
  expect(put.present!.pieces!.map((p) => [p.take, p.at / BAR, p.length / BAR])).toEqual([
    ['a', 0, 1],
    ['b', 1, 2],
    ['a', 3, 1],
  ]);
  expect(marksIn(put)).toMatchObject([{ text: 'new', at: 2 * BAR }]);
  expect([...takesIn(apply(start(), addIdea(kept)))]).toEqual(['b']);
});

test('renames, writes again and deletes', () => {
  const one = apply(start(), addIdea(tune), renameIdea(1, 'Bridge'));
  expect(ideas(one)[0].name).toBe('Bridge');
  expect(ideas(apply(one, renameIdea(1, '')))[0]).not.toHaveProperty('name');
  const again = apply(one, rewriteIdea(1, { score: page([50]) }));
  expect(ideas(again)[0]).toMatchObject({ name: 'Bridge', kept: { score: { measures: 1 } } });
  expect(again.past).toHaveLength(one.past.length);
  const none = apply(one, deleteIdea(1));
  expect(ideas(none)).toEqual([]);
  expect(ideas(undo(none))).toHaveLength(1);
});
