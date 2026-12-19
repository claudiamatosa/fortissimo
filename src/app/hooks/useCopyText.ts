import { useIntl } from 'react-intl';
import type { Copy } from '@/core/project/types';
import { useT } from '@/i18n/useT';
import { daysAgo } from '@/shared/text/format';

/** Says whether a song is only in this browser, or when it was last saved to a computer. */
export function useCopyText() {
  const t = useT();
  const intl = useIntl();
  return (copy?: Copy) => {
    if (!copy) return t('save.saved');
    if (copy.changed) return t('copy.changed');
    const days = daysAgo(copy.at);
    if (days <= 0) return t('copy.today');
    if (days === 1) return t('copy.yesterday');
    return t('copy.on', { date: intl.formatDate(copy.at, { day: 'numeric', month: 'long' }) });
  };
}
