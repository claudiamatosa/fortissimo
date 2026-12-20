import type { ReactNode } from 'react';
import { ExportPanel } from '@/app/components/export/ExportPanel/ExportPanel';
import { TopBar } from '@/app/components/layout/TopBar/TopBar';
import { BackToSongs } from '@/app/components/navigation/BackToSongs/BackToSongs';
import { ModeTabs } from '@/app/components/navigation/ModeTabs/ModeTabs';
import { type Shortcut, ShortcutsBar } from '@/app/components/navigation/ShortcutsBar/ShortcutsBar';
import { UndoRedo } from '@/app/components/navigation/UndoRedo/UndoRedo';
import { SaveProblem } from '@/app/components/saving/SaveProblem/SaveProblem';
import { SaveStatus } from '@/app/components/saving/SaveStatus/SaveStatus';
import { useSaveKey } from '@/app/hooks/useSaveKey';
import { useWindowTitle } from '@/app/hooks/useWindowTitle';
import { useOpenProject, useProjectStore } from '@/core/project/projectStore';
import { WholeText } from '@/design-system/components/feedback/WholeText/WholeText';
import { useT } from '@/i18n/useT';
import { cx } from '@/shared/text/cx';
import styles from './SongShell.module.css';

interface SongShellProps {
  /** Names the page for screen readers and the window. The bar shows only the song. */
  title: string;
  /** Before undo, such as the button for the full screen. */
  actions?: ReactNode;
  onUndo?: () => void;
  onRedo?: () => void;
  shortcuts?: Shortcut[];
  /** The playback bar. */
  bar?: ReactNode;
  /** Less room between the panels, for the three of the editor. */
  dense?: boolean;
  /** Only the song name in the bar, and no shortcuts, where nothing can be changed or exported. */
  bare?: boolean;
  children: ReactNode;
}

/** What every mode of a song has around it. The page never scrolls; the music and the panels do. */
export function SongShell({
  title,
  actions,
  onUndo,
  onRedo,
  shortcuts = [],
  bar,
  bare,
  dense,
  children,
}: SongShellProps) {
  const t = useT();
  const { project } = useOpenProject();
  const { saveFile } = useProjectStore();
  useWindowTitle(title);
  useSaveKey(saveFile);
  const undo = { keys: t('shortcuts.undoKeys'), does: t('shortcuts.undo') };
  return (
    <div className={styles.shell}>
      <TopBar
        actions={
          !bare && (
            <>
              {actions}
              <UndoRedo onUndo={onUndo} onRedo={onRedo} />
              <ExportPanel />
            </>
          )
        }
      >
        <div className={styles.name}>
          <BackToSongs />
          <h1 tabIndex={-1} aria-label={title} translate="no">
            <WholeText text={project.title} lines={2} />
          </h1>
        </div>
        <ModeTabs songId={project.id} />
      </TopBar>
      <main
        id="content"
        className={cx(styles.main, dense && styles.dense, Boolean(bar) && styles.underBar)}
        tabIndex={-1}
      >
        <SaveProblem />
        {children}
      </main>
      {bar}
      {!bare && (
        <ShortcutsBar shortcuts={[...shortcuts, undo]}>
          <SaveStatus />
        </ShortcutsBar>
      )}
    </div>
  );
}
