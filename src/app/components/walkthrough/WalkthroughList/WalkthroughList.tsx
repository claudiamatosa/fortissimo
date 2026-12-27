import { FOR } from '@/app/components/walkthrough/walkthroughText';
import { useT } from '@/i18n/useT';
import { WALKTHROUGH_NAMES, type WalkthroughName } from '@/logic/walkthrough/walkthroughs';
import styles from './WalkthroughList.module.css';

const STARTS = {
  student: 'walkthrough.starts.student',
  teacher: 'walkthrough.starts.teacher',
  composer: 'walkthrough.starts.composer',
} as const;

/** The walkthroughs to choose from: who each is for, and where it starts. */
export function WalkthroughList({ onChoose }: { onChoose: (name: WalkthroughName) => void }) {
  const t = useT();
  return (
    <ul className={styles.list}>
      {WALKTHROUGH_NAMES.map((name) => (
        <li key={name}>
          <button type="button" onClick={() => onChoose(name)}>
            <strong>{t(FOR[name])}</strong>
            <span>{t(STARTS[name])}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
