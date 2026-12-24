import { pianoSounds, renderPiano } from '@/core/audio/render';
import { SAMPLE_RATE, type Stereo } from '@/core/audio/types';
import type { PlacedNote } from '@/core/score/readMusicXml';
import { secondsAt } from '@/core/score/rhythm';
import type { BeatGrid } from '@/core/score/types';

/** The most piano sound a song may have, adding up every note, in seconds: ten notes at once for fifteen minutes. */
const MOST_PIANO = 9000;

const timed = (piano: PlacedNote[], grid: BeatGrid) =>
  piano.map((n) => ({ start: secondsAt(grid, n.start), end: secondsAt(grid, n.start + n.length), midi: n.midi }));

/** Whether the sound of a piano part takes a reasonable time to work out, as it does as long as its notes sound. */
export const isPianoShortEnough = (piano: PlacedNote[], grid: BeatGrid) =>
  timed(piano, grid).reduce((sum, note) => sum + pianoSounds(note), 0) <= MOST_PIANO;

/**
 * The backing of a song from sheet music, made from its piano part. It is made again each time the song opens, as
 * keeping it would take a few megabytes a minute.
 */
export function pianoBacking(piano: PlacedNote[], grid: BeatGrid, duration: number): Stereo | undefined {
  if (!piano.length) return undefined;
  // One channel, the same on both sides, so the sound is in memory once.
  const sound = renderPiano(timed(piano, grid), duration, SAMPLE_RATE);
  return { left: sound, right: sound };
}

/** A song with the sound of its piano, where it has one and none was kept. */
export function withPianoBacking<
  T extends { piano?: PlacedNote[]; backing?: Stereo; grid: BeatGrid; duration: number },
>(song: T): T {
  if (!song.piano || song.backing) return song;
  const backing = pianoBacking(song.piano, song.grid, song.duration);
  return backing ? { ...song, backing } : song;
}
