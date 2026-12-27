import type { Alter, Key, Meter, Score } from '@claudiamatosa/fortissimo-core/score/types';
import stored from './summaries.json';

/** The start of a piece as it is kept in summaries.json: each note is its start, length, pitch and spelling. */
export interface StoredSummary {
  duration: number;
  bpm: number;
  key: Key;
  meters: Meter[];
  measures: number;
  notes: ([number, number, number] | [number, number, number, Alter])[];
}

/** What is shown of a piece before its music is loaded. */
export interface PieceSummary {
  /** The first bars, for a small picture. */
  score: Score;
  /** In seconds. */
  duration: number;
  bpm: number;
  key: Key;
}

/** The names of the pieces are checked by a test, so a missing summary can't reach the app. */
const summaries = stored as unknown as Record<string, StoredSummary>;

export function summaryOf(id: string): PieceSummary {
  const { duration, bpm, key, meters, measures, notes } = summaries[id];
  return {
    duration,
    bpm,
    key,
    score: {
      key,
      meters,
      bpm,
      measures,
      notes: notes.map(([start, length, midi, alter]) => ({
        start,
        length,
        midi,
        ...(alter !== undefined && { alter }),
      })),
    },
  };
}
