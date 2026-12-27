import type { Endings } from './endings';
import type { Idea } from './kept';

/** The most endings a song can have. Files with more don't open. */
export const MOST_ENDINGS = 50;
/** The most ideas a song can keep. Files with more don't open. */
export const MOST_IDEAS = 200;

/** Whether the endings and ideas of a version can be saved and opened again. */
export const hasRoom = (version?: { endings?: Endings; ideas?: Idea[] } | null) =>
  (version?.endings?.list.length ?? 0) <= MOST_ENDINGS && (version?.ideas?.length ?? 0) <= MOST_IDEAS;
