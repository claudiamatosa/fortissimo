import { useEffect, useRef, useState } from 'react';
import { useInstall } from '@/app/hooks/useInstall';
import { InstallStepsDialog } from '@/app/pages/songs/components/storage/InstallStepsDialog/InstallStepsDialog';
import { useCopiesReminder } from '@/app/pages/songs/useCopiesReminder';
import { useInstallSuggestion } from '@/app/pages/songs/useInstallSuggestion';
import { Button } from '@/design-system/components/actions/Button/Button';
import { Notice } from '@/design-system/components/feedback/Notice/Notice';
import { useT } from '@/i18n/useT';
import type { InstallState } from '@/logic/install/installState';
import type { SavedSong } from '@/logic/project/library';
import { cx } from '@/shared/text/cx';
import styles from './InstallSuggestion.module.css';

/** Whether the notice has appeared since the page loaded: it wiggles only the first time. */
let appeared = false;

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
  const shows = isDue && !copiesDue;
  // Decided once, as the notice first shows, so that it doesn't stop halfway when the page draws again.
  const wiggles = useRef<boolean>(undefined);
  if (shows && wiggles.current === undefined) wiggles.current = !appeared;
  useEffect(() => {
    if (shows) appeared = true;
  }, [shows]);
  if (!shows) return null;
  // The browser sheet is used once, after which the state is no longer `prompt` and the notice goes.
  const start = () => (state === 'prompt' ? void install.install() : setSteps(true));
  return (
    <>
      <div className={styles.suggestion}>
        <Notice
          kind="reminder"
          className={cx(styles.notice, wiggles.current && styles.wiggle)}
          title={t('install.suggestion.title')}
          actions={
            <>
              <Button appearance="quiet" onClick={notNow}>
                {t('install.notNow')}
              </Button>
              <Button appearance="on-dark" onClick={start}>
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
