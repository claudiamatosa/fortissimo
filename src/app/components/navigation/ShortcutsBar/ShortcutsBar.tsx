import { type ReactNode, useState } from 'react';
import { CodeOnGitHub } from '@/app/components/credits/CodeOnGitHub/CodeOnGitHub';
import { AllShortcuts } from '@/app/components/navigation/AllShortcuts/AllShortcuts';
import { Settings } from '@/app/components/settings/Settings/Settings';
import { WalkthroughButton } from '@/app/components/walkthrough/WalkthroughButton/WalkthroughButton';
import { useShortcutSetting } from '@/app/hooks/useShortcuts';
import { useT } from '@/i18n/useT';
import styles from './ShortcutsBar.module.css';

export interface Shortcut {
  keys: string;
  does: string;
}

/** The line at the bottom: the shortcuts of this page, something about what is open, Settings and the code on GitHub. Phones have no keys. */
export function ShortcutsBar({ shortcuts, children }: { shortcuts: Shortcut[]; children?: ReactNode }) {
  const t = useT();
  const [on] = useShortcutSetting();
  const [showing, setShowing] = useState(false);
  return (
    <footer className={styles.bar} data-colours="dark">
      {on && (
        <dl className={styles.shortcuts} aria-label={t('shortcuts.title')}>
          {shortcuts.map(({ keys, does }) => (
            <div key={keys}>
              <dt>
                <kbd>{keys}</kbd>
              </dt>
              <dd>{does}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className={styles.about}>{children}</div>
      <button type="button" className={styles.all} onClick={() => setShowing(true)}>
        {t('shortcuts.all')}
      </button>
      <WalkthroughButton />
      <Settings />
      <CodeOnGitHub />
      {showing && <AllShortcuts onClose={() => setShowing(false)} />}
    </footer>
  );
}
