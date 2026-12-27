import { beatAt } from '@claudiamatosa/fortissimo-core/score/bars';
import { lineContext, noteFacts } from '@claudiamatosa/fortissimo-core/score/noteFacts';
import type { Section } from '@claudiamatosa/fortissimo-core/score/section';
import type { Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { withViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import { type KeyboardEvent, useEffect, useMemo, useState } from 'react';
import { PieceCredit } from '@/app/components/credits/PieceCredit/PieceCredit';
import { LevelChoice } from '@/app/components/score/LevelChoice/LevelChoice';
import { PencilTools } from '@/app/components/score/PencilTools/PencilTools';
import { ScoreSheet } from '@/app/components/score/ScoreSheet/ScoreSheet';
import { ScoreView } from '@/app/components/score/ScoreView/ScoreView';
import { useItemText } from '@/app/hooks/useItemText';
import { useMusicText } from '@/app/hooks/useMusicText';
import { useNoteSound } from '@/app/hooks/useNoteSound';
import type { Pencil } from '@/app/hooks/usePencil';
import { useShownViolins } from '@/app/hooks/useShownViolins';
import { useViolins } from '@/app/hooks/useViolins';
import { MusicText } from '@/app/pages/practice/components/score/MusicText/MusicText';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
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
  /** The place in words, read out when playback stops. */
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
  const text = useItemText();
  const play = useNoteSound();
  const line = useMemo(() => lineContext(score), [score]);
  const [chosen, setChosen] = useState<number>();
  const isAtChosen = !playing && chosen !== undefined && Math.abs(position - chosen) < AT_NOTE;
  // Whether playback has just stopped, worked out while drawing.
  const [wasPlaying, setWasPlaying] = useState(playing);
  /** Where playback stopped. The place is read out only while playback is still there. */
  const [stoppedAt, setStoppedAt] = useState<number>();
  if (Boolean(playing) !== Boolean(wasPlaying)) {
    setWasPlaying(playing);
    setStoppedAt(playing ? undefined : position);
  }
  const hasStopped = stoppedAt === position;
  const [isText] = useMusicText();
  /** A note chosen with the keyboard, whose button in the text takes the focus once it is drawn. */
  const [focusing, setFocusing] = useState<{ start: number }>();
  /** Moves playback to a note without playing it, as the text plays what is pressed there. */
  const pick = (start: number) => {
    setChosen(start);
    setStoppedAt(undefined);
    onChoose?.(start);
  };
  /** On the staff of the other violin, the notes are those of that violin, which only opens after this. */
  const choose = (start: number, violin?: Violin) => {
    const line = violin && violin !== violins.open ? withViolin(score, violin).notes : score.notes;
    const note = line.find((n) => n.start === start);
    if (note) play(note.midi);
    pick(start);
  };
  // Each request is a new object, so that choosing the same note again still moves the focus. Requests are only made
  // while the text is shown, so turning the text on never takes the focus from the switch.
  useEffect(() => {
    if (!focusing) return;
    document
      .querySelector<HTMLElement>(
        `[data-music-text] [data-note-start="${focusing.start}"][data-violin="${violins.open}"]`,
      )
      ?.focus();
    // Used once, so that opening the other violin later doesn't move the focus again.
    setFocusing(undefined);
  }, [focusing, violins.open]);
  const chosenNote = isAtChosen && !isText ? score.notes.find((n) => n.start === chosen) : undefined;
  const announcement = chosenNote
    ? text.describeFully(noteFacts(score, chosenNote, line), 'place')
    : hasStopped && place
      ? t('practice.stopped', { place })
      : '';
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
    if (isText) setFocusing({ start: next.start });
    choose(next.start);
  };
  const isSmall = useMediaQuery(SMALL_SCREEN);
  const isLarge = useMediaQuery(LARGE_SCREEN);
  // A music stand is further away than a hand.
  const zoom = isSmall ? 1 : !full ? 1.15 : isLarge ? 1.5 : 1.3;
  const music = isText ? (
    <MusicText position={position} playing={Boolean(playing)} follow={follow} onChoose={pick} />
  ) : (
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
        <PieceCredit starter={project.starter} />
      </ScoreSheet>
      <p className={shared.visuallyHidden} aria-live="polite">
        {announcement}
      </p>
    </>
  );
}
