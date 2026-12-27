import { useState } from 'react';
import { useIntl } from 'react-intl';
import { Button } from '@/design-system/components/actions/Button/Button';
import { Dialog } from '@/design-system/components/feedback/Dialog/Dialog';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { TickList } from '@/design-system/components/forms/TickList/TickList';
import { useT } from '@/i18n/useT';
import type { MusicToAdd, PieceChoice, ProjectStore } from '@/logic/project/projectStore';
import styles from './AddMusicDialog.module.css';

interface AddMusicDialogProps {
  music: MusicToAdd;
  onAdd: ProjectStore['addMusic'];
  onCancel: () => void;
}

type How = 'both' | 'replace';
const STATES = { new: 'adding.new', same: 'adding.same', differs: 'adding.differs' } as const;

/**
 * What a file with several pieces holds, before any of it is added: pieces can be left out, and one that differs from
 * the one here is kept beside it or put in its place.
 */
export function AddMusicDialog({ music, onAdd, onCancel }: AddMusicDialogProps) {
  const t = useT();
  const intl = useIntl();
  const toAdd = music.pieces.filter(({ state }) => state !== 'same');
  const [ticked, setTicked] = useState(() => toAdd.map(({ id }) => id));
  const [how, setHow] = useState<Record<string, How>>({});
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState<number>();
  const chosen = toAdd.filter(({ id }) => ticked.includes(id));

  const add = async () => {
    setBusy(true);
    const choices: PieceChoice[] = music.pieces.flatMap((piece, index) =>
      chosen.includes(piece)
        ? [{ index, how: piece.state === 'differs' ? (how[piece.id] ?? 'both') : ('add' as const) }]
        : [],
    );
    const result = await onAdd(choices);
    setBusy(false);
    if (result.failed) setAdded(result.added);
  };

  return (
    <Dialog
      title={t('adding.title')}
      onCancel={onCancel}
      actions={
        <>
          <Button onClick={onCancel}>{t('action.cancel')}</Button>
          <Button appearance="primary" disabled={busy || chosen.length === 0} onClick={() => void add()}>
            {busy ? t('adding.adding') : t('adding.add', { count: chosen.length })}
          </Button>
        </>
      }
      details={
        <>
          <TickList
            label={t('adding.list')}
            all={t('adding.all', { count: toAdd.length })}
            items={music.pieces.map(({ id, title, state }) => ({
              id,
              label: title,
              detail: t(STATES[state]),
              unavailable: state === 'same',
              extra: state === 'differs' && (
                <Choice
                  label={t('adding.how', { title })}
                  options={[
                    { value: 'both', label: t('adding.both') },
                    { value: 'replace', label: t('adding.replace') },
                  ]}
                  value={how[id] ?? 'both'}
                  onChange={(value: How) => setHow((now) => ({ ...now, [id]: value }))}
                />
              ),
            }))}
            ticked={ticked}
            onChange={setTicked}
            names
          />
          {added !== undefined && (
            <p role="alert" className={styles.problem}>
              {t('adding.notAll', { added })}
            </p>
          )}
        </>
      }
    >
      {t('adding.hint', {
        date: intl.formatDate(music.savedAt, { day: 'numeric', month: 'long' }),
        count: music.pieces.length,
      })}
    </Dialog>
  );
}
