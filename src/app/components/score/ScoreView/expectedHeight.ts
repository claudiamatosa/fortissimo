import { measureAt } from '@claudiamatosa/fortissimo-core/score/bars';
import type { Score } from '@claudiamatosa/fortissimo-core/score/types';

/** Scores are drawn a little smaller where there is little room. */
export const sizeFor = (width: number) => (width < 420 ? 0.7 : 0.9);

/** Measured from drawn scores, in pixels at full size. */
const MEASURE = 44;
const NOTE = 21;
const MARGINS_AND_CLEF = 133;
const LINE = 121;
const AROUND = 96;

/** About how tall some bars will be, counted from 1, so that room can be kept before they are drawn. */
export function expectedHeight(score: Score, firstBar: number, lastBar: number, width: number) {
  const size = sizeFor(width);
  const room = width / size - MARGINS_AND_CLEF;
  let lines = 1;
  let used = 0;
  for (let bar = firstBar; bar <= lastBar; bar++) {
    const notes = score.notes.filter((n) => measureAt(score, n.start) === bar - 1).length;
    const needed = MEASURE + NOTE * Math.max(1, notes);
    if (used && used + needed > room) {
      lines++;
      used = 0;
    }
    used += needed;
  }
  return Math.round((AROUND + LINE * lines) * size);
}
