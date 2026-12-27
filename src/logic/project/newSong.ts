import { evenGrid, gridOf } from '@claudiamatosa/fortissimo-core/score/grid';
import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { applyHistory } from './history';
import { RING } from './longest';
import type { Project } from './types';

/** Four empty measures. */
export const EMPTY_SCORE: Score = {
  notes: [],
  key: { tonic: 0, minor: false, fifths: 0, scale: [0, 2, 4, 5, 7, 9, 11] },
  meters: [{ measure: 0, beats: 4, beatType: 4 }],
  bpm: 84,
  measures: 4,
};

/** A song to write here, from an empty page. */
export const newSong = (title: string): Project =>
  withOwnTime({
    id: crypto.randomUUID(),
    title,
    fileName: '',
    duration: 0,
    melody: [],
    grid: evenGrid(EMPTY_SCORE),
    sheet: EMPTY_SCORE,
    written: true,
    settings: { difficulty: 'Beginner', accompaniment: 'metronome', position: 0, followScore: true },
  });

/** Beats and duration follow from what is written, where measures and the tempo can change. */
export function withOwnTime(song: Project): Project {
  if (!song.written || !song.sheet) return song;
  const grid = gridOf(applyHistory(song.sheet, song.edits?.[song.settings.difficulty]));
  return { ...song, grid, duration: grid.beats.at(-1)! + RING };
}

/** Nothing was written yet, so there is nothing to keep. */
export const isBlank = ({ written, edits }: Pick<Project, 'written' | 'edits'>) => Boolean(written && !edits);
