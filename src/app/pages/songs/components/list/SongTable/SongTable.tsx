import type { Column, View } from '@/app/pages/songs/arrangeSongs';
import { SongRow } from '@/app/pages/songs/components/list/SongRow/SongRow';
import { SortHeading } from '@/app/pages/songs/components/list/SortHeading/SortHeading';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import type { SavedSong } from '@/logic/project/library';
import { cx } from '@/shared/text/cx';
import styles from './SongTable.module.css';

const COLUMNS: { column: Column; className?: string }[] = [
  { column: 'title', className: styles.title },
  { column: 'composer', className: styles.composer },
  { column: 'source', className: cx(styles.extra, styles.source) },
  { column: 'key', className: cx(styles.extra, styles.key) },
  { column: 'speed', className: styles.speed },
  { column: 'length', className: cx(styles.extra, styles.length) },
  { column: 'opened' },
];

interface SongTableProps {
  songs: SavedSong[];
  sort: View['sort'];
  onSort: (sort: View['sort']) => void;
}

/** Every song, with details to find the right one by. The headings sort, and stay in view. */
export function SongTable({ songs, sort, onSort }: SongTableProps) {
  const t = useT();
  return (
    <table className={styles.table}>
      <caption className={shared.visuallyHidden}>{t('songs.title')}</caption>
      <thead>
        <tr>
          {COLUMNS.map(({ column, className }) => (
            <SortHeading key={column} column={column} sort={sort} onSort={onSort} className={className} />
          ))}
          <th scope="col" className={styles.menu}>
            <span className={shared.visuallyHidden}>{t('songs.column.more')}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {songs.map((song) => (
          <SongRow key={song.id} song={song} />
        ))}
      </tbody>
    </table>
  );
}
