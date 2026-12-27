import { useEffect, useState } from 'react';
import { useServerHost } from '@/app/hooks/useServer';
import { Button } from '@/design-system/components/actions/Button/Button';
import { useT } from '@/i18n/useT';
import { removeModels, storedModelBytes } from '@/logic/engine/models';
import { megabytes } from '@/shared/text/format';

/** The downloaded models are the largest thing the app keeps, so they can be removed. Hidden when there are none. */
export function AudioTools() {
  const t = useT();
  const host = useServerHost();
  const [bytes, setBytes] = useState(0);
  useEffect(() => {
    storedModelBytes().then(setBytes, () => {});
  }, []);
  if (!bytes) return null;
  return (
    <section>
      <h2>{t('tools.title', { size: megabytes(bytes) })}</h2>
      <p>{t(host ? 'tools.serverHint' : 'tools.hint')}</p>
      <Button onClick={() => void removeModels().then(() => setBytes(0))}>{t('tools.remove')}</Button>
    </section>
  );
}
