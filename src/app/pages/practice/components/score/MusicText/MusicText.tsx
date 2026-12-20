import { Fragment, useCallback, useEffect, useMemo, useRef } from 'react';
import { MovementHeading } from '@/app/components/score/MovementHeading/MovementHeading';
import { useItemText } from '@/app/hooks/useItemText';
import { useNoteSound } from '@/app/hooks/useNoteSound';
import { useShownViolins } from '@/app/hooks/useShownViolins';
import { useViolins } from '@/app/hooks/useViolins';
import { MusicBar } from '@/app/pages/practice/components/score/MusicBar/MusicBar';
import { useOpenProject } from '@/core/project/projectStore';
import { measureAt } from '@/core/score/bars';
import { isNote } from '@/core/score/items';
import { musicBars } from '@/core/score/musicBars';
import type { Violin } from '@/core/score/types';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import styles from './MusicText.module.css';

interface MusicTextProps {
  /** The written place playback is at, in ticks. */
  position: number;
  playing: boolean;
  /** Keep the sounding note in view while playing. */
  follow: boolean;
  /** Moves playback to a note of the open violin. */
  onChoose: (start: number) => void;
}

/**
 * The music in words, in place of the drawn score: a heading for each movement and each bar, and each note as a button
 * that starts playback there. With both violins shown, each bar has both parts.
 */
export function MusicText({ position, playing, follow, onChoose }: MusicTextProps) {
  const t = useT();
  const { score } = useOpenProject();
  const { areBoth } = useShownViolins();
  const violins = useViolins();
  const text = useItemText();
  const play = useNoteSound();
  const area = useRef<HTMLDivElement>(null);
  const { open } = violins;
  const shown = useMemo<Violin[]>(() => (areBoth ? [1, 2] : [open]), [areBoth, open]);
  const bars = useMemo(() => musicBars(score, shown), [score, shown]);
  const at = measureAt(score, position);

  // The bars are only drawn again when they change, so what they call has to stay the same.
  const latest = useRef({ open, goToOther: violins.goToOther, play, onChoose, bars });
  latest.current = { open, goToOther: violins.goToOther, play, onChoose, bars };
  const choose = useCallback((start: number, violin: Violin) => {
    const { open: now, goToOther, play: sound, onChoose: move, bars: all } = latest.current;
    const facts = all.flatMap((b) => b.lines.filter((l) => l.violin === violin).flatMap((l) => l.items));
    const item = facts.find((f) => f.item.start === start)?.item;
    if (violin !== now) goToOther();
    if (item && isNote(item)) sound(item.midi);
    move(start);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs whenever playback moves, to keep the sounding note in view.
  useEffect(() => {
    if (!playing || !follow) return;
    area.current?.querySelector('[aria-current="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [playing, follow, position]);

  return (
    <div ref={area} className={styles.text} data-music-text>
      {/* For screen readers, which find the text by it. The title of the score is hidden on smaller screens. */}
      <h2 className={shared.visuallyHidden}>{t('musicText.title')}</h2>
      {bars.map((bar) => (
        <Fragment key={bar.measure}>
          {bar.movement && <MovementHeading title={bar.movement} measure={bar.measure} className={styles.movement} />}
          {bar.change && <p className={styles.change}>{text.describeStart(bar.change)}</p>}
          <MusicBar
            bar={bar}
            position={bar.measure === at ? position : undefined}
            named={shown.length > 1}
            onChoose={choose}
          />
        </Fragment>
      ))}
    </div>
  );
}
