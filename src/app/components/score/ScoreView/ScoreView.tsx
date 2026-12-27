import type { Section } from '@claudiamatosa/fortissimo-core/score/section';
import type { Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { type MouseEvent, useEffect, useEffectEvent, useMemo, useRef } from 'react';
import { BeatMarker } from '@/app/components/playback/BeatMarker/BeatMarker';
import { SectionMarks } from '@/app/components/playback/SectionMarks/SectionMarks';
import { SectionPegs } from '@/app/components/playback/SectionPegs/SectionPegs';
import { MovementHeadings } from '@/app/components/score/MovementHeadings/MovementHeadings';
import { PencilLayer } from '@/app/components/score/PencilLayer/PencilLayer';
import scoreStyles from '@/app/components/score/score.module.css';
import { ViolinNames } from '@/app/components/score/ViolinNames/ViolinNames';
import type { Pencil } from '@/app/hooks/usePencil';
import type { Violins } from '@/app/hooks/useViolins';
import { cx } from '@/shared/text/cx';
import { anchorAt, anchorsOfBoth, isOnOther, measureAt, measureOf } from './geometry';
import { highlight, keepInView } from './highlight';
import styles from './ScoreView.module.css';
import { useAnchors } from './useAnchors';
import { useDrawnScore } from './useDrawnScore';

interface ScoreViewProps {
  musicXml: string;
  label: string;
  /** 1 is the usual size. */
  zoom?: number;
  /** Centre the music when one line does not fill the width. */
  centred?: boolean;
  /** Written position in sixteenths; the note sounding there is highlighted and kept in view. */
  position?: number;
  /** Where to scroll to whenever the score is drawn, such as when it opens. */
  openAt?: number;
  /** Also mark the beat at that position: how long a beat is there, in ticks. */
  beat?: number;
  /** A part that is played on repeat, as written positions in ticks. */
  marked?: { from: number; to: number };
  /** Lets that part be changed, with a peg at each end. */
  onSection?: (section: Section) => void;
  /**
   * Pressing a note chooses it: where it starts, in ticks, and on the staff of the other violin, that violin, which is
   * only open once this has run. The keyboard needs another way.
   */
  onChoose?: (start: number, violin?: Violin) => void;
  /** What is written with the pencil: to read, or to write more where the pencil is given. */
  pencil?: Pencil | 'read';
  /** Whose music it is, where only one of two violins is drawn. */
  violin?: Violin;
  /** Where both are drawn: names beside the staves, and pressing the staff of the other one opens it. */
  violins?: Violins;
}

const otherOf = (violin: Violin): Violin => (violin === 1 ? 2 : 1);

export function ScoreView({
  musicXml,
  label,
  zoom,
  centred,
  position,
  openAt,
  beat,
  marked,
  onSection,
  onChoose,
  pencil,
  violin,
  violins,
}: ScoreViewProps) {
  const open = violins?.open ?? 1;
  const { host, drawn, beside, both, headings } = useDrawnScore(musicXml, { zoom, centred, violin: open });
  const canvas = useRef<HTMLDivElement>(null);
  const anchors = useAnchors(drawn, canvas);
  const besideAnchors = useAnchors(beside, canvas);
  const beats = useMemo(() => anchorsOfBoth(both, anchors, besideAnchors), [both, anchors, besideAnchors]);
  const soundingIn = ({ items }: typeof drawn) =>
    position === undefined ? undefined : items.find((n) => !n.isRest && n.start <= position && position < n.end);
  const sounding = soundingIn(drawn);
  const soundingBeside = soundingIn(beside);
  useEffect(() => {
    const first = sounding ?? soundingBeside;
    if (!first) return;
    const clear = [sounding, soundingBeside].map((n) => n && highlight(n.element, 'current'));
    const line = measureOf({ measures: both }, first.start);
    if (line) keepInView(first.element, canvas.current!, line);
    return () => {
      for (const undo of clear) undo?.();
    };
  }, [sounding, soundingBeside, both]);

  // Also without following, as a new size puts every line somewhere else.
  const showPlace = useEffectEvent(() => {
    if (openAt === undefined) return;
    const item = drawn.items.find((n) => n.start <= openAt && openAt < n.end);
    const line = item && measureOf(drawn, item.start);
    if (line) keepInView(item.element, canvas.current!, line);
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when it is drawn, not whenever the place changes.
  useEffect(() => showPlace(), [drawn]);

  const choose = (event: MouseEvent) => {
    const origin = canvas.current!.getBoundingClientRect();
    const point = { x: event.clientX - origin.left, y: event.clientY - origin.top };
    const isOther = isOnOther(drawn, beside, point);
    const [staff, places] = isOther ? [beside, besideAnchors] : [drawn, anchors];
    const measure = measureAt(staff, point);
    const notes = places.filter((a) => !a.isRest);
    const note = measure && anchorAt(measure, notes, point.x);
    if (isOther) violins?.goToOther();
    if (note) onChoose?.(note.start, isOther ? otherOf(open) : undefined);
  };

  const canvasDrawn = (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the area around it, which has focus, handles the arrow keys.
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: as above.
    <div
      ref={canvas}
      className={cx(styles.scoreCanvas, onChoose && styles.choosing)}
      role="img"
      aria-label={label}
      onClick={onChoose && choose}
    >
      <div ref={host} className={scoreStyles.view} data-testid="score-view" />
      {beat !== undefined && position !== undefined && (
        <BeatMarker position={position} measures={both} anchors={beats} beat={beat} />
      )}
      {marked && <SectionMarks {...marked} measures={both} />}
      {marked && onSection && <SectionPegs {...marked} measures={both} onChange={onSection} />}
    </div>
  );
  // The headings are outside the picture of the music, so that screen readers find them.
  const music = (
    <div className={styles.area}>
      {canvasDrawn}
      <MovementHeadings headings={headings} measures={drawn.measures} />
    </div>
  );
  if (!pencil) return music;
  const own = { measures: drawn.measures, anchors };
  const other = { measures: beside.measures, anchors: besideAnchors };
  return (
    <div className={cx(styles.paper, violins && scoreStyles.duet)}>
      {music}
      <PencilLayer
        {...(open === 1 ? own : other)}
        violin={violin}
        second={violins && (open === 1 ? other : own)}
        pencil={pencil === 'read' ? undefined : pencil}
      />
      {violins && <ViolinNames violins={violins} measures={both} />}
    </div>
  );
}
