import type { ReactNode } from 'react';
import { CodeOnGitHub } from '@/app/components/credits/CodeOnGitHub/CodeOnGitHub';
import { TopBar } from '@/app/components/layout/TopBar/TopBar';
import { BackToSongs } from '@/app/components/navigation/BackToSongs/BackToSongs';
import { Settings } from '@/app/components/settings/Settings/Settings';
import { WalkthroughButton } from '@/app/components/walkthrough/WalkthroughButton/WalkthroughButton';
import { useServerHost } from '@/app/hooks/useServer';
import { useWindowTitle } from '@/app/hooks/useWindowTitle';
import { useT } from '@/i18n/useT';
import { cx } from '@/shared/text/cx';
import styles from './AppShell.module.css';

interface AppShellProps {
  title: string;
  /** The title is the name of a song. */
  songTitle?: boolean;
  /** Beside the sheet of music. */
  panel: ReactNode;
  /** The bar below, in place of the playback bar. */
  bar: ReactNode;
  /** The bar comes after everything else on the page, and scrolls with it, instead of always being in view. */
  barAtEnd?: boolean;
  /** What is on the sheet of music. */
  children: ReactNode;
  /** Where the panel says as much, phones have room for only that. */
  hidesSheetOnPhones?: boolean;
}

/** Around the pages for adding music, which have no open song yet. It has the same parts as the pages of a song. */
export function AppShell({ title, songTitle, panel, bar, barAtEnd, children, hidesSheetOnPhones }: AppShellProps) {
  const t = useT();
  const host = useServerHost();
  useWindowTitle(title);
  return (
    <div className={styles.shell}>
      <TopBar>
        <div className={styles.name}>
          <BackToSongs />
          <h1 tabIndex={-1} translate={songTitle ? 'no' : undefined}>
            {title}
          </h1>
        </div>
      </TopBar>
      <main id="content" className={styles.main} tabIndex={-1}>
        <div className={cx(styles.sheet, hidesSheetOnPhones && styles.hidden)}>{children}</div>
        {panel}
        {barAtEnd && <div className={styles.end}>{bar}</div>}
      </main>
      {!barAtEnd && bar}
      <footer className={styles.private} data-colours="dark">
        <p>{host ? t('app.server', { host }) : t('app.private')}</p>
        <WalkthroughButton />
        <Settings />
        <CodeOnGitHub />
      </footer>
    </div>
  );
}
