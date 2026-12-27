import { addMeasure, setTempo } from '@claudiamatosa/fortissimo-core/score/edit';
import { expect, test } from 'vitest';
import { NO_HISTORY, recordPage } from './history';
import { isShortEnough } from './longest';
import { EMPTY_SCORE, isBlank, newSong, withOwnTime } from './newSong';
import { openPracticeFile, savePracticeFile } from './practiceFile';

const song = newSong('New song');
const changed = (score = EMPTY_SCORE) => withOwnTime({ ...song, edits: { Beginner: recordPage(NO_HISTORY, score) } });

test('starts with four measures, as long as they take', () => {
  expect(song).toMatchObject({ title: 'New song', written: true, melody: [], sheet: { measures: 4, notes: [] } });
  // Sixteen beats at 84 a minute, and two seconds to ring.
  expect(song.duration).toBeCloseTo((16 * 60) / 84 + 2);
  expect(isBlank(song)).toBe(true);
  expect(isBlank(changed())).toBe(false);
  expect(isBlank({})).toBe(false);
});

test('takes longer with more measures, and at a slower tempo', () => {
  expect(changed(addMeasure(EMPTY_SCORE).score).duration).toBeCloseTo((20 * 60) / 84 + 2);
  expect(changed(setTempo(EMPTY_SCORE, 42))).toMatchObject({
    duration: expect.closeTo((16 * 60) / 42 + 2),
    grid: { bpm: 42 },
  });
});

test('leaves the time of other songs alone', () => {
  const other = { ...song, written: undefined };
  expect(withOwnTime(other)).toBe(other);
});

test('knows how long a song can be', () => {
  expect(isShortEnough(EMPTY_SCORE)).toBe(true);
  expect(isShortEnough({ ...EMPTY_SCORE, measures: 400 })).toBe(false);
});

test('comes back from a file with the measures, key and tempo it has now', async () => {
  const key = { tonic: 2, minor: false, fifths: 2, scale: [2, 4, 6, 7, 9, 11, 1] };
  const longer = { ...addMeasure(EMPTY_SCORE).score, key, bpm: 120 };
  longer.notes = [{ start: 16 * 960, length: 960, midi: 74 }];
  const before = changed(longer);
  const after = await openPracticeFile(savePracticeFile(before));
  expect({ ...after, id: before.id }).toEqual(before);
});
