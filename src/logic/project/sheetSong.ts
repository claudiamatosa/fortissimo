import { evenGrid, gridWithTempos } from '@claudiamatosa/fortissimo-core/score/grid';
import type { SheetMusic } from '@claudiamatosa/fortissimo-core/score/readMusicXml';
import { readSheet } from '@claudiamatosa/fortissimo-core/score/readScore';
import { EngineError } from '@/logic/engine/types';
import { RING } from './longest';
import { pianoBacking, playable } from './piano';
import type { Project } from './types';

/** A song from sheet music: the violin part as written, and the piano part as its backing. */
export function sheetSong(music: SheetMusic, source: { title: string; fileName: string }): Project {
  // What the app opens now it must open again once saved, so it passes the same checks as a saved song.
  try {
    readSheet(JSON.parse(JSON.stringify(music.score)));
  } catch (error) {
    throw new EngineError('unreadable', String(error));
  }
  const grid = music.tempos?.length ? gridWithTempos(music.score, music.tempos) : evenGrid(music.score);
  const duration = grid.beats.at(-1)! + RING;
  // The backing takes as long to work out as its notes sound, so a file cannot ask for hours of it.
  const piano = playable(music.piano, grid);
  if (!piano) throw new EngineError('too-long');
  const backing = pianoBacking(piano, grid, duration);
  return {
    id: crypto.randomUUID(),
    title: music.title ?? source.title,
    fileName: source.fileName,
    ...(music.composer && { composer: music.composer }),
    duration,
    melody: [],
    grid,
    sheet: music.score,
    ...(backing && { piano, backing }),
    // The piano is played from the score, so it follows repeats, endings and holds from the start.
    settings: {
      difficulty: 'Beginner',
      accompaniment: backing ? 'backing-metronome' : 'metronome',
      position: 0,
      followScore: true,
    },
  };
}
