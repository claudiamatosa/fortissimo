import { SAMPLE_RATE, type Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import type { PlacedNote } from '@claudiamatosa/fortissimo-core/score/readMusicXml';
import { secondsAt } from '@claudiamatosa/fortissimo-core/score/rhythm';
import type { BeatGrid } from '@claudiamatosa/fortissimo-core/score/types';
import { type EnsembleNote, ensembleSounds, renderEnsemble } from '@/logic/audio/ensemble';

/** The most piano sound a song may have, adding up every note, in seconds: ten notes at once for fifteen minutes. */
const MOST_PIANO = 9000;

const timed = (piano: PlacedNote[], grid: BeatGrid): EnsembleNote[] =>
  piano.map(({ start, length, midi, instrument }) => ({
    start: secondsAt(grid, start),
    end: secondsAt(grid, start + length),
    midi,
    ...(instrument && { instrument }),
  }));

/** Whether the sound of a backing takes a reasonable time to work out, as it does as long as its notes sound. */
const isShortEnough = (piano: PlacedNote[], grid: BeatGrid) =>
  timed(piano, grid).reduce((sum, note) => sum + ensembleSounds(note), 0) <= MOST_PIANO;

/**
 * The notes of a backing that can be played without a long wait: as they are, or all by the piano, which fades and so
 * takes less time than held strings and winds. Nothing where even the piano would take too long.
 */
export function playable(piano: PlacedNote[], grid: BeatGrid): PlacedNote[] | undefined {
  if (isShortEnough(piano, grid)) return piano;
  const plain = piano.map(({ instrument: _, ...note }) => note);
  return isShortEnough(plain, grid) ? plain : undefined;
}

/**
 * The backing of a song from sheet music, made from its piano part, or from the rest of an ensemble. It is made again each time the song opens, as
 * keeping it would take a few megabytes a minute.
 */
export function pianoBacking(piano: PlacedNote[], grid: BeatGrid, duration: number): Stereo | undefined {
  if (!piano.length) return undefined;
  // One channel, the same on both sides, so the sound is in memory once.
  const sound = renderEnsemble(timed(piano, grid), duration, SAMPLE_RATE);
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
