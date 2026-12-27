import { staffPlace } from '@claudiamatosa/fortissimo-core/score/spelling';
import { useMemo } from 'react';
import { type Anchor, heightOf, measureOf, xOf } from '@/app/components/score/ScoreView/geometry';
import type { DrawnMeasure } from '@/app/components/score/ScoreView/useDrawnScore';
import type { VoicePoint } from '@/logic/recording/voice';
import styles from './VoiceLines.module.css';

/** How wide the line is, in staff line gaps. */
const WIDTH = 0.6;

interface VoiceLinesProps {
  lines: VoicePoint[][];
  measures: DrawnMeasure[];
  anchors: Anchor[];
  /** Sharps of the key, or flats below 0, as they decide which line a pitch is on. */
  fifths: number;
}

/** What was sung, as a pale line at its exact pitch. The notes over it say the same, so it has no text of its own. */
export function VoiceLines({ lines, measures, anchors, fifths }: VoiceLinesProps) {
  const path = useMemo(() => {
    const byMeasure = new Map<DrawnMeasure, Anchor[]>();
    for (const measure of measures)
      byMeasure.set(
        measure,
        anchors.filter((a) => a.start >= measure.start && a.start < measure.end),
      );
    const place = (pitch: number) => {
      const below = staffPlace(Math.floor(pitch), fifths);
      return below + (pitch % 1) * (staffPlace(Math.floor(pitch) + 1, fifths) - below);
    };
    let path = '';
    for (const line of lines) {
      let measure: DrawnMeasure | undefined;
      let top: number | undefined;
      for (const [at, pitch] of line) {
        if (!measure || at < measure.start || at >= measure.end) measure = measureOf({ measures }, at);
        if (!measure) continue;
        const x = xOf(measure, byMeasure.get(measure)!, at);
        // The line goes on at the beginning of the next line of music.
        path += `${top === measure.top ? 'L' : 'M'}${x.toFixed(1)} ${heightOf(measure, place(pitch)).toFixed(1)}`;
        top = measure.top;
      }
    }
    return path;
  }, [lines, measures, anchors, fifths]);
  if (!path) return null;
  return (
    <svg className={styles.voice} aria-hidden="true" data-testid="voice-line">
      <path d={path} strokeWidth={measures[0].gap * WIDTH} />
    </svg>
  );
}
