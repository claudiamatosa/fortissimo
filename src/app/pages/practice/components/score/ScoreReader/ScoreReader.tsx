import { type KeyboardEvent, useState } from 'react';
import { LevelChoice } from '@/app/components/score/LevelChoice/LevelChoice';
import { PencilTools } from '@/app/components/score/PencilTools/PencilTools';
import { ScoreSheet } from '@/app/components/score/ScoreSheet/ScoreSheet';
import { ScoreView } from '@/app/components/score/ScoreView/ScoreView';
import type { Pencil } from '@/app/hooks/usePencil';
import { useShownViolins } from '@/app/hooks/useShownViolins';
import { useViolins } from '@/app/hooks/useViolins';
import { useOpenProject } from '@/core/project/projectStore';
import { beatAt } from '@/core/score/bars';
import type { Section } from '@/core/score/section';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import { SMALL_SCREEN, useMediaQuery } from '@/shared/hooks/useMediaQuery';

interface ScoreReaderProps {
  /** The written place playback is at, in ticks. */
  position: number;
  playing?: boolean;
  /** Highlight what is played, and keep it in view. */
  follow?: boolean;
  /** Mark the beat while playing. */
  beatMarker?: boolean;
  /** The part that repeats, in ticks. */
  marked?: { from: number; to: number };
  /** The place in words, read out when a note is chosen. */
  place?: string;
  /** Moves playback to a note. */
  onChoose?: (start: number) => void;
  /** Only the music, in larger notes where there is room, to fill the screen. */
  full?: boolean;
  /** Changes the part that repeats, when its pegs are dragged. */
  onSection?: (section: Section) => void;
  /** To write on the music. Without it, pencil marks can only be read. */
  pencil?: Pencil;
}

/** How far playback can be from a chosen note and still be at it, in ticks. */
const AT_NOTE = 10;

/** Computers, and tablets on their side. */
const LARGE_SCREEN = '(min-width: 1101px)';

/** The whole score in its own scrolling area, where notes can be chosen to start from. */
export function ScoreReader({
  position,
  playing,
  follow = true,
  beatMarker = true,
  marked,
  place,
  onChoose,
  full,
  onSection,
  pencil,
}: ScoreReaderProps) {
  const t = useT();
  const { project, score } = useOpenProject();
  const { musicXml, areBoth } = useShownViolins();
  const violins = useViolins();
  const { title } = project;
  const [chosen, setChosen] = useState<number>();
  const isAtChosen = !playing && chosen !== undefined && Math.abs(position - chosen) < AT_NOTE;
  const choose = (start: number) => {
    setChosen(start);
    onChoose?.(start);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const { notes } = score;
    const next =
      event.key === 'ArrowRight'
        ? notes.find((n) => n.start > position)
        : event.key === 'ArrowLeft'
          ? notes.findLast((n) => n.start < position - AT_NOTE)
          : undefined;
    if (!next) return;
    event.preventDefault();
    choose(next.start);
  };
  const isSmall = useMediaQuery(SMALL_SCREEN);
  const isLarge = useMediaQuery(LARGE_SCREEN);
  // A music stand is further away than a hand.
  const zoom = isSmall ? 1 : !full ? 1.15 : isLarge ? 1.5 : 1.3;
  const music = (
    <ScoreView
      musicXml={musicXml}
      label={t('practice.scoreLabel', { title })}
      zoom={zoom}
      position={follow || isAtChosen ? position : undefined}
      openAt={position}
      beat={playing && follow && beatMarker ? beatAt(score, position) : undefined}
      marked={marked}
      onSection={onSection}
      onChoose={choose}
      pencil={pencil ?? 'read'}
      violin={areBoth ? undefined : violins.open}
      violins={areBoth ? violins : undefined}
    />
  );
  return (
    <>
      <ScoreSheet
        full={full}
        label={t('score.full')}
        title={title}
        start={<LevelChoice />}
        end={pencil && <PencilTools pencil={pencil} />}
        link={project.link}
        writing={pencil?.on}
        scroll={t('practice.scroll')}
        onKeyDown={onKeyDown}
      >
        {music}
      </ScoreSheet>
      <p className={shared.visuallyHidden} aria-live="polite">
        {isAtChosen && place}
      </p>
    </>
  );
}
