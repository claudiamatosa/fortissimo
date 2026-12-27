import { useIntl } from 'react-intl';
import { useT } from '@/i18n/useT';
import type { Copy } from '@/logic/project/types';
import { daysAgo } from '@/shared/text/format';

/**
 * What is known about the file of a song: when it was last saved, or that it is behind. In a list of songs, where
 * nothing else says that they are in the browser, a song with no file is "only in this browser".
 */
export function useFileText() {
  const t = useT();
  const intl = useIntl();
  return (copy?: Copy, where: 'status' | 'list' = 'list') => {
    if (!copy) return t(where === 'list' ? 'copy.none' : 'file.none');
    if (copy.changed) return t(where === 'list' ? 'copy.changed' : 'file.behind');
    const days = daysAgo(copy.at);
    if (days <= 0) return t('file.today');
    if (days === 1) return t('file.yesterday');
    return t('file.on', { date: intl.formatDate(copy.at, { day: 'numeric', month: 'long' }) });
  };
}
