import { useChangeText } from '@/app/components/editor/useChangeText';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import styles from './ChangeList.module.css';

/** What each change did, latest first. They are compared only while this is shown. */
export function ChangeList({ onShow }: { onShow: (at: number) => void }) {
  const t = useT();
  const changeText = useChangeText();
  const { changes, earlier } = useOpenProject().listChanges();
  return (
    <ul className={styles.list}>
      {changes
        .map((change, i) => {
          const text = changeText(change);
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: changes keep their order, and two of them can be the same.
            <li key={i}>
              <span>{text}</span>
              <button
                type="button"
                aria-label={t('changes.showOne', { change: text })}
                onClick={() => onShow(change.at)}
              >
                {t('changes.show')}
              </button>
            </li>
          );
        })
        .reverse()}
      {earlier > 0 && <li>{t('changes.earlier', { count: earlier })}</li>}
    </ul>
  );
}
