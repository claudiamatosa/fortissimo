import type { SavedSong } from '@/logic/project/library';

export type SongSource = 'recording' | 'sheet' | 'written';
export type Column = 'title' | 'composer' | 'source' | 'key' | 'speed' | 'length' | 'opened';

export interface View {
  find: string;
  /** None means all. */
  from: SongSource[];
  sort: { by: Column; down: boolean };
}

/** Every song, with the one that was open last first. */
export const ALL: View = { find: '', from: [], sort: { by: 'opened', down: true } };

export const sourceOf = ({ fromSheet, written }: SavedSong): SongSource =>
  written ? 'written' : fromSheet ? 'sheet' : 'recording';

const plain = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare;

const VALUES: Record<Column, (song: SavedSong) => string | number | undefined> = {
  title: (song) => song.title,
  composer: (song) => song.composer,
  source: sourceOf,
  key: ({ key }) => key.tonic * 2 + Number(key.minor),
  speed: (song) => song.bpm,
  length: (song) => song.duration,
  opened: (song) => song.openedAt,
};

/** The songs to show, in order. */
export function arrangeSongs(songs: SavedSong[], { find, from, sort }: View): SavedSong[] {
  const words = plain(find).split(/\s+/).filter(Boolean);
  const value = VALUES[sort.by];
  return songs
    .filter((song) => {
      const text = plain(`${song.title} ${song.composer ?? ''}`);
      return words.every((word) => text.includes(word)) && (!from.length || from.includes(sourceOf(song)));
    })
    .sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      if (x === undefined || y === undefined) return Number(x === undefined) - Number(y === undefined);
      const order = typeof x === 'string' ? byName(x, y as string) : x - (y as number);
      return sort.down ? -order : order;
    });
}
