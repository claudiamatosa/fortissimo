import { useState } from 'react';
import { ChangeList } from '@/app/components/editor/ChangeList/ChangeList';
import { ResetDialog } from '@/app/components/score/ResetDialog/ResetDialog';
import { Button } from '@/design-system/components/actions/Button/Button';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { Opener } from '@/design-system/components/navigation/Opener/Opener';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import styles from './ChangesPanel.module.css';

/** How many changes were made to the score, and what each of them did. `onShow` goes to one of them. */
export function ChangesPanel({ onShow }: { onShow: (at: number) => void }) {
  const t = useT();
  const { project, fromSheet, changes } = useOpenProject();
  const [resetting, setResetting] = useState(false);
  const count = t('edit.changes', { count: changes });
  if (!changes)
    return (
      <p className={styles.none} data-testid="changes">
        {count}
      </p>
    );
  return (
    <>
      <Opener
        name={count}
        className={styles.changes}
        buttonClass={styles.button}
        sheetClass={styles.sheet}
        button={
          <>
            <span data-testid="changes">{count}</span>
            <Icon name="down" />
          </>
        }
      >
        {(close) => (
          <>
            <p>
              {fromSheet
                ? t('changes.toSheet')
                : t('changes.toLevel', { level: t(`difficulty.${project.settings.difficulty}`) })}
            </p>
            <ChangeList
              onShow={(at) => {
                onShow(at);
                close();
              }}
            />
            <footer>
              {!fromSheet && <p>{t('changes.otherLevels')}</p>}
              <Button
                onClick={() => {
                  close();
                  setResetting(true);
                }}
              >
                {t('history.reset')}
              </Button>
            </footer>
          </>
        )}
      </Opener>
      {resetting && <ResetDialog onClose={() => setResetting(false)} />}
    </>
  );
}
