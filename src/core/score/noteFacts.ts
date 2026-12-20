import { tupletAt } from './edit';
import { isNote } from './items';
import type { Place } from './strings';
import type { Grace, Loudness, Mark, Score, ScoreItem, Span } from './types';

/** Everything the score says about one note or rest, for naming it in words. */
export interface NoteFacts {
  item: ScoreItem;
  /** `actual` of the tuplet the item is in, such as 3 for a triplet. */
  tuplet?: number;
  /** Missing for rests, and for notes with no fingering, such as those too low for a violin. */
  place?: Place;
  graces: Grace[];
  marks: Mark[];
  loudness?: Loudness;
  /** Spans beginning on this note. */
  begins: Span[];
  /** Spans whose last note this is. */
  ends: Span[];
  tied: boolean;
}

/** What one item of the open violin says. `places` comes from `fingerings`, worked out once for the whole line. */
export function noteFacts(score: Score, item: ScoreItem, places: Map<number, Place>): NoteFacts {
  const tuplet = tupletAt(score, item.start)?.actual;
  const marks = item.marks ?? [];
  if (!isNote(item)) return { item, ...(tuplet && { tuplet }), graces: [], marks, begins: [], ends: [], tied: false };
  const place = places.get(item.start);
  const ends = score.notes.flatMap(({ spans = {} }) =>
    (Object.entries(spans) as [Span, number][]).filter(([, end]) => end === item.start).map(([span]) => span),
  );
  return {
    item,
    ...(tuplet && { tuplet }),
    ...(place && { place }),
    graces: item.graces ?? [],
    marks,
    ...(item.loudness && { loudness: item.loudness }),
    begins: Object.keys(item.spans ?? {}) as Span[],
    ends,
    tied: Boolean(item.tied),
  };
}
