import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { ScoreExcerpt } from '@/app/components/score/ScoreExcerpt/ScoreExcerpt';
import { useSongText } from '@/app/pages/songs/useSongText';
import { songPath } from '@/app/routing/paths';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { useT } from '@/i18n/useT';
import type { SavedSong } from '@/logic/project/library';
import { cx } from '@/shared/text/cx';
import styles from './RecentSongs.module.css';

/** Where a sheet lies, by how many places it is to the right of the middle. */
const PLACES = new Map([
  [-2, styles.farLeft],
  [-1, styles.left],
  [0, styles.middle],
  [1, styles.right],
  [2, styles.farRight],
]);
/** How far a finger moves sideways before it counts as a swipe, in pixels. */
const SWIPE = 40;

/** From left to right: the latest in the middle, then one to the right and one to the left in turn. */
export function inARow(songs: SavedSong[]) {
  const left = songs.filter((_, i) => i > 0 && i % 2 === 0).reverse();
  const right = songs.filter((_, i) => i % 2 === 1);
  return [...left, ...songs.slice(0, 1), ...right];
}

/**
 * The songs that were open last, as sheets in a violin case. The latest starts in the middle. Swiping, or the arrows
 * at the sides, bring another one there.
 */
export function RecentSongs({ songs }: { songs: SavedSong[] }) {
  const t = useT();
  const text = useSongText();
  const [chosen, setChosen] = useState<string>();
  const press = useRef<{ x: number; swiped: boolean }>(null);
  const row = inARow(songs);
  const middle = Math.max(
    0,
    row.findIndex(({ id }) => id === (chosen ?? songs[0]?.id)),
  );
  const step = (by: number) => setChosen(row[Math.min(row.length - 1, Math.max(0, middle + by))]?.id);
  return (
    <section
      className={styles.recent}
      aria-labelledby="recent-songs"
      onPointerDown={(event) => {
        press.current = { x: event.clientX, swiped: false };
      }}
      onPointerUp={(event) => {
        if (!press.current) return;
        const moved = event.clientX - press.current.x;
        if (Math.abs(moved) < SWIPE) return;
        press.current.swiped = true;
        // The sheets follow the finger: swiping to the left brings in the one on the right.
        step(moved < 0 ? 1 : -1);
      }}
      onPointerCancel={() => {
        press.current = null;
      }}
      onClickCapture={(event) => {
        // The end of a swipe isn't a press on the sheet under it.
        if (press.current?.swiped) event.preventDefault();
        press.current = null;
      }}
    >
      <h2 id="recent-songs">{t('songs.recent')}</h2>
      <ul>
        {row.map((song, i) => {
          const place = PLACES.get(i - middle);
          const isMiddle = i === middle;
          return (
            place && (
              <li key={song.id} className={cx(styles.sheet, place)}>
                <Link to={songPath(song.id, 'practice')} draggable={false} aria-current={isMiddle || undefined}>
                  <strong translate="no">{song.title}</strong>{' '}
                  <span>{isMiddle ? text.opened(song) : text.place(song)}</span>
                  <ScoreExcerpt score={song.score} lines={4} />
                  {isMiddle && (
                    <span className={styles.play}>
                      <Icon name="play" />
                    </span>
                  )}
                </Link>
              </li>
            )
          );
        })}
      </ul>
      {row.length > 1 && (
        <>
          <button
            type="button"
            className={cx(styles.step, styles.toLeft)}
            aria-label={t('songs.recentLeft')}
            disabled={middle === 0}
            onClick={() => step(-1)}
          >
            <Icon name="left" />
          </button>
          <button
            type="button"
            className={cx(styles.step, styles.toRight)}
            aria-label={t('songs.recentRight')}
            disabled={middle === row.length - 1}
            onClick={() => step(1)}
          >
            <Icon name="right" />
          </button>
        </>
      )}
    </section>
  );
}
