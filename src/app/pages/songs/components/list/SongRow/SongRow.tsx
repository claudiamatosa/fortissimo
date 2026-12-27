import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useReturnFocus } from '@/app/hooks/useReturnFocus';
import { SongEditButtons } from '@/app/pages/songs/components/list/SongEditButtons/SongEditButtons';
import { SongMenu } from '@/app/pages/songs/components/list/SongMenu/SongMenu';
import { useSongText } from '@/app/pages/songs/useSongText';
import { songPath } from '@/app/routing/paths';
import { TextField } from '@/design-system/components/forms/TextField/TextField';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { useT } from '@/i18n/useT';
import type { SavedSong } from '@/logic/project/library';
import { useProjectStore } from '@/logic/project/projectStore';
import { cx } from '@/shared/text/cx';
import styles from './SongRow.module.css';

/** The keyboard goes to the name, with all of it selected, ready to replace. */
const startTyping = (input: HTMLInputElement | null) => {
  input?.focus();
  input?.select();
};

/** The words in the row that can be too long for their line: the name and the composer. */
const cuttable = (row: Element | null) => [...(row?.querySelectorAll<HTMLElement>('[data-cut]') ?? [])];

/** Whether the name or the composer is too long for its line, so only some of it shows. */
const isCut = (row: Element | null) => cuttable(row).some((text) => text.scrollWidth > text.clientWidth);

/** Whether a tap is on the name or the composer, rather than on the play button or the rest of the row. */
const isOnWords = (row: Element | null, x: number, y: number) =>
  cuttable(row).some((text) => {
    const box = text.getBoundingClientRect();
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  });

/** A song in the list. On phones it is two lines, without the details that don't fit. The play button opens it, as the whole row does. The name and the
 * composer are edited where they are. */
export function SongRow({ song }: { song: SavedSong }) {
  const { editSong } = useProjectStore();
  const [editing, setEditing] = useState(false);
  const [whole, setWhole] = useState(false);
  const tapped = useRef(false);
  // Hidden with Escape, until the pointer leaves.
  const dismissed = useRef(false);
  const row = useRef<HTMLTableRowElement>(null);
  // A tap anywhere else hides it again.
  useEffect(() => {
    if (!whole) return;
    const hide = (event: PointerEvent) => {
      if (!(event.target instanceof Node && row.current?.contains(event.target))) setWhole(false);
    };
    document.addEventListener('pointerdown', hide);
    return () => document.removeEventListener('pointerdown', hide);
  }, [whole]);
  const menuButton = useReturnFocus(editing);
  const t = useT();
  const text = useSongText();
  const form = useId();
  const { id, title, composer, link } = song;

  const play = (
    <span className={styles.play}>
      <Icon name="play" />
    </span>
  );
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const typed = new FormData(event.currentTarget);
    const read = (field: string) => String(typed.get(field) ?? '').trim();
    // A song always keeps some name.
    const next = { title: read('title') || title, composer: read('composer') || undefined };
    setEditing(false);
    if (next.title !== title || next.composer !== composer) void editSong(id, { ...next, link });
  };
  const field = {
    form,
    inline: true,
    maxLength: 200,
    autoComplete: 'off',
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === 'Escape') setEditing(false);
    },
  } as const;

  return (
    <tr ref={row} className={cx(styles.row, editing && styles.editing)} data-song={id}>
      <th className={styles.title} scope="row" translate="no">
        {editing ? (
          <div>
            {play}
            <TextField
              {...field}
              ref={startTyping}
              className={styles.name}
              name="title"
              label={t('songs.name')}
              defaultValue={title}
            />
          </div>
        ) : (
          <Link
            to={songPath(id, 'practice')}
            className={styles.open}
            onPointerDown={(event) => {
              tapped.current = event.pointerType !== 'mouse';
            }}
            // On a move as well as on entering, for a row that appears under a pointer that is already there.
            onPointerMove={(event) => {
              if (event.pointerType === 'mouse' && !whole && !dismissed.current) setWhole(isCut(row.current));
            }}
            onPointerLeave={(event) => {
              if (event.pointerType !== 'mouse') return;
              dismissed.current = false;
              setWhole(false);
            }}
            onFocus={(event) => {
              // A tap focuses the link too, and decides for itself on the click.
              if (!tapped.current && event.currentTarget.matches(':focus-visible')) setWhole(isCut(row.current));
            }}
            onBlur={() => {
              tapped.current = false;
              setWhole(false);
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              dismissed.current = true;
              setWhole(false);
            }}
            onClick={(event) => {
              // On a touch screen, the first tap on a cut name or composer shows all of both. The play button and the rest of the
              // row open the song.
              if (
                tapped.current &&
                !whole &&
                isCut(row.current) &&
                isOnWords(row.current, event.clientX, event.clientY)
              ) {
                event.preventDefault();
                setWhole(true);
              }
            }}
          >
            {play}
            {/* On one line, cut short where there is no room. */}
            <span className={styles.cut} data-cut>
              {title}
            </span>
            {/* Then all of the name and the composer show below, on hover, on focus and on a tap. Screen readers already read
             them whole. */}
            {whole && (
              <span className={styles.whole} aria-hidden="true" data-testid="whole-title">
                {title}
                {composer && <span className={styles.wholeComposer}>{composer}</span>}
              </span>
            )}
          </Link>
        )}
      </th>
      <td className={styles.composer} translate="no">
        {editing ? (
          <TextField {...field} name="composer" label={t('songs.column.composer')} defaultValue={composer} />
        ) : (
          <span className={styles.cut} data-cut>
            {composer}
          </span>
        )}
      </td>
      <td className={styles.extra}>{text.source(song)}</td>
      <td className={styles.extra}>{text.key(song)}</td>
      <td className={styles.speed}>{text.speed(song)}</td>
      <td className={cx(styles.extra, styles.length)}>{text.length(song)}</td>
      <td className={styles.opened}>{text.opened(song)}</td>
      <td className={styles.menu}>
        {editing ? (
          <form id={form} onSubmit={save}>
            <SongEditButtons form={form} onCancel={() => setEditing(false)} />
          </form>
        ) : (
          <SongMenu song={song} buttonRef={menuButton} onEdit={() => setEditing(true)} />
        )}
      </td>
    </tr>
  );
}
