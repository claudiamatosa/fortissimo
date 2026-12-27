import { barStart, measureAt, meterAt } from '@claudiamatosa/fortissimo-core/score/bars';
import { evenGrid, gridWithTempos } from '@claudiamatosa/fortissimo-core/score/grid';
import type { SheetMusic } from '@claudiamatosa/fortissimo-core/score/readMusicXml';
import type { StoredSummary } from '@/logic/pieces/summaries';

/** Two lines of a small picture hold at most eight bars, or about this many notes. */
const MOST_BARS = 8;
const ENOUGH_NOTES = 64;

/**
 * What the lists show of a piece before its music is loaded, from the first bar that the violin plays.
 * It is kept in summaries.json, which a test compares.
 */
export function summarise({ score, tempos }: SheetMusic): StoredSummary {
  const first = measureAt(score, score.notes[0].start);
  const from = barStart(score, first);
  const within = (bars: number) => score.notes.filter(({ start }) => start < barStart(score, first + bars));
  let measures = 1;
  while (measures < Math.min(MOST_BARS, score.measures - first) && within(measures).length < ENOUGH_NOTES) measures++;
  const grid = tempos?.length ? gridWithTempos(score, tempos) : evenGrid(score);
  return {
    duration: Math.round(grid.beats.at(-1)!),
    bpm: score.bpm,
    key: score.key,
    meters: [
      { ...meterAt(score, first), measure: 0 },
      ...score.meters
        .filter(({ measure }) => measure > first && measure < first + measures)
        .map((meter) => ({ ...meter, measure: meter.measure - first })),
    ],
    measures,
    notes: within(measures).map(({ start, length, midi, alter }) =>
      alter === undefined ? [start - from, length, midi] : [start - from, length, midi, alter],
    ),
  };
}
