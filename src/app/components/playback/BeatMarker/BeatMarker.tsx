import { TICKS_PER_QUARTER } from '@claudiamatosa/fortissimo-core/score/ticks';
import { type Anchor, bottomOf, xOf } from '@/app/components/score/ScoreView/geometry';
import type { DrawnMeasure } from '@/app/components/score/ScoreView/useDrawnScore';
import styles from './BeatMarker.module.css';

/** How far the band reaches past the middle of the first note, in staff line gaps. */
const MARGIN = 1;

interface BeatMarkerProps {
  /** Written position being played, in ticks. */
  position: number;
  measures: DrawnMeasure[];
  anchors: Anchor[];
  /** How long a beat is in this measure, in ticks, so the band moves with the clicks. */
  beat?: number;
}

/** A quiet band behind the beat being played. It moves once a beat, so it can be counted from the corner of an eye. */
export function BeatMarker({ position, measures, anchors, beat = TICKS_PER_QUARTER }: BeatMarkerProps) {
  const measure = measures.find((m) => m.start <= position && position < m.end);
  if (!measure) return null;
  const start = measure.start + Math.floor((position - measure.start) / beat) * beat;
  const { gap, top } = measure;
  const left = xOf(measure, anchors, start) - MARGIN * gap;
  const end = start + beat;
  const right = end >= measure.end ? measure.right : xOf(measure, anchors, end) - MARGIN * gap;
  return (
    <span
      className={styles.beatMarker}
      data-testid="beat-marker"
      data-beat={(start - measure.start) / beat + 1}
      style={{ left, width: Math.max(gap, right - left), top: top - gap, height: bottomOf(measure) - top + 2 * gap }}
    />
  );
}
