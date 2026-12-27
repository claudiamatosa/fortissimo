import { type Ref, useState } from 'react';
import { useFileText } from '@/app/hooks/useFileText';
import { DeleteSongDialog } from '@/app/pages/songs/components/list/DeleteSongDialog/DeleteSongDialog';
import { MODES } from '@/app/routing/modes';
import { songPath } from '@/app/routing/paths';
import { ButtonLink } from '@/design-system/components/actions/ButtonLink/ButtonLink';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { Opener } from '@/design-system/components/navigation/Opener/Opener';
import { useT } from '@/i18n/useT';
import type { SavedSong } from '@/logic/project/library';
import { isLink } from '@/logic/project/link';
import { useProjectStore } from '@/logic/project/projectStore';
import { megabytes } from '@/shared/text/format';
import styles from './SongMenu.module.css';

interface SongMenuProps {
  song: SavedSong;
  onEdit: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
}

/** Everything that can be done with a song in the list. */
export function SongMenu({ song, onEdit, buttonRef }: SongMenuProps) {
  const t = useT();
  const copyText = useFileText();
  const { deleteSong, saveCopy } = useProjectStore();
  const [deleting, setDeleting] = useState(false);
  const { id, title, changes, bytes, copy, link } = song;
  return (
    <>
      <Opener
        name={t('songs.more', { title })}
        button={<Icon name="more" />}
        buttonRef={buttonRef}
        buttonClass={styles.button}
        sheetClass={styles.menu}
      >
        {(close) => (
          <>
            {MODES.map(({ page, label }) => (
              <ButtonLink key={page} className={styles.item} to={songPath(id, page)}>
                {t(label)}
              </ButtonLink>
            ))}
            <hr />
            <button type="button" onClick={onEdit}>
              {t('songs.edit')}
            </button>
            <button
              type="button"
              onClick={() => {
                close();
                void saveCopy(id);
              }}
            >
              {t('file.copy')}
            </button>
            {isLink(link) && (
              <a className={styles.item} href={link} target="_blank" rel="noopener noreferrer" onClick={close}>
                {t('original.view')}
              </a>
            )}
            <hr />
            <button
              type="button"
              className={styles.delete}
              onClick={() => {
                close();
                setDeleting(true);
              }}
            >
              {t('songs.delete')}
            </button>
            <p>
              {t('songs.about', {
                changes: changes ? t('history.count', { count: changes }) : t('history.none'),
                size: megabytes(bytes),
              })}
              <br />
              {copyText(copy)}
            </p>
          </>
        )}
      </Opener>
      {deleting && (
        <DeleteSongDialog
          title={title}
          onCancel={() => setDeleting(false)}
          onDelete={() => {
            setDeleting(false);
            void deleteSong(id);
            // The button that had the keyboard goes with the song. Nothing else can have it until the dialog has gone.
            queueMicrotask(() => document.getElementById('content')?.focus());
          }}
        />
      )}
    </>
  );
}
