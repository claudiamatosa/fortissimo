import { useEffect, useState } from 'react';
import { Button } from '@/design-system/components/actions/Button/Button';
import { useT } from '@/i18n/useT';
import { lookForUpdate, openUpdate, type UpdateCheck } from '@/logic/offline/updates';

const WORDS = {
  checking: 'updates.checking',
  ready: 'updates.ready',
  latest: 'updates.latest',
  offline: 'updates.offline',
  failed: 'updates.failed',
} as const;

/**
 * Shows whether there is a new version, which is looked for as soon as this is on the screen. New versions are used the
 * next time the app opens, and Update opens the page again in one at once.
 */
export function AppUpdates() {
  const t = useT();
  const [found, setFound] = useState<UpdateCheck | 'checking'>('checking');
  useEffect(() => {
    let isGone = false;
    const look = async () => {
      const update = await lookForUpdate();
      if (!isGone) setFound(update);
    };
    void look();
    window.addEventListener('online', look);
    return () => {
      isGone = true;
      window.removeEventListener('online', look);
    };
  }, []);
  return (
    <section>
      <h2>{t('updates.title')}</h2>
      <p role="status">{t(WORDS[found])}</p>
      {found === 'ready' && <Button onClick={openUpdate}>{t('updates.update')}</Button>}
    </section>
  );
}
