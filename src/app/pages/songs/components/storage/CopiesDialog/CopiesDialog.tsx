import { useState } from 'react';
import { useFileText } from '@/app/hooks/useFileText';
import { Button } from '@/design-system/components/actions/Button/Button';
import { Dialog } from '@/design-system/components/feedback/Dialog/Dialog';
import { ProgressBar } from '@/design-system/components/feedback/ProgressBar/ProgressBar';
import { TickList } from '@/design-system/components/forms/TickList/TickList';
import { useT } from '@/i18n/useT';
import { isCopied } from '@/logic/project/copy';
import type { SavedSong } from '@/logic/project/library';
import { useProjectStore } from '@/logic/project/projectStore';
import { megabytes } from '@/shared/text/format';
import styles from './CopiesDialog.module.css';

interface CopiesDialogProps {
  songs: SavedSong[];
  /** The songs that are ticked when it opens. */
  ticked: string[];
  onClose: () => void;
}

/** Music to save to a computer: some of it or all, in one file. */
export function CopiesDialog({ songs, ticked: first, onClose }: CopiesDialogProps) {
  const t = useT();
  const copyText = useFileText();
  const { saveMusic } = useProjectStore();
  const [ticked, setTicked] = useState(first);
  const [saving, setSaving] = useState<{ done: number; title: string; stop: AbortController }>();
  // In the order of the list, whatever order they were ticked in.
  const chosen = songs.filter(({ id }) => ticked.includes(id)).map(({ id }) => id);

  const save = async () => {
    const stop = new AbortController();
    setSaving({ done: 0, title: '', stop });
    try {
      await saveMusic(chosen, (index, title) => setSaving({ done: index + 1, title, stop }), stop.signal);
      onClose();
    } catch (error) {
      if (!stop.signal.aborted) console.error(error);
      setSaving(undefined);
    }
  };

  if (saving)
    return (
      <Dialog
        title={t('copies.saving', { count: chosen.length })}
        onCancel={() => saving.stop.abort()}
        actions={<Button onClick={() => saving.stop.abort()}>{t('copies.stop')}</Button>}
        details={
          <div className={styles.progress}>
            <strong>{t('copies.progress', { done: saving.done, count: chosen.length })}</strong>
            <span translate="no">{saving.title}</span>
            <ProgressBar
              label={t('copies.saving', { count: chosen.length })}
              percent={Math.round((saving.done / chosen.length) * 100)}
            />
          </div>
        }
      >
        {t('copies.savingHint')}
      </Dialog>
    );
  return (
    <Dialog
      title={t('copies.dialog')}
      onCancel={onClose}
      actions={
        <>
          <Button onClick={onClose}>{t('action.cancel')}</Button>
          <Button appearance="primary" disabled={chosen.length === 0} onClick={() => void save()}>
            {t('copies.savePieces', { count: chosen.length })}
          </Button>
        </>
      }
      details={
        <TickList
          label={t('copies.list')}
          all={t('copies.all', { count: songs.length })}
          items={songs.map((song) => ({
            id: song.id,
            label: song.title,
            detail: isCopied(song)
              ? copyText(song.copy)
              : `${t('copies.size', { size: megabytes(song.bytes) })} · ${song.copy ? copyText(song.copy) : t('copies.noCopy')}`,
          }))}
          ticked={ticked}
          onChange={setTicked}
          names
        />
      }
    >
      {t('copies.hint')}
    </Dialog>
  );
}
