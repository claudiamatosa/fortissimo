import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { expect, test } from 'vitest';
import type { Take } from '@/logic/recording/take';
import { redo, undo } from './history';
import { EMPTY_SCORE, newSong } from './newSong';
import { withOwnTakes, withoutVoice, withPieces, withTake } from './takes';
import type { Project } from './types';

const BAR = 3840;
const sound = (bytes = 8) => new ArrayBuffer(bytes);
/** One note that lasts for some measures, at 60 beats a minute. */
const take = (id: string, measure: number, measures = 1): Take => ({
  id,
  start: measure * BAR,
  bpm: 60,
  lead: 0.5,
  notes: [{ start: 0, end: 4 * measures, midi: 62 }],
});
const score = (midi: number): Score => ({ ...EMPTY_SCORE, notes: [{ start: 0, length: BAR, midi }] });
const song = newSong('New song');
const history = (project: Project) => project.edits!.Beginner!;
const names = (project: Project) => history(project).present!.pieces!.map((p) => p.take);
const change = (project: Project, by: typeof undo) =>
  withOwnTakes({ ...project, edits: { Beginner: by(history(project)) } });

test('keeps a recording with its sound and its notes', () => {
  const recorded = withTake(song, score(62), take('a', 0), sound());
  expect(recorded.takes).toEqual([take('a', 0)]);
  expect(Object.keys(recorded.voices!)).toEqual(['a']);
  expect(history(recorded).present).toMatchObject({
    pieces: [{ take: 'a', at: 0, from: 0, length: BAR }],
    changes: 1,
    notes: score(62).notes,
  });
});

test('writes the same recording again without another step', () => {
  const recorded = withTake(song, score(62), take('a', 0), sound());
  const again = withTake(recorded, score(64), take('a', 0));
  expect(history(again)).toMatchObject({
    past: [null],
    present: { pieces: [{ take: 'a' }], changes: 1, notes: score(64).notes },
  });
  expect(again.voices).toEqual(recorded.voices);
});

test('lets go of a recording once nothing can bring it back', () => {
  const recorded = withTake(song, score(62), take('a', 0), sound());
  const undone = change(recorded, undo);
  expect(undone.takes).toHaveLength(1);
  expect(names(change(undone, redo))).toEqual(['a']);
  const instead = withTake(undone, score(65), take('b', 0), sound());
  expect(instead.takes!.map((t) => t.id)).toEqual(['b']);
  expect(Object.keys(instead.voices!)).toEqual(['b']);
});

test('has only the recordings that are still in the score', () => {
  let recorded = withTake(song, score(62), take('a', 0), sound());
  recorded = withTake(recorded, score(62), take('b', 1, 2), sound());
  expect(names(recorded)).toEqual(['a', 'b']);
  // Over the first, and part of the second.
  recorded = withTake(recorded, score(62), take('c', 0, 2), sound());
  expect(names(recorded)).toEqual(['c', 'b']);
  // Undo can still bring the first one back.
  expect(recorded.takes).toHaveLength(3);
});

test('keeps the notes when a sound is deleted', () => {
  const quiet = withoutVoice(withTake(song, score(62), take('a', 0), sound()), 'a');
  expect([quiet.takes, quiet.voices]).toEqual([[], {}]);
  expect(history(quiet).present!.notes).toHaveLength(1);
});

test('finds the place of recordings from before that was kept', () => {
  const old = withTake(song, score(62), take('a', 1), sound());
  const { pieces: _, ...present } = history(old).present!;
  const edits = { Beginner: { ...history(old), present: { ...present, takes: ['a'] } } };
  expect(history(withPieces({ ...old, edits }))).toEqual(history(old));
  expect(withPieces(old)).toEqual(old);
});
