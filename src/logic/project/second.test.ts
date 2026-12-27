import type { PencilMark } from '@claudiamatosa/fortissimo-core/score/marks';
import type { Score, Violin, WrittenNote } from '@claudiamatosa/fortissimo-core/score/types';
import { addSecond, withViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import { describe, expect, test } from 'vitest';
import { chooseEnding, deleteEnding, endingToIdea, keepEnding, tryAnother } from './endings';
import { applyHistory, marksIn, recordMarks, recordPage, redo, type ScoreHistory, undo } from './history';
import { keepMeasures, putIdea } from './ideas';
import type { KeptChange } from './kept';
import { EMPTY_SCORE } from './newSong';
import { changedViolin, removeSecondViolin } from './second';
import { withTake } from './takes';
import type { Project } from './types';

const BAR = 3840;
const note = (bar: number, midi: number): WrittenNote => ({ start: bar * BAR, length: BAR, midi });
const line = (pitches: number[]) => pitches.map((midi, bar) => note(bar, midi));
const duet: Score = {
  ...EMPTY_SCORE,
  notes: line([72, 74, 76, 77]),
  rests: [],
  signs: {},
  other: { violin: 2, notes: line([60, 62, 64, 65]), rests: [] },
};
const piece = (take: string, bar: number, violin?: 2) => ({
  take,
  at: bar * BAR,
  from: 0,
  length: BAR,
  ...(violin && { violin }),
});
const words = (bar: number, violin?: 2): PencilMark => ({
  id: 0,
  kind: 'words',
  colour: 'red',
  text: 'x',
  at: bar * BAR,
  by: [0, 0],
  ...(violin && { violin }),
});
const score = (history?: ScoreHistory, violin: Violin = 1) => withViolin(applyHistory(EMPTY_SCORE, history), violin);
const apply = (history: ScoreHistory, violin: Violin, ...changes: KeptChange[]) =>
  changes.reduce((now, change) => change(now, score(now, violin))!, history);
/** By measure, of the first violin and then the second. */
const pitches = (history: ScoreHistory) => {
  const { notes, other } = score(history);
  return [notes, other?.notes].map((all) => all?.map((n) => n.midi));
};
const start = () =>
  recordMarks(recordPage(undefined, duet, { pieces: [piece('a', 2), piece('b', 2, 2)] }), [words(2), words(2, 2)]);

describe('keeping two violins', () => {
  test('gives the same page whichever was open when it changed', () => {
    const second = recordPage(undefined, withViolin(duet, 2));
    expect(score(second)).toEqual(duet);
    expect(second.present).toMatchObject({ second: { notes: duet.other!.notes } });
    expect(recordPage(undefined, EMPTY_SCORE).present).not.toHaveProperty('second');
  });

  test('a violin that was added goes with undo, and is back with redo', () => {
    const before = recordPage(undefined, { ...EMPTY_SCORE, notes: line([72]) });
    const added = recordPage(before, addSecond(score(before)));
    expect(score(added).other).toEqual({ violin: 2, notes: [] });
    expect(score(undo(added))).not.toHaveProperty('other');
    expect(score(redo(undo(added))).other).toBeDefined();
  });

  test('a slider for the tempo is one step, whichever is open', () => {
    const first = recordPage(undefined, duet);
    const slower = recordPage(first, { ...score(first, 2), bpm: 60 });
    const slowest = recordPage(slower, { ...score(slower, 2), bpm: 50 });
    expect(slowest.past).toHaveLength(2);
    expect(score(slowest).bpm).toBe(50);
  });
});

test('says which violin a step changed, and nothing for what both share', () => {
  const first = recordPage(undefined, duet);
  const low = recordPage(first, { ...score(first, 2), notes: line([59]) });
  expect(changedViolin(first, low)).toBe(2);
  expect(changedViolin(low, undo(low))).toBe(2);
  expect(changedViolin(first, recordPage(first, { ...duet, notes: [] }))).toBe(1);
  expect(
    changedViolin(first, recordPage(first, { ...duet, notes: [], other: { violin: 2, notes: [] } })),
  ).toBeUndefined();
  expect(changedViolin(first, recordPage(first, { ...duet, bpm: 70 }))).toBeUndefined();
  expect(changedViolin(undefined, first)).toBeUndefined();
  // From a file, the same notes are other objects.
  expect(changedViolin(first, JSON.parse(JSON.stringify(low)))).toBe(2);
});

test('says which violin was recorded or written on, where the notes are the same', () => {
  const first = start();
  const moved = recordPage(first, score(first), { pieces: [piece('a', 2)] });
  expect(changedViolin(first, moved)).toBe(2);
  expect(changedViolin(first, recordMarks(first, [words(1, 2), ...marksIn(first)]))).toBe(2);
  expect(changedViolin(first, recordMarks(first, [words(1), ...marksIn(first)]))).toBe(1);
});

describe('endings', () => {
  test('have both violins, with what was recorded and written on each', () => {
    const tried = apply(start(), 2, tryAnother(2));
    expect(pitches(tried)).toEqual([
      [72, 74],
      [60, 62],
    ]);
    expect([tried.present!.pieces, marksIn(tried)]).toEqual([[], []]);
    const back = apply(tried, 2, chooseEnding(1));
    expect(score(back)).toEqual(duet);
    expect(back.present!.pieces).toEqual([piece('a', 2), piece('b', 2, 2)]);
    expect(marksIn(back).map((mark) => mark.violin)).toEqual([undefined, 2]);
  });

  test('become one idea for each violin that has notes', () => {
    const name = (violin?: Violin) => (violin ? `End, violin ${violin}` : 'End');
    const tried = apply(start(), 1, tryAnother(2), chooseEnding(1), endingToIdea(name));
    const { ideas } = tried.present!;
    expect(ideas!.map((idea) => [idea.name, idea.kept.score.notes.map((n) => n.midi)])).toEqual([
      ['End, violin 1', [76, 77]],
      ['End, violin 2', [64, 65]],
    ]);
    expect(ideas!.map((idea) => idea.kept.pieces)).toEqual([[piece('a', 0)], [piece('b', 0)]]);
    for (const { kept } of ideas!) expect(kept.score).not.toHaveProperty('other');
  });

  test('the others become ideas too when one is kept, without empty ones', () => {
    const first = recordPage(undefined, { ...duet, other: { violin: 2, notes: line([60, 62]) } });
    const kept = apply(
      first,
      1,
      tryAnother(2),
      keepEnding((_, violin) => `E${violin ?? ''}`),
    );
    expect(kept.present!.ideas!.map((idea) => idea.name)).toEqual(['E']);
  });

  test('only of the first violin stay when the second is removed', () => {
    const tried = apply(start(), 2, tryAnother(2), removeSecondViolin);
    expect(pitches(tried)).toEqual([[72, 74], undefined]);
    const back = apply(tried, 1, deleteEnding);
    expect(pitches(back)).toEqual([[72, 74, 76, 77], undefined]);
    expect(back.present!.pieces).toEqual([piece('a', 2)]);
  });
});

describe('removing the second violin', () => {
  test('takes its recordings and pencil marks, and undo brings everything back', () => {
    const removed = apply(start(), 2, removeSecondViolin);
    expect(pitches(removed)).toEqual([[72, 74, 76, 77], undefined]);
    expect(removed.present!.pieces).toEqual([piece('a', 2)]);
    expect(marksIn(removed)).toHaveLength(1);
    expect(score(undo(removed))).toEqual(duet);
    expect(marksIn(undo(removed))).toHaveLength(2);
  });

  test('does nothing where there is only one', () => {
    const one = recordPage(undefined, EMPTY_SCORE);
    expect(apply(one, 1, removeSecondViolin)).toBe(one);
  });
});

describe('ideas', () => {
  test('are one tune: kept from the open violin and put into the open one', () => {
    const kept = apply(start(), 2, keepMeasures(2, 4));
    const { kept: music } = kept.present!.ideas![0];
    expect(music.score.notes.map((n) => n.midi)).toEqual([64, 65]);
    expect(music.score).not.toHaveProperty('other');
    expect(music.pieces).toEqual([piece('b', 0)]);
    expect(music.marks).toMatchObject([{ at: 0 }]);
    expect(music.marks![0]).not.toHaveProperty('violin');

    const put = apply(kept, 1, putIdea(1, 0));
    expect(pitches(put)).toEqual([
      [64, 65, 76, 77],
      [60, 62, 64, 65],
    ]);
    expect(put.present!.pieces).toEqual([piece('b', 0), piece('a', 2), piece('b', 2, 2)]);
    expect(marksIn(put).map((mark) => mark.violin)).toEqual([undefined, 2, undefined]);
    expect(apply(kept, 2, putIdea(1, 0)).present!.pieces).toContainEqual(piece('b', 0, 2));
  });

  test('leave the repeats of the other violin, and make the page longer for both', () => {
    const signs = { 3: ['repeat-end' as const] };
    const kept = apply(recordPage(undefined, { ...duet, signs }), 1, keepMeasures(0, 3));
    const put = apply(kept, 2, putIdea(1, 3));
    expect(score(put)).toMatchObject({ measures: 6, signs });
    expect(pitches(put)).toEqual([
      [72, 74, 76, 77],
      [60, 62, 64, 72, 74, 76],
    ]);
  });
});

test('a recording goes to the open violin, and leaves what was recorded for the other', () => {
  const history = recordPage(undefined, duet, { pieces: [piece('a', 0)] });
  const song = {
    written: true,
    sheet: EMPTY_SCORE,
    settings: { difficulty: 'Beginner' },
    edits: { Beginner: history },
    takes: [],
  } as unknown as Project;
  const take = { id: 'b', start: 0, bpm: 84, lead: 0, notes: [{ start: 0, end: 1, midi: 60 }] };
  const { edits } = withTake(song, score(history, 2), take, new ArrayBuffer(1));
  expect(edits!.Beginner!.present!.pieces).toEqual([piece('a', 0), piece('b', 0, 2)]);
});
