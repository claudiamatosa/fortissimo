import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { useT } from '@/i18n/useT';
import { isLink } from '@/logic/project/link';
import { cx } from '@/shared/text/cx';
import styles from './OriginalLink.module.css';

/**
 * Opens the page the music came from, in a new tab, at the top right of the sheet. Nothing is shown without a link.
 * Where the heading is narrow, only the icon shows, with the same name for screen readers.
 */
export function OriginalLink({ link, className }: { link?: string; className?: string }) {
  const t = useT();
  // Checked again here, as it becomes an address that can be opened.
  if (!isLink(link)) return null;
  return (
    <a
      className={cx(styles.original, className)}
      href={link}
      target="_blank"
      // The other site learns nothing about this page, and can't reach back into it.
      rel="noopener noreferrer"
      title={t('original.view')}
    >
      <Icon name="original" />
      <span className={styles.words}>{t('original.view')}</span>
    </a>
  );
}
