import { useLayoutEffect, useRef, useState } from 'react';
import { PieceSheet } from '@/app/pages/songs/components/welcome/PieceSheet/PieceSheet';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import { alternating, type Piece } from '@/logic/pieces/catalogue';
import { cx } from '@/shared/text/cx';
import styles from './PieceSheets.module.css';

/** How far the mouse moves sideways before it counts as a drag, in pixels. */
const DRAG = 40;

interface PieceSheetsProps {
  pieces: readonly Piece[];
  /** The piece whose music is being loaded. */
  choosing?: string;
  onChoose: (id: string) => void;
}

/**
 * The pieces that are ready to play, as a row of sheets behind the bar at the end of the first page. The levels take
 * turns, and the row starts in the middle. It scrolls sideways, with a finger, the mouse, the keyboard or the arrows.
 */
export function PieceSheets({ pieces, choosing, onChoose }: PieceSheetsProps) {
  const t = useT();
  const row = useRef<HTMLUListElement>(null);
  const press = useRef<{ x: number; dragged: boolean }>(null);
  /** Where an arrow is taking the row. A press on the way counts from there, or it would stop between two sheets. */
  const goingTo = useRef<number>(null);
  const [ends, setEnds] = useState({ start: false, end: false });
  const inTurn = alternating(pieces);

  const look = () => {
    const { scrollLeft, clientWidth, scrollWidth } = row.current!;
    if (goingTo.current !== null && Math.abs(scrollLeft - goingTo.current) <= 1) goingTo.current = null;
    // A pixel either way, as zoomed pages stop between two pixels.
    const start = scrollLeft <= 1;
    const end = scrollLeft + clientWidth >= scrollWidth - 1;
    setEnds((now) => (now.start === start && now.end === end ? now : { start, end }));
  };
  // Before the first paint, so that the row isn't seen moving.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when it first appears, or the number of sheets changes.
  useLayoutEffect(() => {
    const list = row.current!;
    const middle = list.children[Math.floor(list.children.length / 2)] as HTMLElement | undefined;
    if (middle) list.scrollLeft = middle.offsetLeft + middle.offsetWidth / 2 - list.clientWidth / 2;
    look();
  }, [pieces.length]);

  const step = (by: 1 | -1) => {
    const list = row.current!;
    const stops = ([...list.children] as HTMLElement[]).map(
      (sheet) => sheet.offsetLeft + sheet.offsetWidth / 2 - list.clientWidth / 2,
    );
    const from = goingTo.current ?? list.scrollLeft;
    const nearest = stops.reduce(
      (best, stop, i) => (Math.abs(stop - from) < Math.abs(stops[best] - from) ? i : best),
      0,
    );
    const last = list.scrollWidth - list.clientWidth;
    const left = Math.min(Math.max(stops[nearest + by] ?? from, 0), last);
    goingTo.current = left;
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    list.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' });
  };
  /** The row is moved in another way: by hand, or by the focus coming to a sheet. */
  const forget = () => {
    goingTo.current = null;
  };

  return (
    <section
      className={styles.pieces}
      aria-labelledby="ready-pieces"
      onPointerDown={(event) => {
        press.current = { x: event.clientX, dragged: false };
      }}
      onPointerUp={(event) => {
        if (!press.current) return;
        const moved = event.clientX - press.current.x;
        if (Math.abs(moved) < DRAG) return;
        press.current.dragged = true;
        step(moved < 0 ? 1 : -1);
      }}
      // A finger scrolls the row itself, and then this is no longer a press.
      onPointerCancel={() => {
        press.current = null;
      }}
      onClickCapture={(event) => {
        // The end of a drag isn't a press on the sheet under it.
        if (press.current?.dragged) event.stopPropagation();
        press.current = null;
      }}
    >
      <h2 id="ready-pieces">{t('pieces.start')}</h2>
      <div className={styles.window}>
        {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: only notices that the row moves. The sheets are the buttons. */}
        <ul ref={row} onScroll={look} onWheel={forget} onPointerDown={forget} onFocus={forget}>
          {inTurn.map((piece) => (
            <li key={piece.title}>
              <PieceSheet piece={piece} opening={choosing === piece.id} onChoose={() => onChoose(piece.id)} />
            </li>
          ))}
        </ul>
      </div>
      <button
        type="button"
        className={cx(styles.step, styles.toLeft)}
        aria-label={t('pieces.earlier')}
        disabled={ends.start}
        onClick={() => step(-1)}
      >
        <Icon name="left" />
      </button>
      <button
        type="button"
        className={cx(styles.step, styles.toRight)}
        aria-label={t('pieces.later')}
        disabled={ends.end}
        onClick={() => step(1)}
      >
        <Icon name="right" />
      </button>
      <p className={shared.visuallyHidden} role="status">
        {choosing && t('songs.opening')}
      </p>
    </section>
  );
}
