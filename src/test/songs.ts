import type { SavedSong } from '@/logic/project/library';
import { sampleOpen } from './projects';

const { score } = sampleOpen();
const D_MAJOR = { tonic: 2, minor: false, fifths: 2, scale: [] };

/** A saved song as the list has it. */
export const savedSong = (over: Partial<SavedSong> = {}): SavedSong => ({
  id: 'ode',
  title: 'Ode to Joy',
  composer: 'L. van Beethoven',
  duration: 40,
  changes: 0,
  fromSheet: true,
  key: D_MAJOR,
  bpm: 100,
  openedAt: new Date(2026, 11, 8, 14, 20).getTime(),
  addedAt: new Date(2026, 11, 8).getTime(),
  measure: 9,
  bytes: 4_000_000,
  score: () => score,
  ...over,
});

/** Opened one after another, a day apart. */
export const savedSongs = (): SavedSong[] => {
  const day = (back: number) => new Date(2026, 11, 8 - back, 14, 20).getTime();
  return [
    savedSong(),
    savedSong({
      id: 'north',
      title: 'Northbound',
      composer: undefined,
      fromSheet: false,
      duration: 198,
      bpm: 84,
      changes: 2,
      openedAt: day(1),
      measure: 5,
      bytes: 12_000_000,
    }),
    savedSong({ id: 'grace', title: 'Amazing Grace', duration: 70, bpm: 80, openedAt: day(3), finished: true }),
    savedSong({ id: 'water', title: 'The Water Is Wide', composer: undefined, openedAt: day(10), measure: undefined }),
  ];
};
