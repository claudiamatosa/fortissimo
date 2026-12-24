import { EngineError } from '@/core/engine/types';
import { firstBeatsPerBar, totalLength } from '@/core/score/bars';
import type { SheetMusic } from '@/core/score/readMusicXml';
import { type TempoAt, temposOf } from '@/core/score/tempo';
import { TICKS_PER_QUARTER } from '@/core/score/ticks';
import type { BeatGrid, Score } from '@/core/score/types';
import { RING } from './longest';
import { isPianoShortEnough, pianoBacking } from './piano';
import { readSheet } from './readDetails';
import type { Project } from './types';

/** Beats at a steady tempo, one more than the score needs so its last bar line has a time. */
export function evenGrid(score: Score): BeatGrid {
  const quarters = totalLength(score) / TICKS_PER_QUARTER;
  return {
    beats: Array.from({ length: Math.ceil(quarters) + 1 }, (_, i) => (i * 60) / score.bpm),
    // Saved songs have a whole number of beats to a bar, 1 to 16. The clicks come from the time signatures.
    beatsPerBar: Math.max(1, Math.min(16, Math.round(firstBeatsPerBar(score)))),
    bpm: score.bpm,
  };
}

/**
 * Beats for a score whose speed changes along the way: each beat lasts what the speed at its start says. The songs
 * keep their beats, so the changes stay when the song is saved and opened again.
 */
export function gridWithTempos(score: Score, tempos: TempoAt[]): BeatGrid {
  const even = evenGrid(score);
  const changes = [...tempos].sort((a, b) => a.at - b.at);
  let time = 0;
  const beats = even.beats.map((_, i) => {
    const at = time;
    const bpm = changes.findLast((change) => change.at <= i * TICKS_PER_QUARTER)?.bpm ?? score.bpm;
    time += 60 / bpm;
    return at;
  });
  return { ...even, beats };
}

/** The beats of a score that is written here, where only movements change the speed. */
export const gridOf = (score: Score): BeatGrid => gridWithTempos(score, temposOf(score));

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
  if (!isPianoShortEnough(music.piano, grid)) throw new EngineError('too-long');
  const piano = pianoBacking(music.piano, grid, duration);
  return {
    id: crypto.randomUUID(),
    title: music.title ?? source.title,
    fileName: source.fileName,
    ...(music.composer && { composer: music.composer }),
    duration,
    melody: [],
    grid,
    sheet: music.score,
    ...(piano && { piano: music.piano, backing: piano }),
    // The piano is played from the score, so it follows repeats, endings and holds from the start.
    settings: {
      difficulty: 'Beginner',
      accompaniment: piano ? 'backing-metronome' : 'metronome',
      position: 0,
      followScore: true,
    },
  };
}
