import { addMeasure, removeMeasure } from '@claudiamatosa/fortissimo-core/score/edit';
import { expect, test } from 'vitest';
import { EMPTY_SCORE } from '@/logic/project/newSong';
import { movePieces, pieceOf, type VoicePiece, withinScore, withPiece } from './pieces';

const BAR = 3840;
/** In measures, to read easily. */
const piece = (take: string, at: number, length = 1, from = 0): VoicePiece => ({
  take,
  at: at * BAR,
  from: from * BAR,
  length: length * BAR,
});

test('lasts to the end of the measure with the last note', () => {
  const take = { id: 'a', start: BAR, bpm: 60, lead: 0.5, notes: [{ start: 0, end: 4.5, midi: 62 }] };
  expect(pieceOf(EMPTY_SCORE, take)).toEqual(piece('a', 1, 2));
});

test('takes the place of what was there, and leaves what is around it', () => {
  expect(withPiece([piece('a', 0, 4)], piece('b', 1))).toEqual([piece('a', 0), piece('b', 1), piece('a', 2, 2, 2)]);
  expect(withPiece([piece('a', 1)], piece('b', 0, 3))).toEqual([piece('b', 0, 3)]);
  // The same recording in another rhythm.
  expect(withPiece([piece('a', 0, 2)], piece('a', 0))).toEqual([piece('a', 0)]);
});

test('goes along with the measures', () => {
  const pieces = [piece('a', 0, 2), piece('b', 2)];
  const moved = (edit: ReturnType<typeof addMeasure>) => movePieces(pieces, EMPTY_SCORE, edit.moved!);
  expect(moved(addMeasure(EMPTY_SCORE, 0))).toEqual([piece('a', 0), piece('a', 2, 1, 1), piece('b', 3)]);
  expect(moved(addMeasure(EMPTY_SCORE, 1))).toEqual([piece('a', 0, 2), piece('b', 3)]);
  expect(moved(removeMeasure(EMPTY_SCORE, 0))).toEqual([piece('a', 0, 1, 1), piece('b', 1)]);
  expect(moved(removeMeasure(EMPTY_SCORE, 2))).toEqual([piece('a', 0, 2)]);
});

test('is cut where the score ends', () => {
  expect(withinScore([piece('a', 0, 3), piece('b', 3)], { ...EMPTY_SCORE, measures: 2 })).toEqual([piece('a', 0, 2)]);
});
