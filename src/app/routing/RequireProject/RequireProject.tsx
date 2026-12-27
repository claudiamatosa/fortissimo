import { useEffect } from 'react';
import { Outlet, useParams } from 'react-router';
import { NoteProgress } from '@/design-system/components/feedback/NoteProgress/NoteProgress';
import { useT } from '@/i18n/useT';
import { useProjectStore } from '@/logic/project/projectStore';
import styles from './RequireProject.module.css';

/** Pages inside this need the song named in their address. After a refresh, it comes from the library. */
export function RequireProject() {
  const t = useT();
  const { id = '' } = useParams();
  const { open, openSong } = useProjectStore();
  const isOpen = open?.project.id === id;
  useEffect(() => {
    if (!isOpen) void openSong(id);
  }, [id, isOpen, openSong]);
  // A new key starts each song's pages afresh, rather than with the last song's playback and selection.
  return isOpen ? (
    <Outlet key={id} context={open} />
  ) : (
    <main className={styles.opening}>
      <NoteProgress label={t('songs.opening')} />
    </main>
  );
}
