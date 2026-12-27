import { useId, useState } from 'react';
import { FileButton } from '@/design-system/components/actions/FileButton/FileButton';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { useT } from '@/i18n/useT';
import { ACCEPTED_FILES as SAVED_FILES } from '@/logic/project/practiceFile';
import { isAcceptedFile } from '@/logic/project/sources';
import { opensCamera } from '@/shared/dom/camera';
import { linkOf } from '@/shared/dom/saveFile';
import { cx } from '@/shared/text/cx';
import styles from './DropZone.module.css';

export type DropZoneState = 'default' | 'drag-over' | 'wrong-file';

const COPY = {
  default: ['drop.title', 'drop.choice'],
  'drag-over': ['drop.active', 'drop.choice'],
  'wrong-file': ['drop.wrongTitle', 'drop.wrongHint'],
} as const;

interface DropZoneProps {
  /** One file, or several pictures of the pages of a piece. */
  onFiles: (files: File[]) => void;
  /** Files that can be chosen. */
  accept: string;
  /** With the link to the file, when it was dropped in a browser that can write to it again. */
  onSaved: (file: File, link?: FileSystemFileHandle) => void;
  initialState?: DropZoneState;
  /** With the pieces to choose from under it, so everything is closer together. */
  compact?: boolean;
}

/** The sheet where music is dropped, chosen or, where the camera can open, photographed. Saved songs can be opened here too. */
export function DropZone({ onFiles, accept, onSaved, initialState = 'default', compact }: DropZoneProps) {
  const t = useT();
  const id = useId();
  const [state, setState] = useState(initialState);
  const choose = (files: File[], link?: Promise<FileSystemFileHandle | undefined>) => {
    if (!files.length) return setState('default');
    if (files.length === 1 && files[0].name.toLowerCase().endsWith(SAVED_FILES)) {
      if (!link) return onSaved(files[0]);
      return void link.then((file) => onSaved(files[0], file));
    }
    const accepted = files.every((file) => isAcceptedFile(file.name));
    setState(accepted ? 'default' : 'wrong-file');
    if (accepted) onFiles(files);
  };
  const [title, text] = COPY[state];
  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: dropping is a shortcut; the button inside does the same from the keyboard.
    <fieldset
      className={cx(
        styles.zone,
        compact && styles.compact,
        state === 'drag-over' && styles.dragOver,
        state === 'wrong-file' && styles.wrongFile,
      )}
      data-compact={compact || undefined}
      aria-label={t('drop.label')}
      data-walkthrough="add"
      onDragOver={(event) => {
        event.preventDefault();
        setState('drag-over');
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setState('default');
      }}
      onDrop={(event) => {
        event.preventDefault();
        const files = [...event.dataTransfer.files];
        // Text can come along with a file, such as the name, so the first thing dropped isn't always the file.
        const item = [...(event.dataTransfer.items ?? [])].find(({ kind }) => kind === 'file');
        // Asked for now: once the drop is over, where a file came from can no longer be found out.
        choose(files, files.length === 1 && item ? linkOf(item) : undefined);
      }}
    >
      <label htmlFor={id} data-testid="drop-icon">
        <Icon name={state === 'wrong-file' ? 'error' : 'note'} className={styles.icon} />
      </label>
      <div className={styles.words} role={state === 'wrong-file' ? 'alert' : undefined}>
        <h2>
          <span className={state === 'default' ? styles.dropping : undefined}>{t(title)}</span>
          {state === 'default' && <span className={styles.choosing}>{t(text)}</span>}
        </h2>
        {state === 'wrong-file' && <p>{t(text)}</p>}
      </div>
      <div className={styles.buttons}>
        <FileButton
          id={id}
          appearance="primary"
          size="large"
          accept={accept}
          onFile={(file) => choose([file])}
          onFiles={(files) => choose(files)}
        >
          {t('drop.choose')}
        </FileButton>
        {opensCamera() && (
          <FileButton size="large" capture accept="image/*" onFile={(file) => choose([file])}>
            {t('drop.photo')}
          </FileButton>
        )}
      </div>
      <dl className={styles.kinds}>
        <div>
          <dt>{t('drop.recordings')}</dt>
          <dd>{t('drop.recordingsHint')}</dd>
        </div>
        <div>
          <dt>{t('drop.sheets')}</dt>
          <dd>{t('drop.sheetsHint')}</dd>
        </div>
        <div>
          <dt>{t('drop.saved')}</dt>
          <dd>
            <FileButton linked className={styles.link} accept={SAVED_FILES} onFile={onSaved}>
              {t('file.open')}
            </FileButton>
          </dd>
        </div>
      </dl>
      <p className={styles.limits}>{t('drop.limits')}</p>
    </fieldset>
  );
}
