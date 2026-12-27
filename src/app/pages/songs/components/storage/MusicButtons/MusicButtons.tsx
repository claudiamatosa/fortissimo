import { useState } from 'react';
import { CopiesDialog } from '@/app/pages/songs/components/storage/CopiesDialog/CopiesDialog';
import { Button } from '@/design-system/components/actions/Button/Button';
import { FileButton } from '@/design-system/components/actions/FileButton/FileButton';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { Opener } from '@/design-system/components/navigation/Opener/Opener';
import { useT } from '@/i18n/useT';
import { isCopied } from '@/logic/project/copy';
import type { SavedSong } from '@/logic/project/library';
import { ACCEPTED_FILES } from '@/logic/project/practiceFile';
import { useProjectStore } from '@/logic/project/projectStore';
import { SMALL_SCREEN, useMediaQuery } from '@/shared/hooks/useMediaQuery';
import styles from './MusicButtons.module.css';

/**
 * On the ledge of Your music: saves some or all of the music to one file, and opens saved music. Phones have one
 * button for the two, as there is no room for the words.
 */
export function MusicButtons({ songs }: { songs: SavedSong[] }) {
  const t = useT();
  const { openFile } = useProjectStore();
  const isSmall = useMediaQuery(SMALL_SCREEN);
  const [saving, setSaving] = useState(false);
  // What has no file yet, or has changed since. When everything has one, all of it.
  const without = songs.filter((song) => !isCopied(song));
  const buttons = (close?: () => void) => (
    <>
      <Button
        appearance={isSmall ? 'secondary' : 'on-bar'}
        icon="download"
        className={styles.button}
        onClick={() => {
          close?.();
          setSaving(true);
        }}
      >
        {t('music.save')}
      </Button>
      <FileButton
        appearance={isSmall ? 'secondary' : 'on-bar'}
        icon="upload"
        className={styles.button}
        linked
        accept={ACCEPTED_FILES}
        onFile={(file, link) => {
          close?.();
          void openFile(file, link);
        }}
      >
        {t('file.open')}
      </FileButton>
    </>
  );
  return (
    <>
      {isSmall ? (
        <Opener
          name={t('music.saveOrOpen')}
          button={<Icon name="download" />}
          buttonClass={styles.opener}
          sheetClass={styles.sheet}
        >
          {(close) => buttons(close)}
        </Opener>
      ) : (
        buttons()
      )}
      {saving && (
        <CopiesDialog
          songs={songs}
          ticked={(without.length ? without : songs).map(({ id }) => id)}
          onClose={() => setSaving(false)}
        />
      )}
    </>
  );
}
