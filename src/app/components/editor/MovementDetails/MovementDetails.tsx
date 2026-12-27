import { LONGEST_MOVEMENT_TITLE } from '@claudiamatosa/fortissimo-core/score/movements';
import { useEffect, useRef, useState } from 'react';
import type { ScoreEditor } from '@/app/components/editor/useScoreEditor';
import { Button } from '@/design-system/components/actions/Button/Button';
import { TextField } from '@/design-system/components/forms/TextField/TextField';
import { useT } from '@/i18n/useT';
import styles from './MovementDetails.module.css';

/** Starts a movement at the bar of the selected note, or names the one that starts there, or joins it to the one before. */
export function MovementDetails({ editor }: { editor: ScoreEditor }) {
  const t = useT();
  const { movementHere, wantsName, nameTaken } = editor;
  const saved = movementHere?.title ?? '';
  const [name, setName] = useState(saved);
  const box = useRef<HTMLInputElement>(null);
  /** The name last kept, so that leaving the box after Enter doesn't keep it again. */
  const kept = useRef(saved);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another movement, or a name changed by undo.
  useEffect(() => {
    setName(saved);
    kept.current = saved;
  }, [saved, movementHere?.measure]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when a heading is chosen.
  useEffect(() => {
    if (!wantsName || !box.current) return;
    box.current.focus();
    nameTaken();
  }, [wantsName]);
  const save = () => {
    if (name.trim() === kept.current) return;
    kept.current = name.trim();
    editor.renameMovement(name);
  };
  return (
    <section className={styles.movement}>
      <h3>{t('movement.title')}</h3>
      {movementHere ? (
        <>
          <TextField
            ref={box}
            label={t('movement.name')}
            value={name}
            maxLength={LONGEST_MOVEMENT_TITLE}
            onChange={(event) => setName(event.target.value)}
            onBlur={save}
            onKeyDown={(event) => {
              if (event.key === 'Enter') save();
              if (event.key === 'Escape') {
                event.preventDefault();
                setName(saved);
              }
            }}
          />
          <Button appearance="outlined-on-dark" onClick={editor.joinMovement}>
            {t('movement.join')}
          </Button>
        </>
      ) : (
        <>
          <p>{t('movement.hint')}</p>
          <Button appearance="outlined-on-dark" onClick={editor.startMovement}>
            {t('movement.start')}
          </Button>
        </>
      )}
    </section>
  );
}
