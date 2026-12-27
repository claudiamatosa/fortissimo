import { barStart, clickLength, measureAt, meterAt } from '@claudiamatosa/fortissimo-core/score/bars';
import {
  belowNote,
  type DrawnMark,
  isBeside,
  markFrom,
  type PencilMark,
  rowNear,
  type Spot,
  type StaffRow,
  touches,
  wordSize,
  wordsAt,
} from '@claudiamatosa/fortissimo-core/score/marks';
import { isOf, openViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import { PencilMarks } from '@/app/components/score/PencilMarks/PencilMarks';
import type { Pencil } from '@/app/hooks/usePencil';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { cx } from '@/shared/text/cx';
import styles from './PencilSurface.module.css';

const COLOURS = { red: styles.red, blue: styles.blue };
const TOOLS = { draw: undefined, words: styles.typing, rub: styles.rubbing };

interface PencilSurfaceProps {
  pencil: Pencil;
  rows: StaffRow[];
  /** Marks that are on the music that is shown. */
  drawn: { mark: PencilMark; drawn: DrawnMark }[];
}

/** Lines that begin this soon after the last one can belong to the same mark, in milliseconds. */
const SOON = 1200;
/** How close to a mark rubs it out, in pixels. */
const REACH = { mouse: 8, touch: 16, pen: 10 };

/** Lies over the music while the pencil is on, so that pressing writes and doesn't choose notes. */
export function PencilSurface({ pencil, rows, drawn }: PencilSurfaceProps) {
  const t = useT();
  const { score, marks } = useOpenProject();
  const { changeMarks } = useProjectStore();
  const { tool, colour } = pencil;
  const surface = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<Spot[]>();
  const [typing, setTyping] = useState<Spot>();
  /** What the keyboard is at: a note to write below, or a mark to rub out. */
  const [note, setNote] = useState<number>();
  const [chosen, setChosen] = useState<number>();
  /** Fingers on the surface, and whether they are scrolling until all of them are lifted. */
  const fingers = useRef(new Map<number, Spot>());
  const scrolling = useRef(false);
  const hasStylus = useRef(false);
  /** What was just drawn, to add more lines to. */
  const last = useRef<{ lines: Spot[][]; rows: StaffRow[]; ended: number; began: number; count: number }>(undefined);
  /** Leaving the words also happens when they are saved or given up, which must not save them again. */
  const isTyping = useRef(false);
  const rubbed = useRef(new Set<number>());

  useEffect(() => surface.current!.focus({ preventScroll: true }), []);

  const place = (at: number) => {
    const measure = measureAt(score, at);
    const beat = Math.floor((at - barStart(score, measure)) / clickLength(meterAt(score, measure))) + 1;
    return t('panel.place', { measure: measure + 1, beat });
  };
  const spotOf = (event: PointerEvent): Spot => {
    const origin = surface.current!.getBoundingClientRect();
    return { x: event.clientX - origin.left, y: event.clientY - origin.top };
  };

  const keep = (points: Spot[], ended: number) => {
    const before = last.current;
    const row = rowNear(rows, points[0].y);
    const isSame =
      before &&
      row &&
      before.rows === rows &&
      before.count === marks.length &&
      marks.at(-1)?.colour === colour &&
      before.began - before.ended < SOON &&
      isBeside(before.lines, points, row);
    const lines = isSame ? [...before.lines, points] : [points];
    const mark = markFrom(lines, rows, colour);
    if (!mark) return;
    changeMarks([...(isSame ? marks.slice(0, -1) : marks), mark], isSame);
    last.current = { lines, rows, ended, began: ended, count: isSame ? marks.length : marks.length + 1 };
  };
  const rub = (spot: Spot, kind: string) => {
    const found = drawn.find(
      (d) => !rubbed.current.has(d.mark.id) && touches(d.drawn, spot, REACH[kind as 'mouse'] ?? REACH.mouse),
    );
    if (!found) return;
    rubbed.current.add(found.mark.id);
    // Without those just before it too, which may still be there until the next time this is drawn.
    changeMarks(marks.filter((m) => !rubbed.current.has(m.id)));
  };

  const onPointerDown = (event: PointerEvent) => {
    event.stopPropagation();
    if (event.button !== 0) return;
    const isFinger = event.pointerType === 'touch';
    if (event.pointerType === 'pen') hasStylus.current = true;
    if (isFinger) {
      fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (hasStylus.current || fingers.current.size > 1) {
        scrolling.current = true;
        return setLine(undefined);
      }
    }
    surface.current!.setPointerCapture?.(event.pointerId);
    rubbed.current.clear();
    if (tool === 'rub') return rub(spotOf(event), event.pointerType);
    if (tool === 'words') return;
    if (last.current) last.current.began = event.timeStamp;
    setLine([spotOf(event)]);
  };

  const onPointerMove = (event: PointerEvent) => {
    event.stopPropagation();
    const finger = fingers.current.get(event.pointerId);
    if (finger && scrolling.current) {
      const viewport = surface.current!.closest('[data-score-viewport]');
      const share = fingers.current.size;
      viewport?.scrollBy((finger.x - event.clientX) / share, (finger.y - event.clientY) / share);
      fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      return;
    }
    if (tool === 'rub') {
      if (event.buttons) rub(spotOf(event), event.pointerType);
      return;
    }
    if (line) setLine([...line, spotOf(event)]);
  };

  const onPointerUp = (event: PointerEvent) => {
    event.stopPropagation();
    fingers.current.delete(event.pointerId);
    if (scrolling.current) {
      scrolling.current = fingers.current.size > 0;
      return;
    }
    if (tool === 'words' && event.type === 'pointerup') startTyping(spotOf(event));
    if (line && event.type === 'pointerup') keep(line, event.timeStamp);
    setLine(undefined);
  };

  /** Goes through a list with the arrow keys, from its beginning. */
  const next = (list: number[], now: number | undefined, by: number) => {
    const at = now === undefined ? -1 : list.indexOf(now);
    return list[at < 0 ? (by > 0 ? 0 : list.length - 1) : Math.max(0, Math.min(list.length - 1, at + by))];
  };
  /** The arrow keys go along the open violin. */
  const open = rows.filter(isOf(openViolin(score)));
  const rowOf = (at: number) => open.find((row) => row.start <= at && at < row.end);
  const show = (at: number) => {
    const row = rowOf(at);
    const viewport = surface.current!.closest('[data-score-viewport]');
    if (!row || !viewport) return;
    const top = surface.current!.getBoundingClientRect().top + row.top;
    const frame = viewport.getBoundingClientRect();
    if (top < frame.top || top + 10 * row.gap > frame.bottom)
      viewport.scrollBy({ top: top - frame.top - frame.height / 3 });
  };
  const startOf = (mark: PencilMark) => (mark.kind === 'over' ? mark.lines[0][0][0] : mark.at);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (event.key === 'Escape') pencil.close();
    else if (by && tool === 'rub') {
      const ordered = [...drawn].sort((a, b) => startOf(a.mark) - startOf(b.mark)).map((d) => d.mark.id);
      const id = next(ordered, chosen, by);
      setChosen(id);
      const found = marks.find((m) => m.id === id);
      if (found) show(startOf(found));
    } else if (by) {
      const at = next(
        open.flatMap((row) => row.notes.map((n) => n.start)),
        note,
        by,
      );
      setNote(at);
      if (at !== undefined) show(at);
    } else if (event.key === 'Enter' && tool !== 'rub' && note !== undefined) {
      const row = rowOf(note);
      if (row) startTyping(belowNote(row, note));
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && tool === 'rub' && chosen !== undefined) {
      changeMarks(marks.filter((m) => m.id !== chosen));
      setChosen(undefined);
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const startTyping = (spot: Spot) => {
    isTyping.current = true;
    setTyping(spot);
  };
  const giveUp = () => {
    isTyping.current = false;
    setTyping(undefined);
  };
  const finish = (text: string) => {
    if (!typing || !isTyping.current) return;
    giveUp();
    const mark = text.trim() && wordsAt(typing, text.trim(), rows, colour);
    if (mark) changeMarks([...marks, mark]);
  };
  const onTypingKey = (event: KeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation();
    if (event.key === 'Enter') finish(event.currentTarget.value);
    else if (event.key === 'Escape') giveUp();
    else return;
    event.preventDefault();
    surface.current!.focus({ preventScroll: true });
  };

  const chosenMark = tool === 'rub' ? marks.find((m) => m.id === chosen) : undefined;
  const said = () => {
    if (tool !== 'rub') return note !== undefined && place(note);
    if (!drawn.length) return t('pencil.none');
    if (!chosenMark) return undefined;
    const where = place(startOf(chosenMark));
    if (chosenMark.kind === 'words') return t('pencil.typed', { text: chosenMark.text, place: where });
    return t('pencil.drawn', { colour: chosenMark.colour, place: where });
  };
  const row = note === undefined ? undefined : rowOf(note);
  const typingRow = typing && rowNear(rows, typing.y);
  const gap = rows[0]?.gap ?? 10;
  return (
    <>
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: an application handles its own input. */}
      <div
        ref={surface}
        className={cx(styles.surface, TOOLS[tool])}
        role="application"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys work on the music itself.
        tabIndex={0}
        aria-label={t(tool === 'rub' ? 'pencil.rubbing' : 'pencil.write')}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        {tool !== 'rub' && row && (
          <span
            className={styles.note}
            style={{ left: belowNote(row, note!).x, top: row.top - gap, width: 3 * gap, height: 6 * gap }}
          />
        )}
      </div>
      {line && <PencilMarks marks={[{ mark: { id: 0, colour }, drawn: { lines: [line], width: 0.24 * gap } }]} />}
      {chosenMark && <PencilMarks marks={drawn.filter((d) => d.mark === chosenMark)} chosen={chosen} />}
      {typing && typingRow && (
        <input
          className={cx(styles.words, COLOURS[colour])}
          style={{ left: typing.x, top: typing.y, fontSize: wordSize(typingRow) }}
          aria-label={t('pencil.type')}
          maxLength={100}
          // biome-ignore lint/a11y/noAutofocus: someone just asked to type here.
          autoFocus
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={onTypingKey}
          onBlur={(event) => finish(event.currentTarget.value)}
        />
      )}
      <p className={shared.visuallyHidden} aria-live="polite">
        {said()}
      </p>
    </>
  );
}
