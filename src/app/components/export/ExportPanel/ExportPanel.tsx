import { useEffect, useState } from 'react';
import { AudioExports } from '@/app/components/export/AudioExports/AudioExports';
import { PrintDialog } from '@/app/components/export/PrintDialog/PrintDialog';
import { ScoreExports } from '@/app/components/export/ScoreExports/ScoreExports';
import { useReturnFocus } from '@/app/hooks/useReturnFocus';
import { useProjectStore } from '@/core/project/projectStore';
import { DownloadRow } from '@/design-system/components/actions/DownloadRow/DownloadRow';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { Opener } from '@/design-system/components/navigation/Opener/Opener';
import { useT } from '@/i18n/useT';
import styles from './ExportPanel.module.css';

/** Everything that can be taken out of the app: the whole song first, then the music and the sound. */
export function ExportPanel() {
  const t = useT();
  const { saveFile } = useProjectStore();
  const [printing, setPrinting] = useState(false);
  const button = useReturnFocus(printing);
  useEffect(() => {
    const pressed = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 'e')
        return;
      if (document.querySelector('dialog[open]')) return;
      event.preventDefault();
      button.current!.click();
    };
    document.addEventListener('keydown', pressed);
    return () => document.removeEventListener('keydown', pressed);
  }, [button]);
  return (
    <>
      <Opener
        name={t('export.title')}
        button={
          <>
            <span className={styles.words}>{t('export.title')}</span>
            <Icon name="download" className={styles.icon} />
          </>
        }
        buttonRef={button}
        buttonClass={styles.button}
        sheetClass={styles.sheet}
      >
        {(close) => (
          <>
            <section aria-labelledby="export-song">
              <h2 id="export-song">{t('export.song')}</h2>
              <DownloadRow label={t('export.keep')} format=".fortissimo" onClick={saveFile} />
            </section>
            <ScoreExports
              onPrint={() => {
                close();
                setPrinting(true);
              }}
            />
            <AudioExports />
          </>
        )}
      </Opener>
      {printing && <PrintDialog onClose={() => setPrinting(false)} />}
    </>
  );
}
