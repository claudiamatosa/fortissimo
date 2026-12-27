import { remove, setLength, setPitch, setTempoFrom } from '@claudiamatosa/fortissimo-core/score/edit';
import type { PencilMark } from '@claudiamatosa/fortissimo-core/score/marks';
import { bpmAt } from '@claudiamatosa/fortissimo-core/score/tempo';
import { expect, test } from 'vitest';
import { sampleOpen } from '@/test/projects';
import {
  applyHistory,
  canRedo,
  canUndo,
  changeCount,
  inOwnTime,
  listChanges,
  marksIn,
  record,
  recordMarks,
  recordPage,
  redo,
  reset,
  type ScoreHistory,
  takesIn,
  undo,
} from './history';

const generated = sampleOpen().score;
const one = remove(generated, generated.notes[0]).score;
const two = setLength(one, one.notes[0], 2).score;
const notes = (history?: ScoreHistory) => applyHistory(generated, history).notes;

test('starts from the generated score', () => {
  expect(applyHistory(generated, undefined)).toBe(generated);
  expect(changeCount(undefined)).toBe(0);
});

test('steps back and forward through changes', () => {
  const edited = record(record(undefined, one), two);
  expect(changeCount(edited)).toBe(2);
  expect(notes(edited)).toEqual(two.notes);
  const back = undo(edited);
  expect(changeCount(back)).toBe(1);
  expect(notes(back)).toEqual(one.notes);
  expect(notes(undo(back))).toBe(generated.notes);
  expect(undo(undo(back))).toEqual(undo(back));
  expect(redo(back)).toEqual(edited);
  expect(redo(edited)).toBe(edited);
});

test('forgets what was undone once something else changes', () => {
  const branched = record(undo(record(record(undefined, one), two)), two);
  expect(branched.future).toEqual([]);
  expect(changeCount(branched)).toBe(2);
});

test('goes back to the generated score, and can undo that', () => {
  const edited = record(undefined, one);
  const clean = reset(edited);
  expect(changeCount(clean)).toBe(0);
  expect(applyHistory(generated, clean)).toBe(generated);
  expect(notes(undo(clean))).toEqual(one.notes);
});

test('keeps a limited number of steps', () => {
  let history: ScoreHistory | undefined;
  for (let i = 0; i < 150; i++) history = record(history, one);
  expect(history!.past).toHaveLength(100);
  expect(changeCount(history)).toBe(150);
});

test('remembers repeats as well as notes', () => {
  const repeated = { ...generated, signs: { 0: ['repeat-start' as const] } };
  const history = record(undefined, repeated);
  expect(applyHistory(generated, history).signs).toEqual(repeated.signs);
  expect(applyHistory(generated, undo(history)).signs).toBeUndefined();
});

test('remembers tuplets', () => {
  const { score } = sampleOpen();
  const triplet = { ...score, tuplets: [{ start: 0, end: 960, actual: 3, normal: 2 }] };
  expect(applyHistory(score, record(undefined, triplet)).tuplets).toEqual(triplet.tuplets);
  expect(applyHistory(triplet, record(undefined, score)).tuplets).toBeUndefined();
});

test('lists what each change did, since the score was generated', () => {
  expect(listChanges(generated, undefined)).toEqual({ changes: [], earlier: 0 });
  const edited = record(record(undefined, one), setPitch(one, one.notes[0], { midi: 76, alter: 0 }).score);
  expect(listChanges(generated, edited)).toMatchObject({
    changes: [{ kind: 'deleted' }, { kind: 'pitch' }],
    earlier: 0,
  });
  expect(listChanges(generated, undo(edited)).changes).toHaveLength(1);
  expect(listChanges(generated, reset(edited)).changes).toEqual([]);
  expect(listChanges(generated, record(reset(edited), one)).changes).toHaveLength(1);
});

test('counts changes that are too long ago to list', () => {
  let history: ScoreHistory | undefined;
  let score = generated;
  for (let i = 0; i < 130; i++) {
    score = setPitch(score, score.notes[0], { midi: i % 2 ? 67 : 69, alter: 0 }).score;
    history = record(history, score);
  }
  const { changes, earlier } = listChanges(generated, history);
  expect(changes.length + earlier).toBe(130);
  expect(changes.every(({ kind }) => kind === 'pitch')).toBe(true);
});

