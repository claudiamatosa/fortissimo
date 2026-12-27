import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { useMemo } from 'react';
import { ExcerptLine } from '@/app/components/score/ExcerptLine/ExcerptLine';
import { layOut } from './layOut';
import styles from './ScoreExcerpt.module.css';
import { LINE, WIDTH } from './staff';

interface ScoreExcerptProps {
  score: () => Score;
  lines: number;
  /** With the time signature on the first line. */
  withTime?: boolean;
}

/** A small picture of the first lines of a score. Much quicker than drawing the whole score. */
export function ScoreExcerpt({ score, lines, withTime }: ScoreExcerptProps) {
  const { drawn, fifths, time } = useMemo(() => {
    const whole = score();
    const [meter] = whole.meters;
    return {
      drawn: layOut(whole, lines),
      fifths: whole.key.fifths,
      time: meter && ([meter.beats, meter.beatType] as [number, number]),
    };
  }, [score, lines]);
  return (
    <svg className={styles.excerpt} viewBox={`0 0 ${WIDTH} ${lines * LINE}`} aria-hidden="true">
      {drawn.map((line, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: lines never change places.
        <ExcerptLine key={i} line={line} fifths={fifths} top={i * LINE} time={withTime && i === 0 ? time : undefined} />
      ))}
    </svg>
  );
}
