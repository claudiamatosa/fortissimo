import type { Pencil } from '@/app/hooks/usePencil';
import { useReturnFocus } from '@/app/hooks/useReturnFocus';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { cx } from '@/shared/text/cx';
import styles from './PencilTools.module.css';

const COLOURS = [
  ['red', 'pencil.red', undefined],
  ['blue', 'pencil.blue', styles.blue],
] as const;
const OTHERS = [
  ['words', 'pencil.words'],
  ['rub', 'pencil.rub'],
] as const;

/** Turns the pencil on, then gives the two colours, words, erasing one mark and erasing them all. */
export function PencilTools({ pencil }: { pencil: Pencil }) {
  const t = useT();
  const { on, tool, colour } = pencil;
  const { marks } = useOpenProject();
  const { changeMarks } = useProjectStore();
  const button = useReturnFocus(on);
  if (!on)
    return (
      <button ref={button} type="button" className={styles.open} onClick={pencil.open}>
        {t('pencil.open')}
      </button>
    );
  return (
    <div role="toolbar" aria-label={t('pencil.tools')} className={styles.tools}>
      {COLOURS.map(([name, label, look]) => (
        <button
          key={name}
          type="button"
          className={cx(styles.colour, look)}
          aria-label={t(label)}
          aria-pressed={tool !== 'rub' && colour === name}
          onClick={() => pencil.take(name)}
        />
      ))}
      {OTHERS.map(([name, label]) => (
        <button key={name} type="button" aria-pressed={tool === name} onClick={() => pencil.choose(name)}>
          {t(label)}
        </button>
      ))}
      {/* Undo brings them back. */}
      <button type="button" disabled={marks.length === 0} onClick={() => changeMarks([])}>
        {t('pencil.eraseAll')}
      </button>
      <button type="button" className={styles.done} onClick={pencil.close}>
        {t('message.done')}
      </button>
    </div>
  );
}
