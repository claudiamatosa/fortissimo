import { barStart, measureAt } from '@claudiamatosa/fortissimo-core/score/bars';
import { type ReactNode, useEffect, useState } from 'react';
import { AddPanel } from '@/app/components/editor/AddPanel/AddPanel';
import { ChangesPanel } from '@/app/components/editor/ChangesPanel/ChangesPanel';
import { EditableScore } from '@/app/components/editor/EditableScore/EditableScore';
import { EditorMessage } from '@/app/components/editor/EditorMessage/EditorMessage';
import { IdeasPanel } from '@/app/components/editor/IdeasPanel/IdeasPanel';
import { MicrophoneDialog } from '@/app/components/editor/MicrophoneDialog/MicrophoneDialog';
import { type PanelTab, PanelTabs } from '@/app/components/editor/PanelTabs/PanelTabs';
import { RecordingMessage } from '@/app/components/editor/RecordingMessage/RecordingMessage';
import { SelectedPanel } from '@/app/components/editor/SelectedPanel/SelectedPanel';
import { useEndings } from '@/app/components/editor/useEndings';
import { useIdeas } from '@/app/components/editor/useIdeas';
import { usePanels } from '@/app/components/editor/usePanels';
import { useRecording } from '@/app/components/editor/useRecording';
import { type ScoreEditor, useScoreEditor } from '@/app/components/editor/useScoreEditor';
import { useSecondViolin } from '@/app/components/editor/useSecondViolin';
import { useVoice } from '@/app/components/editor/useVoice';
import { ZoomChoice } from '@/app/components/editor/ZoomChoice/ZoomChoice';
import { SongShell } from '@/app/components/layout/SongShell/SongShell';
import { KeepPiece } from '@/app/components/pieces/KeepPiece/KeepPiece';
import { MovementPanel } from '@/app/components/playback/MovementPanel/MovementPanel';
import { PlaybackBar } from '@/app/components/playback/PlaybackBar/PlaybackBar';
import { RepeatPanel } from '@/app/components/playback/RepeatPanel/RepeatPanel';
import { SoundPanel } from '@/app/components/playback/SoundPanel/SoundPanel';
import { SpeedPanel } from '@/app/components/playback/SpeedPanel/SpeedPanel';
import { LevelChoice } from '@/app/components/score/LevelChoice/LevelChoice';
import { PencilTools } from '@/app/components/score/PencilTools/PencilTools';
import { ScoreSheet } from '@/app/components/score/ScoreSheet/ScoreSheet';
import { useMovements } from '@/app/hooks/useMovements';
import { usePencil } from '@/app/hooks/usePencil';
import { useScorePlayback } from '@/app/hooks/useScorePlayback';
import { useShortcuts } from '@/app/hooks/useShortcuts';
import { Button } from '@/design-system/components/actions/Button/Button';
import { RecordButton } from '@/design-system/components/actions/RecordButton/RecordButton';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import styles from './EditorWorkspace.module.css';

/** How far playback can be from the selected note and still be at it, in ticks. */
const AT_NOTE = 10;

/** The score between what can be added to it and what is selected in it. */
interface EditorWorkspaceProps {
  title: string;
  /** Names the sheet of music. */
  label: string;
  /** The song is being written, so speed is its tempo, and an empty page is ready for the first note. */
  composing?: boolean;
  /** Above the music, before the name. Can follow what is selected. */
  start?: ReactNode | ((editor: ScoreEditor) => ReactNode);
}

