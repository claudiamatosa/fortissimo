import { type Column, type SongSource, sourceOf, type View } from '@/app/pages/songs/arrangeSongs';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { Opener } from '@/design-system/components/navigation/Opener/Opener';
import { useT } from '@/i18n/useT';
import type { SavedSong } from '@/logic/project/library';
import { SMALL_SCREEN, useMediaQuery } from '@/shared/hooks/useMediaQuery';
import styles from './SongFilters.module.css';

const SOURCES: SongSource[] = ['recording', 'sheet', 'written'];
const SORTS: Column[] = ['opened', 'title', 'composer', 'speed', 'length'];

interface SongFiltersProps {
  songs: SavedSong[];
  view: View;
  onChange: (view: Partial<View>) => void;
}

/** Where the songs came from. On phones, also the order, as there are no headings to press. */
export function SongFilters({ songs, view, onChange }: SongFiltersProps) {
  const t = useT();
  const isSmall = useMediaQuery(SMALL_SCREEN);
  const { from, sort } = view;
  const name = from.length ? t('songs.filtersOn', { count: from.length }) : t('songs.filters');
  return (
    <Opener
      name={name}
      button={
        <>
          <Icon name="filter" />
          <span className={styles.name}>{name}</span>
        </>
      }
      buttonClass={styles.button}
      sheetClass={styles.sheet}
    >
      {() => (
        <>
          <div className={styles.heading}>
            <h2>{t('songs.column.source')}</h2>
            {from.length > 0 && (
              <button type="button" onClick={() => onChange({ from: [] })}>
                {t('songs.clear')}
              </button>
            )}
          </div>
          {SOURCES.map((source) => (
            <label key={source} className={styles.source}>
              <input
                type="checkbox"
                checked={from.includes(source)}
                onChange={({ target }) =>
                  onChange({ from: target.checked ? [...from, source] : from.filter((other) => other !== source) })
                }
              />
              {t(`songs.filterBy.${source}`)}
              <span>{songs.filter((song) => sourceOf(song) === source).length}</span>
            </label>
          ))}
          {isSmall && (
            <div className={styles.order}>
              <p aria-hidden="true">{t('songs.sort')}</p>
              <Choice
                label={t('songs.sort')}
                layout="list"
                options={SORTS.map((by) => ({ value: by, label: t(`songs.column.${by}`) }))}
                value={sort.by}
                onChange={(by) => onChange({ sort: { by, down: by === 'opened' } })}
              />
            </div>
          )}
        </>
      )}
    </Opener>
  );
}
