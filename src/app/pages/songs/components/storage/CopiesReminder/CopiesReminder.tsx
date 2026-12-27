import { useState } from 'react';
import { CopiesDialog } from '@/app/pages/songs/components/storage/CopiesDialog/CopiesDialog';
import { useCopiesReminder } from '@/app/pages/songs/useCopiesReminder';
import { Button } from '@/design-system/components/actions/Button/Button';
import { Notice } from '@/design-system/components/feedback/Notice/Notice';
import { useT } from '@/i18n/useT';
import type { SavedSong } from '@/logic/project/library';
import styles from './CopiesReminder.module.css';

/** Over the end of the list, when songs have been only in this browser for a week. */
export function CopiesReminder({ songs }: { songs: SavedSong[] }) {
  const t = useT();
  const { without, isDue, later } = useCopiesReminder(songs);
  // The songs without a copy are the ones ticked, and all the others can be too.
  const [choosing, setChoosing] = useState<string[]>();
  return (
    <>
      {isDue && (
        <div className={styles.reminder}>
          <Notice
            kind="reminder"
            className={styles.notice}
            title={t('copies.title', { count: without.length })}
            actions={
              <>
                <Button appearance="quiet" onClick={later}>
                  {t('copy.later')}
                </Button>
                <Button appearance="on-dark" onClick={() => setChoosing(without.map(({ id }) => id))}>
                  {t('music.save')}
                </Button>
              </>
            }
          >
            {t('copies.text', { count: without.length })}
          </Notice>
        </div>
      )}
      {choosing && <CopiesDialog songs={songs} ticked={choosing} onClose={() => setChoosing(undefined)} />}
    </>
  );
}
