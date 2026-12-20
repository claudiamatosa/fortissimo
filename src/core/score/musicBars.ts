import { barSigns } from './barSigns';
import { barFinder } from './bars';
import { itemsOf } from './items';
import { keyAt } from './movements';
import { type NoteFacts, noteFacts } from './noteFacts';
import { fingerings } from './strings';
import type { Key, MeasureSign, Meter, Score, Violin } from './types';
import { withViolin } from './violins';

/** One violin in one bar. */
export interface BarLine {
  violin: Violin;
  items: NoteFacts[];
}

/** What a bar says, in order, for reading it in words. */
export interface MusicBar {
  /** Counted from 0. */
  measure: number;
  /** The title of a movement that starts here. */
  movement?: string;
  /** What changes here, or, in the first bar, how the piece starts. */
  change?: { key?: Key; meter?: Meter; bpm?: number };
  start: MeasureSign[];
  lines: BarLine[];
  end: MeasureSign[];
}

const sameKey = (a: Key, b: Key) => a.fifths === b.fifths && a.minor === b.minor;

/** Every bar of the score, with the items of each violin asked for, in one pass over each line. */
export function musicBars(score: Score, violins: Violin[]): MusicBar[] {
  const bars: MusicBar[] = Array.from({ length: score.measures }, (_, measure) => {
    const key = keyAt(score, measure);
    const meter = score.meters.find((m) => m.measure === measure);
    const isNewKey = measure > 0 && !sameKey(key, keyAt(score, measure - 1));
    const change =
      measure === 0
        ? { key, meter: score.meters[0], bpm: score.bpm }
        : isNewKey || meter
          ? { ...(isNewKey && { key }), ...(meter && { meter }) }
          : undefined;
    const movement = score.movements?.find((m) => m.measure === measure)?.title;
    return {
      measure,
      ...(movement && { movement }),
      ...(change && { change }),
      ...barSigns(score, measure),
      lines: violins.map((violin) => ({ violin, items: [] })),
    };
  });
  violins.forEach((violin, line) => {
    const open = withViolin(score, violin);
    const places = fingerings(open);
    const barAt = barFinder(open);
    for (const item of itemsOf(open)) {
      const bar = bars[barAt(item.start)];
      bar?.lines[line]?.items.push(noteFacts(open, item, places));
    }
  });
  return bars;
}