const mark = (text: string): PencilMark => ({ id: 0, colour: 'red', kind: 'words', at: 0, by: [0, 7], text });
const written = (history?: ScoreHistory) => marksIn(history).map((m) => m.kind === 'words' && m.text);
/** Writes another mark after those there are. */
const write = (history: ScoreHistory | undefined, text: string) =>
  recordMarks(history, [...marksIn(history), mark(text)]);

test('undoes notes and marks in the order they were made', () => {
  const all = record(write(record(undefined, one), 'a'), two);
  expect(changeCount(all)).toBe(2);
  const first = undo(all);
  expect([notes(first), written(first)]).toEqual([one.notes, ['a']]);
  const second = undo(first);
  expect([notes(second), written(second)]).toEqual([one.notes, []]);
  const third = undo(second);
  expect([notes(third), written(third), canUndo(third)]).toEqual([generated.notes, [], false]);
  expect(undo(third)).toBe(third);
  expect(redo(redo(redo(third)))).toEqual(all);
  expect(canRedo(all)).toBe(false);
});

test('forgets every undone step once something is written or changed', () => {
  const back = undo(undo(record(write(undefined, 'a'), one)));
  expect(canRedo(back)).toBe(true);
  expect(canRedo(write(back, 'b'))).toBe(false);
  expect(canRedo(record(back, two))).toBe(false);
});

test('adds lines to the last mark without another step', () => {
  const letter = write(undefined, 'a');
  const word = recordMarks(letter, [mark('ab')], true);
  expect(written(word)).toEqual(['ab']);
  expect(written(undo(word))).toEqual([]);
  // The first letter alone can't come back, so it is not kept.
  expect(word.pencil!.marks).toHaveLength(1);
});

test('gives a mark a number that no other has, also after rubbing out', () => {
  const two = write(write(undefined, 'a'), 'b');
  const rubbed = recordMarks(two, marksIn(two).slice(0, 1));
  const again = write(rubbed, 'c');
  expect(written(again)).toEqual(['a', 'c']);
  expect(written(undo(undo(again)))).toEqual(['a', 'b']);
});

test('keeps marks when the score is reset', () => {
  const history = reset(write(record(undefined, one), 'a'));
  expect([notes(history), written(history)]).toEqual([generated.notes, ['a']]);
});

test('passes over steps that are too long ago', () => {
  let history = write(undefined, 'first');
  for (let i = 0; i < 101; i++) history = record(history, i % 2 ? one : two);
  for (let i = 0; i < 100; i++) history = undo(history);
  // The first change to the notes is forgotten, and the mark before it can still go.
  expect(written(undo(history))).toEqual([]);
});

test('keeps measures, key, time signature and tempo with each version', () => {
  const longer = { ...one, measures: 9, bpm: 90 };
  const history = recordPage(undefined, longer);
  expect(applyHistory(generated, history)).toMatchObject({ measures: 9, bpm: 90 });
  expect(applyHistory(generated, undo(history))).toBe(generated);
});

test('keeps the key and the second violin of an imported song, and its timing from where it came from', () => {
  const key = { ...generated.key, tonic: 2, fifths: 2 };
  const second = { violin: 2 as const, notes: [{ start: 0, length: 960, midi: 69 }] };
  const history = inOwnTime(recordPage(undefined, { ...one, key, other: second }), generated)!;
  expect(history.present).not.toHaveProperty('measures');
  expect(history.present).not.toHaveProperty('meters');
  expect(history.present).not.toHaveProperty('bpm');
  expect(applyHistory(generated, history)).toMatchObject({ key, other: second, measures: generated.measures });
  expect(inOwnTime(recordPage(undefined, { ...one, measures: generated.measures + 1 }), generated)).toBeUndefined();
  expect(inOwnTime(recordPage(undefined, { ...one, bpm: generated.bpm + 1 }), generated)).toBeUndefined();
  expect(inOwnTime(record(undefined, one), generated)).toEqual(record(undefined, one));
});