export function EditorWorkspace({ title, label, composing, start: menus }: EditorWorkspaceProps) {
  const t = useT();
  const { project, score, written: isWritten } = useOpenProject();
  const panels = usePanels();
  const pencil = usePencil();
  const [tab, setTab] = useState<PanelTab>('add');
  const [zoom, setZoom] = useState(1);
  const voice = useVoice(Boolean(composing));
  const { playback, written, place, repeat, marked, goTo } = useScorePlayback({ voices: voice.tracks });
  const { playing } = playback;
  const editor = useScoreEditor({ playing, writing: composing && score.notes.length === 0 });
  const violins = useSecondViolin(editor);
  // Going to a movement selects its first note, and play starts from there.
  // While the music plays, from where it is; otherwise from the selected note.
  const movements = useMovements(playing ? written : (editor.item?.start ?? written), goTo, (measure) =>
    editor.select(barStart(score, measure)),
  );
  const start = editor.item?.start;

  // Play starts from what is selected. Choosing something while the music plays doesn't interrupt it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when something is chosen or goes to another place.
  useEffect(() => {
    if (start !== undefined && !playing) goTo(start);
  }, [start, editor.choices]);
  // A chosen heading opens the panel with its name in it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when a heading is chosen.
  useEffect(() => {
    if (editor.wantsName) panels.selected.onOpen?.(true);
  }, [editor.wantsName]);
  const isAtSelected = !playing && start !== undefined && Math.abs(written - start) < AT_NOTE;

  const recording = useRecording({
    measure: start === undefined ? undefined : measureAt(score, start),
    onStart: () => {
      if (playing) playback.toggle();
      editor.stopAdding();
      editor.select(undefined);
    },
  });
  const { isOn: isRecording } = recording;
  const record = isRecording ? recording.stop : () => recording.start();

  const endings = useEndings(editor);
  const { section } = repeat;
  const ideas = useIdeas({
    editor,
    marked: repeat.kind === 'section' ? { from: section.first, until: section.last + 1 } : undefined,
    onPlay: () => {
      if (playing) playback.toggle();
    },
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the song starts, or a recording.
  useEffect(() => {
    if (playing || isRecording) ideas.stop();
  }, [playing, isRecording]);
  const tabs = <PanelTabs tab={tab} onChange={setTab} />;
  const tryAnother = () => {
    setTab('ideas');
    if (!endings.tryAnother) return;
    endings.tryAnother();
    // The next thing is to write, and the button that was pressed can't be pressed again yet.
    document.querySelector<HTMLElement>('[data-score-keys]')?.focus({ preventScroll: true });
  };

  // The keys for notes are handled by the score. Space there adds a note while adding, and plays otherwise.
  useShortcuts({
    ...(!isRecording && { ' ': playback.toggle, p: pencil.toggle }),
    ...(composing && { r: record }),
    ...(composing && isWritten && !isRecording && { t: tryAnother }),
    ...(violins.areTwo && !isRecording && { v: violins.goToOther }),
    ...(movements && !isRecording && { pagedown: movements.next, pageup: movements.previous }),
  });

  const recordingText = () => {
    if (recording.phase === 'asking') return { title: t('record.asking'), detail: t('record.askingHint') };
    const { measure = 1, isIdea } = recording;
    return recording.phase === 'counting'
      ? { title: t('record.countIn'), detail: isIdea ? t('ideas.recording') : t('record.from', { measure }) }
      : { title: t(isIdea ? 'ideas.recording' : 'record.now'), detail: t('record.at', { measure }) };
  };

  return (
    <SongShell
      title={title}
      dense
      onUndo={editor.undo}
      onRedo={editor.redo}
      shortcuts={[
        ...(isRecording ? [] : [{ keys: t('shortcuts.spaceKey'), does: t('shortcuts.play') }]),
        ...(composing ? [{ keys: 'R', does: t('shortcuts.record') }] : []),
        ...(violins.areTwo && !isRecording ? [{ keys: 'V', does: t('shortcuts.violin') }] : []),
        ...(isRecording
          ? []
          : editor.draft
            ? [
                { keys: t('shortcuts.letterKeys'), does: t('shortcuts.letters') },
                { keys: '0', does: t('shortcuts.rest') },
                { keys: t('shortcuts.lengthKeys'), does: t('shortcuts.length') },
              ]
            : [
                { keys: t('shortcuts.upDownKeys'), does: t('shortcuts.pitch') },
                { keys: t('shortcuts.stringKeys'), does: t('shortcuts.string') },
                { keys: t('shortcuts.deleteKey'), does: t('shortcuts.delete') },
                { keys: 'P', does: t('shortcuts.pencil') },
                ...(composing && isWritten ? [{ keys: 'T', does: t('shortcuts.ending') }] : []),
              ]),
        ...(movements && !isRecording ? [{ keys: t('shortcuts.pageKeys'), does: t('shortcuts.movement') }] : []),
      ]}
      bar={
        <PlaybackBar
          playback={playback}
          place={place}
          record={
            composing && (
              <RecordButton
                recording={isRecording}
                count={recording.left}
                aria-label={t(isRecording ? 'record.stop' : 'record.start')}
                data-walkthrough="record"
                onClick={record}
              />
            )
          }
          recording={isRecording ? recordingText() : undefined}
          from={isAtSelected ? t(editor.note ? 'edit.fromNote' : 'edit.fromRest') : undefined}
        >
          {movements && <MovementPanel movements={movements} />}
          {/* An imported song keeps its tempo, which the backing follows. */}
          <SpeedPanel composing={composing && isWritten} movements={movements} />
          <RepeatPanel repeat={repeat} />
          <SoundPanel voice={voice.isThere} recording={composing} />
        </PlaybackBar>
      }
    >
      {composing && tab === 'ideas' ? (
        <IdeasPanel
          ideas={ideas}
          onRecord={() => recording.start('idea')}
          endings={isWritten ? { ...endings, tryAnother: endings.tryAnother && tryAnother } : undefined}
          panel={{ ...panels.add, inert: isRecording }}
          heading={tabs}
        />
      ) : (
        <AddPanel editor={editor} panel={{ ...panels.add, inert: isRecording }} heading={composing && tabs} />
      )}
      <ScoreSheet
        label={label}
        title={project.title}
        link={project.link}
        start={
          (typeof menus === 'function' ? menus(editor) : menus) ?? (
            <>
              <LevelChoice onChange={() => editor.select(undefined)} />
              {/* A song that is written here has no first version to compare with. */}
              {!isWritten && <ChangesPanel onShow={editor.select} />}
            </>
          )
        }
        end={
          <>
            <PencilTools pencil={pencil} />
            {!pencil.on && <ZoomChoice zoom={zoom} onChange={setZoom} />}
          </>
        }
        writing={pencil.on}
        footer={
          <>
            <KeepPiece below />
            {recording.problem || recording.written ? (
              <RecordingMessage recording={recording} onUndo={editor.undo} />
            ) : (
              <EditorMessage editor={editor} />
            )}
          </>
        }
      >
        <EditableScore
          editor={editor}
          zoom={zoom}
          playing={playing ? written : recording.preview && recording.at}
          preview={recording.preview}
          ending={
            endings.chosen && !recording.isOn
              ? { at: barStart(score, endings.measure!), name: endings.chosen.name }
              : undefined
          }
          voice={project.settings.voiceLine === false ? undefined : voice.lines}
          violins={violins}
          beatMarker={project.settings.beatMarker}
          marked={marked}
          onSection={repeat.changeSection}
          pencil={pencil}
          focused={composing}
        />
        {composing && !isRecording && (
          <Button className={styles.second} onClick={violins.areTwo ? violins.remove : violins.add}>
            {t(violins.areTwo ? 'violins.remove' : 'violins.add')}
          </Button>
        )}
      </ScoreSheet>
      <SelectedPanel editor={editor} panel={{ ...panels.selected, inert: isRecording }} />
      {recording.phase === 'explaining' && (
        <MicrophoneDialog onConfirm={recording.explained} onCancel={recording.dismiss} />
      )}
    </SongShell>
  );
}
