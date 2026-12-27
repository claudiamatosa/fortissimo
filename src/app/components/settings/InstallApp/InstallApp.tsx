import { InstallSteps } from '@/app/components/settings/InstallSteps/InstallSteps';
import { useInstall } from '@/app/hooks/useInstall';
import { Button } from '@/design-system/components/actions/Button/Button';
import { useT } from '@/i18n/useT';
import type { InstallState } from '@/logic/install/installState';

/**
 * The Install section of Settings. Where the browser has an install sheet there is a button for it, in Safari the
 * steps are shown, and once installed a line shows that it is. Nothing is shown where installing isn't possible. `state`
 * replaces the detected one, to draw each case in stories.
 */
export function InstallApp({ state: shown }: { state?: InstallState }) {
  const t = useT();
  const install = useInstall();
  const state = shown ?? install.state;
  if (state === 'unavailable') return null;
  return (
    <section>
      <h2>{t('install.title')}</h2>
      {state === 'installed' ? (
        <p>{t('install.installed')}</p>
      ) : (
        <>
          <p>{t('install.hint')}</p>
          {state === 'prompt' ? (
            <Button onClick={() => void install.install()}>{t('install.button')}</Button>
          ) : (
            <InstallSteps device={state} />
          )}
        </>
      )}
    </section>
  );
}
