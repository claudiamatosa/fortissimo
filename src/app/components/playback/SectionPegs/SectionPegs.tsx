import type { Section } from '@claudiamatosa/fortissimo-core/score/section';
import type { PointerEvent } from 'react';
import { measureAt } from '@/app/components/score/ScoreView/geometry';
import type { DrawnMeasure } from '@/app/components/score/ScoreView/useDrawnScore';
import styles from './SectionPegs.module.css';

interface SectionPegsProps {
  /** Written positions where the section starts and ends, in ticks. */
  from: number;
  to: number;
  measures: DrawnMeasure[];
  onChange: (section: Section) => void;
}

/**
 * Clothes pegs where a section starts and ends, to drag along the music. Screen readers and the keyboard have the
 * buttons under Repeat, which do the same.
 */
export function SectionPegs({ from, to, measures, onChange }: SectionPegsProps) {
  const first = measures.findIndex(({ end }) => end > from);
  const last = measures.findLastIndex(({ start }) => start < to);
  if (first < 0 || last < 0) return null;

  const drag = (end: 'first' | 'last') => (event: PointerEvent<HTMLElement>) => {
    const peg = event.currentTarget;
    if (!peg.hasPointerCapture(event.pointerId)) return;
    const origin = peg.parentElement!.getBoundingClientRect();
    const measure = measureAt({ measures }, { x: event.clientX - origin.left, y: event.clientY - origin.top });
    if (!measure) return;
    const at = measures.indexOf(measure);
    const next = end === 'first' ? { first: Math.min(at, last), last } : { first, last: Math.max(at, first) };
    if (next.first !== first || next.last !== last) onChange(next);
  };
  const peg = (end: 'first' | 'last', x: number, { top, gap }: DrawnMeasure) => (
    <span
      className={styles.peg}
      data-testid={`peg-${end}`}
      aria-hidden="true"
      style={{ left: x, top: top - 4 * gap }}
      onPointerDown={(event) => {
        // The music underneath has drags of its own.
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={drag(end)}
      // Choosing a note is for presses on the music.
      onClick={(event) => event.stopPropagation()}
    >
      <svg viewBox="0 0 28 74" aria-hidden="true">
        <path d="M4 3h9v68l-4 1-6-20V30Z" className={styles.back} />
        <path d="M24 3h-9v68l4 1 6-20V30Z" className={styles.front} />
        <path d="M2 29h24" className={styles.spring} />
      </svg>
    </span>
  );
  return (
    <>
      {peg('first', measures[first].left, measures[first])}
      {peg('last', measures[last].right, measures[last])}
    </>
  );
}
