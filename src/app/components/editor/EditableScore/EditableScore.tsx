import { beatAt } from '@claudiamatosa/fortissimo-core/score/bars';
import { endOf } from '@claudiamatosa/fortissimo-core/score/items';
import { keyAtTick } from '@claudiamatosa/fortissimo-core/score/movements';
import type { Section } from '@claudiamatosa/fortissimo-core/score/section';
import { shiftPitch, staffPlace } from '@claudiamatosa/fortissimo-core/score/spelling';
import { STRINGS } from '@claudiamatosa/fortissimo-core/score/strings';
import type { Finger, Score, Span, Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { openViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import { MIDDLE_LINE } from '@claudiamatosa/fortissimo-core/score/write';
import { type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { EndingMark } from '@/app/components/editor/EndingMark/EndingMark';
import { LENGTHS } from '@/app/components/editor/lengths';
import { ScoreDraft } from '@/app/components/editor/ScoreDraft/ScoreDraft';
import { SpanHandle } from '@/app/components/editor/SpanHandle/SpanHandle';
import { type ScoreEditor, stepFor } from '@/app/components/editor/useScoreEditor';
import { VoiceLines } from '@/app/components/editor/VoiceLines/VoiceLines';
import { BeatMarker } from '@/app/components/playback/BeatMarker/BeatMarker';
import { SectionMarks } from '@/app/components/playback/SectionMarks/SectionMarks';
import { SectionPegs } from '@/app/components/playback/SectionPegs/SectionPegs';
import { MovementHeadings } from '@/app/components/score/MovementHeadings/MovementHeadings';
import { PencilLayer } from '@/app/components/score/PencilLayer/PencilLayer';
import {
  anchorAt,
  anchorsOfBoth,
  isOnOther,
  measureAt,
  measureOf,
  type Point,
  placeAt,
  positionAt,
} from '@/app/components/score/ScoreView/geometry';
import { highlight, keepInView } from '@/app/components/score/ScoreView/highlight';
import { useAnchors } from '@/app/components/score/ScoreView/useAnchors';
import { type DrawnItem, useDrawnScore } from '@/app/components/score/ScoreView/useDrawnScore';
import scoreStyles from '@/app/components/score/score.module.css';
import { ViolinNames } from '@/app/components/score/ViolinNames/ViolinNames';
import { useItemText } from '@/app/hooks/useItemText';
import type { Pencil } from '@/app/hooks/usePencil';
import type { Violins } from '@/app/hooks/useViolins';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import type { VoicePoint } from '@/logic/recording/voice';
import { cx } from '@/shared/text/cx';
import styles from './EditableScore.module.css';

interface EditableScoreProps {
  editor: ScoreEditor;
  zoom: number;
  /** Written position being played, in sixteenths. */
  playing?: number;
  /** Mark the beat being played. */
  beatMarker?: boolean;
  /** The part that repeats, in ticks. */
  marked?: { from: number; to: number };
  /** Changes that part, when its pegs are dragged. */
  onSection?: (section: Section) => void;
  /** Has the keyboard from the start, to write at once. */
  focused?: boolean;
  /** What is being recorded, in place of the song. Nothing can be changed by hand until it is written. */
  preview?: { score: Score; musicXml: string };
  /** What was sung, to draw over the notes of each violin. */
  voice?: Record<Violin, VoicePoint[][]>;
  /** In a song with two, pressing the staff of the other one opens it. */
  violins?: Violins;
  /** Where other endings begin, and which one this is. */
  ending?: { at: number; name: string };
  /** To write on the music. */
  pencil?: Pencil;
}

/** A press that may turn into a drag. */
interface Press {
  from: Point;
  /** What was pressed, if anything. */
  start?: number;
  canDrag: boolean;
  moved: boolean;
}

interface Drag {
  by: Point;
  steps: number;
  start: number;
}

/** Movement smaller than this is a click, in pixels. */
const STILL = 4;
/** Sideways movement before a drag also changes the time, so small slips only change the pitch. */
const SIDEWAYS = 14;

/** The score, where notes can be chosen, dragged and placed with a pointer or the keyboard. */
export function EditableScore({
  editor,
  zoom,
  playing,
  beatMarker = true,
  marked,
  onSection,
  preview,
  voice,
  violins,
  ending,
  pencil,
  focused,
}: EditableScoreProps) {
  const t = useT();
  const text = useItemText();
  const { project, ...song } = useOpenProject();
  const { score, musicXml } = preview ?? song;
  const isLocked = Boolean(preview);
  const open = openViolin(score);
  const { host, drawn, beside, both, headings } = useDrawnScore(musicXml, { zoom, everyBar: true, violin: open });
  const { item, note, draft } = editor;
  const canvas = useRef<HTMLDivElement>(null);
  const press = useRef<Press>(undefined);
  const [drag, setDrag] = useState<Drag>();
  const anchors = useAnchors(drawn, canvas);
  const besideAnchors = useAnchors(beside, canvas);
  const beats = useMemo(() => anchorsOfBoth(both, anchors, besideAnchors), [both, anchors, besideAnchors]);

  const selectedStart = item?.start;
  const selectedEnd = item && endOf(item);
  useEffect(() => {
    if (selectedStart === undefined || selectedEnd === undefined) return;
    const chosen = drawn.items.filter((i) => i.start >= selectedStart && i.start < selectedEnd);
    const clear = chosen.map(({ element }) => highlight(element, 'selected'));
    const line = chosen[0] && measureOf(drawn, chosen[0].start);
    if (line) keepInView(chosen[0].element, canvas.current!, line);
    return () => {
      for (const undo of clear) undo();
    };
  }, [drawn, selectedStart, selectedEnd]);

  const isSounding = (i: DrawnItem) => playing !== undefined && !i.isRest && i.start <= playing && playing < i.end;
  const sounding = drawn.items.find(isSounding);
  const soundingBeside = beside.items.find(isSounding);
  useEffect(() => {
    const first = sounding ?? soundingBeside;
    if (!first) return;
    const clear = [sounding, soundingBeside].map((i) => i && highlight(i.element, 'current'));
    const line = measureOf({ measures: both }, first.start);
    if (line) keepInView(first.element, canvas.current!, line);
    return () => {
      for (const undo of clear) undo?.();
    };
  }, [sounding, soundingBeside, both]);

  // While recording, the measure has no notes yet, but the line it is on has to be seen.
  const recorded = isLocked && playing !== undefined ? drawn.measures.findLast((m) => m.start <= playing) : undefined;
  useEffect(() => {
    const first = recorded && drawn.items.find((i) => i.start >= recorded.start);
    if (first) keepInView(first.element, canvas.current!, recorded);
  }, [recorded, drawn]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the page opens.
  useEffect(() => {
    if (focused) canvas.current!.focus({ preventScroll: true });
  }, []);

  // The drawing follows a drag. The score itself only changes when it ends.
  useEffect(() => {
    if (!drag || selectedStart === undefined || selectedEnd === undefined) return;
    const items = drawn.items.filter((i) => i.start >= selectedStart && i.start < selectedEnd);
    const scale = items[0]?.element.getScreenCTM()?.a || 1;
    // With the box behind each one.
    const moving = items.flatMap(({ element }) => [element, element.previousElementSibling as SVGElement]);
    for (const element of moving) element.style.transform = `translate(${drag.by.x / scale}px, ${drag.by.y / scale}px)`;
    return () => {
      for (const element of moving) element.style.transform = '';
    };
  }, [drag, drawn, selectedStart, selectedEnd]);

  const pointOf = (event: PointerEvent): Point => {
    const origin = canvas.current!.getBoundingClientRect();
    return { x: event.clientX - origin.left, y: event.clientY - origin.top };
  };
  const aimDraft = (point: Point, staff = drawn, places = anchors) => {
    const measure = measureAt(staff, point);
    if (!draft || !measure) return;
    const step = stepFor({ start: 0, length: draft.length });
    editor.moveDraft({ start: positionAt(measure, places, point.x, step), place: placeAt(measure, point.y) });
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || isLocked) return;
    const from = pointOf(event);
    const isOther = violins !== undefined && isOnOther(drawn, beside, from);
    const [staff, places] = isOther ? [beside, besideAnchors] : [drawn, anchors];
    if (isOther) violins.goToOther();
    if (draft) {
      press.current = { from, canDrag: false, moved: false };
      return aimDraft(from, staff, places);
    }
    const measure = measureAt(staff, from);
    const start = measure && anchorAt(measure, places, from.x)?.start;
    const isSelected =
      !isOther && start !== undefined && selectedStart !== undefined && start >= selectedStart && start < selectedEnd!;
    // A finger on the score usually means scrolling, so touch drags only what is already selected.
    const canDrag = start !== undefined && (isSelected || event.pointerType !== 'touch');
    if (canDrag && !isSelected) editor.select(start);
    press.current = { from, start, canDrag, moved: false };
  };

  const onPointerMove = (event: PointerEvent) => {
    const point = pointOf(event);
    // Over the other staff it stays where it is, until that one is opened.
    if (draft) return isOnOther(drawn, beside, point) ? undefined : aimDraft(point);
    const { current } = press;
    if (!current) return;
    const by = { x: point.x - current.from.x, y: point.y - current.from.y };
    if (!current.moved) {
      if (Math.hypot(by.x, by.y) < STILL) return;
      current.moved = true;
      if (current.canDrag) canvas.current!.setPointerCapture?.(event.pointerId);
    }
    const measure = measureAt(drawn, point) ?? measureAt(drawn, current.from);
    if (!current.canDrag || !item || !measure) return;
    const isSideways = Math.abs(by.x) > SIDEWAYS;
    setDrag({
      by: { x: isSideways ? by.x : 0, y: note ? by.y : 0 },
      steps: note ? Math.round((-2 * by.y) / measure.gap) : 0,
      start: isSideways
        ? positionAt(measure, anchors, point.x, stepFor({ start: 0, length: item.length }))
        : item.start,
    });
  };

  const onPointerUp = () => {
    const { current } = press;
    press.current = undefined;
    setDrag(undefined);
    if (!current) return;
    if (draft) return editor.addDraft();
    if (drag) return editor.move(drag.steps, drag.start);
    if (!current.moved) editor.select(current.start);
  };

  const cancel = () => {
    press.current = undefined;
    setDrag(undefined);
  };

  /** 1 to 5 choose a length, in the order of the tools, and 0 writes a rest. With Shift, 0 to 4 choose a finger. */
  const pressDigit = (event: KeyboardEvent) => {
    // By the key, as Shift changes what it types.
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(event.code)?.[1];
    if (digit === undefined || event.altKey) return false;
    if (digit === '0' && draft && !event.shiftKey) {
      editor.writeNext();
      return true;
    }
    const length = LENGTHS[Number(digit) - 1]?.[0];
    if (event.shiftKey) {
      if (!note || Number(digit) > 4) return false;
      editor.setFinger(Number(digit) as Finger);
    } else if (length && !editor.tuplet) editor.setLength(length);
    else return false;
    return true;
  };

  /** While writing: letters and other keys for the next note, and for the one just written. */
  const pressWriting = (event: KeyboardEvent) => {
    if (event.altKey) return false;
    const letter = event.key.length === 1 ? 'CDEFGAB'.indexOf(event.key.toUpperCase()) : -1;
    if (letter >= 0) editor.writeNext(letter);
    else if (event.key === '.') editor.toggleDot();
    else if (event.key === 'Backspace') editor.back();
    // The same key as plus, without Shift.
    else if (event.key === '+' || event.key === '=') editor.bendLast(1);
    else if (event.key === '-') editor.bendLast(-1);
    else return false;
    return true;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const sideways = { ArrowLeft: -1, ArrowRight: 1 }[event.key] as 1 | -1 | undefined;
    const upwards = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (event.metaKey || event.ctrlKey || isLocked) return;
    if (pressDigit(event)) return event.preventDefault();
    const string = STRINGS.find((s) => s === event.key.toUpperCase());
    if (string && note && !draft && !event.altKey) {
      editor.setString(string);
      return event.preventDefault();
    }
    if (draft && pressWriting(event)) return event.preventDefault();
    if (draft) {
      if (upwards && editor.canChangeLast) editor.moveLast(upwards as 1 | -1, event.shiftKey);
      else if (sideways) editor.moveDraft({ start: draft.start + sideways * stepFor(draft) });
      else if (upwards) editor.moveDraft({ place: draft.place + upwards });
      else if (event.key === 'Enter' || event.key === ' ') editor.addDraft(true);
      else if (event.key === 'Escape') editor.stopAdding();
      else return;
    } else if (sideways) {
      if (event.altKey) editor.moveInTime(sideways);
      else editor.selectNext(sideways);
    } else if (upwards && item) editor.move(upwards, item.start);
    else if (event.key === 'Delete' || event.key === 'Backspace') editor.remove();
    else if (event.key === 'Escape') {
      cancel();
      editor.select(undefined);
    } else return;
    event.preventDefault();
  };

  /** Slurs curve below notes whose stems all point up. */
  const isBelow = (from: number, to: number) =>
    score.notes
      .filter((n) => n.start >= from && n.start <= to)
      .every((n) => staffPlace(n.midi, keyAtTick(score, n.start).fifths, n.alter) < MIDDLE_LINE);

  const spanHeight = (span: Span, { top, bottom }: { top: number; bottom: number }) =>
    span === 'slur' && !isBelow(note!.start, note!.spans![span]!) ? top - 8 : bottom + 10;
  /** Finds the place where an end of a symbol was let go. */
  const dropSpan = (
    { x, top, bottom }: { x: number; top: number; bottom: number },
    by: Point,
    move: (start: number) => void,
  ) => {
    const point = { x: x + by.x, y: (top + bottom) / 2 + by.y };
    const measure = measureAt(drawn, point);
    if (measure) move(positionAt(measure, anchors, point.x, 1));
  };

  const own = { measures: drawn.measures, anchors };
  const other = { measures: beside.measures, anchors: besideAnchors };
  const selected = anchors.find((a) => a.start === selectedStart);
  const spans = Object.entries(note?.spans ?? {}) as [Span, number][];
  const dragged =
    note && drag && (drag.steps ? shiftPitch(note, drag.steps, keyAtTick(score, note.start).fifths) : note);

  return (
    <div className={cx(styles.paper, score.other && scoreStyles.duet)}>
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: an application handles its own input. */}
      <div
        ref={canvas}
        className={cx(styles.canvas, draft && styles.adding)}
        role="application"
        data-score-keys
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys work on the score itself.
        tabIndex={0}
        aria-disabled={isLocked || undefined}
        aria-label={t('edit.score', { title: project.title })}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={cancel}
        onKeyDown={onKeyDown}
      >
        <div ref={host} className={scoreStyles.view} data-testid="score-view" aria-hidden="true" />
        {voice && !isLocked && (
          <VoiceLines lines={voice[open]} measures={drawn.measures} anchors={anchors} fifths={score.key.fifths} />
        )}
        {voice && !isLocked && score.other && (
          <VoiceLines
            lines={voice[score.other.violin]}
            measures={beside.measures}
            anchors={besideAnchors}
            fifths={score.key.fifths}
          />
        )}
        {ending && <EndingMark {...ending} measures={both} />}
        {selected && !draft && (
          <span
            className={styles.grip}
            style={{ left: selected.x, top: selected.top, height: selected.bottom - selected.top }}
          />
        )}
        {selected && dragged && (
          <strong
            className={scoreStyles.pitchLabel}
            style={{ left: selected.x + drag.by.x, top: selected.top + drag.by.y }}
          >
            {text.pitch(dragged.midi, dragged.alter)}
          </strong>
        )}
        {marked && <SectionMarks {...marked} measures={both} />}
        {marked && onSection && <SectionPegs {...marked} measures={both} onChange={onSection} />}
        {beatMarker && playing !== undefined && (
          <BeatMarker position={playing} measures={both} anchors={beats} beat={beatAt(score, playing)} />
        )}
        {draft && <ScoreDraft draft={draft} measures={drawn.measures} anchors={anchors} />}
        {!drag &&
          spans.map(([span, end]) => {
            const last = anchors.find((a) => a.start === end);
            if (!last) return null;
            return (
              <SpanHandle
                key={span}
                x={last.x}
                y={spanHeight(span, last)}
                onDrop={(by) => dropSpan(last, by, (start) => editor.endSpanAt(span, start))}
              />
            );
          })}
        {!drag && note && editor.span && selected && (
          <SpanHandle
            x={selected.x}
            y={spanHeight(editor.span, selected)}
            onDrop={(by) => dropSpan(selected, by, (start) => editor.startSpanAt(editor.span!, start))}
          />
        )}
      </div>
      <MovementHeadings headings={headings} measures={drawn.measures} onChoose={editor.nameMovement} />
      <PencilLayer {...(open === 1 ? own : other)} second={score.other && (open === 1 ? other : own)} pencil={pencil} />
      {violins && score.other && <ViolinNames violins={violins} measures={both} locked={isLocked} />}
      <p className={shared.visuallyHidden} aria-live="polite">
        {item && text.describe(item)}
      </p>
    </div>
  );
}
