export const PATHS = {
  songs: '/',
  import: '/add',
  processing: '/processing',
  details: '/details',
  edit: '/songs/:id/edit',
  practice: '/songs/:id/practice',
  compose: '/songs/:id/compose',
} as const;

export type SongPage = 'edit' | 'practice' | 'compose';

/** Each song's pages carry its ID, so refreshing or returning later opens the same song. */
export const songPath = (id: string, page: SongPage) => PATHS[page].replace(':id', encodeURIComponent(id));