test('undoes measures together with the pencil marks that moved', () => {
  const noted = write(recordPage(undefined, one), 'a');
  const moved = recordPage(noted, { ...one, measures: 9 }, { marks: [mark('a later')] });
  expect(written(moved)).toEqual(['a later']);
  const back = undo(moved);
  expect([written(back), applyHistory(generated, back).measures]).toEqual([['a'], generated.measures]);
  expect(redo(back)).toEqual(moved);
  expect(written(undo(back))).toEqual([]);
});

test('counts a slide from one tempo to another as one change', () => {
  let history = recordPage(undefined, one);
  for (const bpm of [81, 82, 83]) history = recordPage(history, { ...applyHistory(generated, history), bpm });
  expect(changeCount(history)).toBe(2);
  expect(applyHistory(generated, undo(history)).bpm).toBe(one.bpm);
  // Something else, then another tempo.
  history = recordPage(history, { ...applyHistory(generated, history), notes: two.notes });
  history = recordPage(history, { ...applyHistory(generated, history), bpm: 90 });
  expect(changeCount(history)).toBe(4);
});

const piece = { take: 'a', at: 0, from: 0, length: 960 };
test('keeps recordings for as long as a version has them', () => {
  const first = recordPage(undefined, one, { pieces: [piece] });
  const edited = recordPage(first, two);
  expect(edited.present!.pieces).toEqual([piece]);
  const back = undo(undo(edited));
  expect([...takesIn(back)]).toEqual(['a']);
  expect(applyHistory(generated, first)).not.toHaveProperty('pieces');
  // Something else instead, so that it can't come back.
  expect(takesIn(recordPage(back, two)).size).toBe(0);
  expect(takesIn(undefined).size).toBe(0);
});

test('writes over the last change when it is the same step', () => {
  const first = recordPage(undefined, one, { pieces: [piece] });
  const again = recordPage(first, two, { sameStep: true });
  expect([changeCount(again), again.past.length, again.present!.pieces]).toEqual([1, 1, [piece]]);
  expect(applyHistory(generated, undo(again))).toBe(generated);
});

test('keeps changes to the movements, and taking the last one away', () => {
  const withMovements = {
    ...generated,
    movements: [
      { measure: 0, title: 'I' },
      { measure: 1, title: 'II' },
    ],
  };
  const renamed = {
    ...withMovements,
    movements: [
      { measure: 0, title: 'I' },
      { measure: 1, title: 'Trio' },
    ],
  };
  expect(applyHistory(withMovements, recordPage(undefined, renamed)).movements).toEqual(renamed.movements);
  const none = { ...withMovements, movements: [] };
  expect(applyHistory(withMovements, recordPage(undefined, none)).movements).toEqual([]);
  // Versions from before movements could change keep those of the piece.
  const older = { past: [null], present: { notes: generated.notes, changes: 1 }, future: [] };
  expect(applyHistory(withMovements, older).movements).toEqual(withMovements.movements);
});

test('names a change from a version saved before movements were kept by what changed, not as a movement', () => {
  const withMovements = {
    ...generated,
    movements: [
      { measure: 0, title: 'I' },
      { measure: 1, title: 'II' },
    ],
  };
  const older: ScoreHistory = { past: [null], present: { notes: one.notes, changes: 1 }, future: [] };
  const next = recordPage(older, { ...withMovements, notes: two.notes });
  expect(listChanges(withMovements, next).changes.at(-1)?.kind).not.toBe('movement');
});

test('keeps the speeds of two movements as two steps, and one for each slider', () => {
  const start = { ...generated, movements: [{ measure: 0 }, { measure: 1 }] };
  let history = recordPage(undefined, start);
  for (const [measure, bpm] of [
    [0, 100],
    [0, 90],
    [1, 60],
    [1, 50],
  ])
    history = recordPage(history, setTempoFrom(applyHistory(start, history), measure, bpm));
  const speeds = (h: ScoreHistory) => [0, 1].map((measure) => bpmAt(applyHistory(start, h), measure));
  expect(speeds(history)).toEqual([90, 50]);
  expect(speeds(undo(history))).toEqual([90, start.bpm]);
  expect(speeds(undo(undo(history)))).toEqual([start.bpm, start.bpm]);
});
