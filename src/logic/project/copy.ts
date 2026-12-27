import type { Project } from './types';

type Copied = Pick<Project, 'copy'>;

/** The latest score is also in a file. */
export const isCopied = ({ copy }: Copied) => Boolean(copy && !copy.changed);

/**
 * Right after a file was saved, or a song was opened from one. `file` is that file, where the browser can write to it
 * again. Without one, the song is no longer linked to any: the latest file is somewhere this page can't reach.
 */
export const withCopy = <T extends Copied>(song: T, file?: FileSystemFileHandle): T => ({
  ...song,
  copy: { at: Date.now(), ...(file && { file }) },
});

/** The file that "Save file" writes over. */
export const linkedFile = ({ copy }: Copied) => copy?.file;

/** After a change that the last file doesn't have. */
export const outdated = <T extends Copied>(song: T): T =>
  song.copy && !song.copy.changed ? { ...song, copy: { ...song.copy, changed: true } } : song;

/** After a file couldn't be written: the next save asks where to put it. */
export const unlinked = <T extends Copied>(song: T): T => {
  if (!song.copy?.file) return song;
  const { file: _, ...copy } = song.copy;
  return { ...song, copy };
};
