import { useUndoKeys } from '@/app/hooks/useUndoKeys';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { useT } from '@/i18n/useT';
import { isCopied } from '@/logic/project/copy';
import { isExample } from '@/logic/project/example';
import { isBlank } from '@/logic/project/newSong';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import styles from './UndoRedo.module.css';

interface UndoRedoProps {
  /** In place of changing the score at once, such as to select a note again. */
  onUndo?: () => void;
  onRedo?: () => void;
}

/**
 * Takes changes to the score back, in every mode, and saves the file. Save file is greyed out when the file has every
 * change, and where there is nothing to save. Phones and small tablets leave it out: the bar at the bottom has it.
 */
export function UndoRedo({ onUndo, onRedo }: UndoRedoProps) {
  const t = useT();
  const store = useProjectStore();
  const { canUndo, canRedo, project } = useOpenProject();
  const nothingToSave = isCopied(project) || isBlank(project) || isExample(project);
  const undo = onUndo ?? store.undo;
  const redo = onRedo ?? store.redo;
  useUndoKeys(undo, redo);
  return (
    <div className={styles.undoRedo}>
      <button type="button" aria-label={t('history.undo')} disabled={!canUndo} onClick={undo}>
        <Icon name="undo" />
      </button>
      <button type="button" aria-label={t('history.redo')} disabled={!canRedo} onClick={redo}>
        <Icon name="redo" />
      </button>
      <button
        type="button"
        className={styles.save}
        aria-label={t('file.save')}
        disabled={nothingToSave}
        onClick={store.saveFile}
      >
        <Icon name="save" />
      </button>
    </div>
  );
}
