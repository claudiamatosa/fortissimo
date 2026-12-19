import { useEffect, useState } from 'react';
import { removeModels, storedModelBytes } from '@/core/engine/models';
import { Button } from '@/design-system/components/actions/Button/Button';
import { useT } from '@/i18n/useT';
import { megabytes } from '@/shared/text/format';

/** The downloaded models are the largest thing the app keeps, so they can be removed. Hidden when there are none. */
export function AudioTools() {
  const t = useT();
  const [bytes, setBytes] = useState(0);
  useEffect(() => {
    storedModelBytes().then(setBytes, () => {});
  }, []);
  if (!bytes) return null;
  return (
    <section>
      <h2>{t('tools.title', { size: megabytes(bytes) })}</h2>
      <p>{t('tools.hint')}</p>
      <Button onClick={() => void removeModels().then(() => setBytes(0))}>{t('tools.remove')}</Button>
    </section>
  );
}
