import { useEffect } from 'react';
import { useProjectStore } from '@/logic/project/projectStore';

/** The saved songs, read again whenever saving finishes. Undefined until the first read. */
export function useSongs() {
  const { songs, saving, readSongs } = useProjectStore();
  useEffect(() => {
    if (saving !== 'saving') void readSongs();
  }, [saving, readSongs]);
  return songs;
}
