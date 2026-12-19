import type { Column, View } from '@/app/pages/songs/arrangeSongs';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { useT } from '@/i18n/useT';
import { cx } from '@/shared/text/cx';
import styles from './SortHeading.module.css';

interface SortHeadingProps {
  column: Column;
  sort: View['sort'];
  onSort: (sort: View['sort']) => void;
  className?: string;
}

/** A column heading that sorts the list, with two arrows until it does. Pressing it again turns the order around. */
export function SortHeading({ column, sort, onSort, className }: SortHeadingProps) {
  const t = useT();
  const isOwn = sort.by === column;
  return (
    <th
      scope="col"
      className={cx(styles.heading, isOwn && styles.sorted, className)}
      aria-sort={isOwn ? (sort.down ? 'descending' : 'ascending') : undefined}
    >
      <button
        type="button"
        // The latest first is what people want of dates. Everything else starts at the beginning.
        onClick={() => onSort({ by: column, down: isOwn ? !sort.down : column === 'opened' })}
      >
        {t(`songs.column.${column}`)}
        {/* Every heading shows that it sorts: two arrows until it does, then the way it goes. */}
        <Icon name={isOwn ? (sort.down ? 'down' : 'up') : 'sort'} />
      </button>
    </th>
  );
}
