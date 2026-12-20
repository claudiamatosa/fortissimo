import { useState } from 'react';
import { useInstall } from '@/app/hooks/useInstall';
import { InstallStepsDialog } from '@/app/pages/songs/components/storage/InstallStepsDialog/InstallStepsDialog';
import { useCopiesReminder } from '@/app/pages/songs/useCopiesReminder';
import { useInstallSuggestion } from '@/app/pages/songs/useInstallSuggestion';
import type { InstallState } from '@/core/install/installState';
import type { SavedSong } from '@/core/project/library';
import { Button } from '@/design-system/components/actions/Button/Button';
import { Notice } from '@/design-system/components/feedback/Notice/Notice';
import { useT } from '@/i18n/useT';
import styles from './InstallSuggestion.module.css';

/**
 * Over the end of the list, once there is a song to keep: install from the browser sheet, or see the steps where
 * Safari has none. The reminder about copies comes first. `state` replaces the detected one, to draw each case in stories.
 */
export function InstallSuggestion({ songs, state: shown }: { songs: SavedSong[]; state?: InstallState }) {
  const t = useT();
  const install = useInstall();
  const state = shown ?? install.state;
  const { isDue, notNow } = useInstallSuggestion(songs, state);
  const copiesDue = useCopiesReminder(songs).isDue;
  const [steps, setSteps] = useState(false);
  const [installed, setInstalled] = useState(false);
  if (copiesDue || !isDue || installed) return null;
  const start = async () => {
    if (state === 'prompt') {
      if (await install.install()) setInstalled(true);
    } else setSteps(true);
  };
  return (
    <>
      <div className={styles.suggestion}>
        <Notice
          kind="reminder"
          className={styles.notice}
          title={t('install.suggestion.title')}
          actions={
            <>
              <Button appearance="quiet" onClick={notNow}>
                {t('install.notNow')}
              </Button>
              <Button appearance="on-dark" onClick={() => void start()}>
                {t('install.button')}
              </Button>
            </>
          }
        >
          {t('install.suggestion.text')}
        </Notice>
      </div>
      {steps && (state === 'ios' || state === 'mac') && (
        <InstallStepsDialog device={state} onClose={() => setSteps(false)} />
      )}
    </>
  );
}
