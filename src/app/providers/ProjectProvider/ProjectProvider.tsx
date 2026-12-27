import { SAMPLE_RATE, type Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import { moveMarks } from '@claudiamatosa/fortissimo-core/score/marks';
import { toMusicXml } from '@claudiamatosa/fortissimo-core/score/musicxml';
import { type Cut, leavesRecording, perform } from '@claudiamatosa/fortissimo-core/score/performance';
import { isSheetMusic, readMusicXml } from '@claudiamatosa/fortissimo-core/score/readMusicXml';
import { makeScore } from '@claudiamatosa/fortissimo-core/score/score';
import { withViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import {
  type ReactNode,
  type SetStateAction,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router';
import { AddMusicDialog } from '@/app/components/saving/AddMusicDialog/AddMusicDialog';
import { LeaveDialog } from '@/app/components/saving/LeaveDialog/LeaveDialog';
import { partNames } from '@/app/helpers/partNames';
import { shownHelp } from '@/app/helpers/shownHelp';
import { PATHS, songPath } from '@/app/routing/paths';
import { useT } from '@/i18n/useT';
import { arrangeAudio } from '@/logic/audio/arrange';
import { decodeSong } from '@/logic/audio/decode';
import { removeModels } from '@/logic/engine/models';
import {
  type Engine,
  EngineError,
  type FailureReason,
  type LogEntry,
  type Step,
  type Update,
} from '@/logic/engine/types';
import { type Piece, pieceOf } from '@/logic/pieces/catalogue';
import { loadPiece } from '@/logic/pieces/loadPiece';
import { kept, keptOnceChanged, pieceOfSong, songIdOf } from '@/logic/pieces/unkept';
import { isCopied, linkedFile, outdated, unlinked, withCopy } from '@/logic/project/copy';
import { moveEndings } from '@/logic/project/endings';
import { EXAMPLE_ID, EXAMPLE_PIECE, exampleSong, isExample } from '@/logic/project/example';
import { WORTH_RETRYING } from '@/logic/project/failures';
import {
  applyHistory,
  canRedo,
  canUndo,
  changeCount,
  inOwnTime,
  listChanges,
  marksIn,
  NO_HISTORY,
  recordMarks,
  recordPage,
  redo,
  reset,
  type ScoreHistory,
  undo,
} from '@/logic/project/history';
import type { Idea } from '@/logic/project/kept';
import type { Library, SavedSong } from '@/logic/project/library';
import { hasRoom } from '@/logic/project/limits';
import { isShortEnough } from '@/logic/project/longest';
import { type MusicFile, markOf, nameBeside, readMusicFile, startMusicFile } from '@/logic/project/musicFile';
import { isBlank, newSong, withOwnTime } from '@/logic/project/newSong';
import { FILE_ENDING, openPracticeFile, savePracticeFile } from '@/logic/project/practiceFile';
import {
  type AddedPiece,
  type Job,
  type OpenProject,
  type PieceToAdd,
  type Problem,
  ProjectContext,
  type ProjectStore,
} from '@/logic/project/projectStore';
import { changedViolin } from '@/logic/project/second';
import { sheetSong } from '@/logic/project/sheetSong';
import { isPicturedMusic, type Source } from '@/logic/project/sources';
import { compressVoice, withIdeaTake, withOwnTakes, withoutVoice, withTake } from '@/logic/project/takes';
import type { PracticeSettings, Project, SongDetails } from '@/logic/project/types';
import { forgetUnfinished, noteUnfinished, wasClosedMidway } from '@/logic/project/unfinished';
import { useAutosave } from '@/logic/project/useAutosave';
import { useShrinking } from '@/logic/project/useShrinking';
import { movePieces, type VoicePiece } from '@/logic/recording/pieces';
import { hostOf } from '@/logic/server/address';
import { chosenServer } from '@/logic/server/setting';
import type { SheetReader, SheetUpdate } from '@/logic/sheet/types';
import { download } from '@/shared/dom/download';
import { saveFile as saveToFile } from '@/shared/dom/saveFile';
import { useFullSpeedWhenHidden } from '@/shared/hooks/useFullSpeedWhenHidden';
import { fileSlug, formatTime } from '@/shared/text/format';

const DEFAULT_SETTINGS: PracticeSettings = { difficulty: 'Beginner', accompaniment: 'backing-metronome', position: 0 };

/** Always the same one, so that nothing is worked out again. */
const NO_PIECES: VoicePiece[] = [];
const NO_IDEAS: Idea[] = [];

/** Goes with the address of a song that nothing was written in yet. */
const BLANK = 'blank';

/** Holds the song being worked on, and keeps it saved in this browser. */
export function ProjectProvider({
  engine,
  reader,
  library,
  children,
}: {
  engine: Engine;
  reader: SheetReader;
  library: Library;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const t = useT();
  const { pathname, state } = useLocation();
  const [job, setJob] = useState<Job>();
  const [problem, setProblem] = useState<Problem | undefined>(() =>
    wasClosedMidway() ? { reason: 'closed' } : undefined,
  );
  // A song read from pictures that may be hard to read, until the person decides.
  const [hardToRead, setHardToRead] = useState<{ fileName: string; song: Project }>();
  const [project, setAnyProject] = useState<Project>();
  // Any change adds a ready-made piece to the songs, wherever it was made.
  const setProject = useCallback(
    (next: SetStateAction<Project | undefined>) =>
      setAnyProject((last) => keptOnceChanged(last, typeof next === 'function' ? next(last) : next)),
    [],
  );
  const [opened, setOpened] = useState<{ id: string; linked: boolean }>();
  const [fileSaving, setFileSaving] = useState<{ id: string; state: 'saving' | 'failed' }>();
  const [fileSavedAt, setFileSavedAt] = useState<number>();
  // Counts what makes a file out of date, to tell whether any of it happened while one was being saved.
  const changes = useRef(0);
  const behind = <T extends Pick<Project, 'copy'>>(song: T) => {
    changes.current += 1;
    return outdated(song);
  };
  // Known at once, where the state is only known after the next drawing.
  const savingFile = useRef(false);
  // Sheet music in MusicXML, read and waiting for its details.
  const [naming, setNaming] = useState<{ song: Project; details: SongDetails }>();
  const [songs, setSongs] = useState<SavedSong[]>();
  // A file with several pieces, until the person has chosen what to add.
  const [adding, setAdding] = useState<{ file: MusicFile; savedAt: number; pieces: PieceToAdd[] }>();
  const [choosing, setChoosing] = useState<string>();
  const [pieceProblem, setPieceProblem] = useState<string>();
  // Known at once, so that a second press doesn't make a second song.
  const isChoosing = useRef(false);
  // The piece is ready, but the page it was chosen on can still be pressed until Practice appears.
  const isLeaving = useRef(false);
  const running = useRef<AbortController>(null);
  // The details typed for the song being made. A ref as well, for the work that is already running to read at its end.
  const typed = useRef<SongDetails>(undefined);
  // A score that has been made, until the person chooses to practise it.
  const made = useRef<Project>(undefined);
  // The last song opened with `practise`.
  const practised = useRef<Project>(undefined);
  // The name it started with, from the file.
  const fileTitle = useRef('');
  const opening = useRef<string>(undefined);
  const open = useWrittenProject(project);
  const {
    status: saving,
    alreadySaved,
    forget,
    retry,
  } = useAutosave(
    library,
    // An empty page isn't kept, so that looking at one leaves nothing behind. Neither is the example of a walkthrough,
    // nor a ready-made piece until the person wants it or changes it.
    project && (isBlank(project) || isExample(project) || project.unkept) ? undefined : project,
    removeModels,
  );
  const isUnsaved = (saving === 'no-space' || saving === 'blocked') && !(project && isCopied(project));
  // Waits for an answer before another song takes the place of one that isn't saved.
  const [leaving, setLeaving] = useState<{ answer: (leave: boolean) => void }>();
  // How a ready-made piece was added to the songs, until another song opens or the notice about it is closed.
  const [addedPiece, setAddedPiece] = useState<AddedPiece>();
  const isAsked = useRef(false);
  const before = useRef(project);
  useLayoutEffect(() => {
    const last = before.current;
    before.current = project;
    if (last?.id !== project?.id) setAddedPiece(undefined);
    else if (last?.unkept && project && !project.unkept)
      setAddedPiece({ id: project.id, how: isAsked.current ? 'asked' : 'changed' });
    isAsked.current = false;
  }, [project]);

  // Sheet music waiting for its details is let go once its page is left, by any route. Not before, or the page would
  // send the person back to Add a piece on its way to Practice.
  useEffect(() => {
    if (pathname !== PATHS.details) setNaming(undefined);
  }, [pathname]);

  // Leaving the processing page, by any route, cancels the work.
  useEffect(() => {
    if (pathname === PATHS.processing) return;
    running.current?.abort();
    running.current = null;
  }, [pathname]);

  // Explained now, so a reload starts afresh.
  useEffect(forgetUnfinished, []);
  // A score that is ready isn't lost by closing the page halfway, as nothing is being made any more.
  const isWorking = Boolean(job) && !job?.ready;
  useEffect(() => (isWorking ? noteUnfinished() : undefined), [isWorking]);
  useFullSpeedWhenHidden(isWorking);

  const page = useRef(pathname);
  const isBlankPage = useRef(false);
  useLayoutEffect(() => {
    page.current = pathname;
    if (isLeaving.current) isChoosing.current = isLeaving.current = false;
    isBlankPage.current = state === BLANK;
  }, [pathname, state]);

  const hasSomethingToLose = Boolean(job) || saving === 'saving' || isUnsaved;
  useEffect(() => {
    if (!hasSomethingToLose) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasSomethingToLose]);

  const mayReplaceSong = async () => {
    if (!isUnsaved) return true;
    const leave = await new Promise<boolean>((answer) => setLeaving({ answer }));
    setLeaving(undefined);
    return leave;
  };

  /** Starts the details of a song that is about to be made from its file name. */
  const describe = (source: Source): SongDetails => {
    typed.current = { title: source.title };
    fileTitle.current = source.title;
    made.current = undefined;
    return typed.current;
  };
  /**
   * The song with what was typed while it was made. The name and who it is by can also come from the sheet music, which
   * knows better than the name of the file.
   */
  const withTyped = (song: Project): Project => {
    const details = typed.current ?? song;
    const { title, link } = details;
    const isRenamed = title && title !== fileTitle.current;
    // Only once it has been typed, or cleared: until then, the sheet music may know.
    const composer = 'composer' in details ? details.composer : song.composer;
    const { composer: _, ...rest } = song;
    return {
      ...rest,
      title: isRenamed ? title : song.title,
      ...(composer && { composer }),
      ...(link && { link }),
    };
  };

  /**
   * The score is made. It waits on the same page, so that the person can finish typing its details before it opens,
   * however quickly it was made.
   */
  const ready = (song: Project) => {
    made.current = song;
    const before = typed.current;
    const details = prefilled(song);
    const count = (job: Job, box: 'title' | 'composer') =>
      details && details[box] !== before?.[box] ? { [box]: (job.filledIn?.[box] ?? 0) + 1 } : {};
    setJob(
      (job) =>
        job && {
          ...job,
          ready: true,
          ...(details && { details, filledIn: { ...job.filledIn, ...count(job, 'title'), ...count(job, 'composer') } }),
        },
    );
  };
  /**
   * The name and the composer the music gives, such as those printed on a PDF, in the boxes that are as they were:
   * nothing typed in them is replaced. Nothing when neither changes.
   */
  const prefilled = (song: Project): SongDetails | undefined => {
    const now = typed.current;
    if (!now) return undefined;
    const title = now.title === fileTitle.current && song.title !== fileTitle.current ? song.title : undefined;
    const composer = !('composer' in now) && song.composer ? song.composer : undefined;
    if (!title && !composer) return undefined;
    if (title) fileTitle.current = title;
    typed.current = { ...now, ...(title && { title }), ...(composer && { composer }) };
    return typed.current;
  };

  /** Sheet music is read at once: there is nothing to separate or listen for. */
  const openSheet = async (source: Source) => {
    setProblem(undefined);
    try {
      const music = readMusicXml(await source.load(new AbortController().signal), source.fileName);
      const song = sheetSong(music, source);
      // The sheet music names itself, and often its composer, so those come first.
      typed.current = { title: song.title, ...(song.composer && { composer: song.composer }) };
      fileTitle.current = song.title;
      setNaming({ song, details: typed.current });
      void navigate(PATHS.details);
    } catch (error) {
      console.error(error);
      const reason = reasonFor(error);
      void navigate(PATHS.import, { replace: true });
      setProblem({ reason, retry: WORTH_RETRYING.has(reason) ? source : undefined, song: { title: source.title } });
    }
  };

  /** A PDF or pictures are read by homr-web into MusicXML, then opened as sheet music is. */
  const readPictures = async (source: Source) => {
    const controller = new AbortController();
    const { signal } = controller;
    running.current = controller;
    signal.addEventListener('abort', () => setJob(undefined));
    // The same one to the end, whatever happens in Settings in the meantime.
    const server = chosenServer();
    const host = server && hostOf(server.address);
    setProblem(undefined);
    setJob({
      source,
      progress: { step: 'readingTools', fraction: 0 },
      log: [],
      sheet: true,
      server: host,
      details: describe(source),
    });
    void navigate(PATHS.processing);
    let reached: Step = 'readingTools';
    const onUpdate = ({ step, done, total, sending, queue }: SheetUpdate) => {
      if (signal.aborted) return;
      if (step !== 'tools') reached = 'pages';
      setJob((job) => {
        if (!job) return job;
        if (step === 'tools')
          return { ...job, progress: { step: 'readingTools', fraction: total ? done / total : 1, sending, queue } };
        const isLogged = (id: LogEntry['id']) => job.log.some((entry) => entry.id === id);
        const log = [...job.log];
        if (host && !isLogged('log.sent')) log.push({ id: 'log.sent', values: { name: source.fileName, host } });
        if (!host && !isLogged('log.readingTools')) log.push({ id: 'log.readingTools' });
        if (!total) return { ...job, log, progress: { step: 'pages', fraction: 0 } };
        if (!isLogged('log.openedSheet'))
          log.push({ id: 'log.openedSheet', values: { name: source.fileName, pages: total } });
        return { ...job, log, progress: { step: 'pages', fraction: done / total, pages: total } };
      });
    };
    try {
      const { musicXml, hardToRead, layout } = await reader.read(source.files ?? [], onUpdate, signal, server);
      signal.throwIfAborted();
      reached = 'reading';
      const xml = new TextEncoder().encode(musicXml);
      const song = sheetSong(readMusicXml(xml.buffer as ArrayBuffer, 'read.musicxml', layout), source);
      if (hardToRead) {
        setJob(undefined);
        setHardToRead({ fileName: source.fileName, song: withTyped(song) });
        void navigate(PATHS.import, { replace: true });
        return;
      }
      ready(song);
    } catch (error) {
      if (signal.aborted) return;
      console.error(error);
      const reason = reasonFor(error);
      void navigate(PATHS.import, { replace: true });
      setProblem({
        reason,
        retry: WORTH_RETRYING.has(reason) ? source : undefined,
        song: { title: source.title, step: reached, server: host },
      });
    }
  };

  const process = async (source: Source) => {
    if (!(await mayReplaceSong())) return;
    setHardToRead(undefined);
    setNaming(undefined);
    if (isPicturedMusic(source.fileName)) return readPictures(source);
    if (isSheetMusic(source.fileName)) return openSheet(source);
    const controller = new AbortController();
    const { signal } = controller;
    running.current = controller;
    signal.addEventListener('abort', () => setJob(undefined));
    // The same one to the end, whatever happens in Settings in the meantime.
    const server = chosenServer();
    const host = server && hostOf(server.address);
    setProblem(undefined);
    setJob({ source, progress: { step: 'tools', fraction: 0 }, log: [], server: host, details: describe(source) });
    void navigate(PATHS.processing);
    let reached: Step = 'tools';
    try {
      const original = await decodeSong(await source.load(signal));
      signal.throwIfAborted();
      const duration = original.left.length / SAMPLE_RATE;
      const opened: LogEntry = { id: 'log.opened', values: { name: source.fileName, time: formatTime(duration) } };
      const onUpdate = ({ log, ...progress }: Update) => {
        if (signal.aborted) return;
        reached = progress.step;
        setJob((job) => job && { ...job, progress, log: log ? [...job.log, log] : job.log });
      };
      setJob((job) => job && { ...job, seconds: duration, log: [opened] });
      const analysis = await engine.analyse(original, onUpdate, signal, {
        allowSlow: source.allowSlow,
        ...(server && { server, file: source.file }),
      });
      signal.throwIfAborted();
      const { fileName } = source;
      const id = crypto.randomUUID();
      ready({ id, title: source.title, fileName, duration, original, ...analysis, settings: DEFAULT_SETTINGS });
    } catch (error) {
      if (signal.aborted) return;
      console.error(error);
      const reason = reasonFor(error);
      void navigate(PATHS.import, { replace: true });
      setProblem({
        reason,
        retry: WORTH_RETRYING.has(reason) ? source : undefined,
        song: { title: source.title, step: reached, server: host },
      });
    }
  };

  const startSong = async () => {
    if (!(await mayReplaceSong())) return;
    const song = newSong(t('compose.newSong'));
    setHardToRead(undefined);
    setProblem(undefined);
    setProject(song);
    // Nothing is kept yet, so after a refresh the page has to know that there is nothing to find.
    void navigate(songPath(song.id, 'compose'), { state: BLANK });
  };

  const choosePiece = async (id: string) => {
    const piece = pieceOf(id);
    if (!piece || isChoosing.current) return;
    isChoosing.current = true;
    const from = page.current;
    setPieceProblem(undefined);
    const songId = songIdOf(id);
    try {
      // The same piece again goes back to it, with any changes.
      if (project?.id === songId) {
        isLeaving.current = true;
        void navigate(songPath(songId, 'practice'));
        return;
      }
      if (!(await mayReplaceSong())) return;
      setChoosing(id);
      const mine = await library.open(songId).catch((error) => void console.error(error));
      const song = mine ?? (await openPiece(piece));
      // Someone who has gone elsewhere in the meantime isn't brought back.
      if (page.current !== from) return;
      setHardToRead(undefined);
      setProblem(undefined);
      if (mine) alreadySaved(mine);
      setProject(song);
      isLeaving.current = true;
      void navigate(songPath(song.id, 'practice'));
    } catch (error) {
      console.error(error);
      setPieceProblem(id);
    } finally {
      if (!isLeaving.current) isChoosing.current = false;
      setChoosing(undefined);
    }
  };

  /** A file with several pieces is listed, for the person to choose from. It opens no song. */
  const listMusic = async (file: File) => {
    const music = await readMusicFile(file);
    if (!music) return false;
    const here = new Set((await library.list().catch(() => [])).map(({ id }) => id));
    const pieces: PieceToAdd[] = [];
    for (const piece of music.pieces) {
      const mine = !here.has(piece.id)
        ? undefined
        : project?.id === piece.id
          ? project
          : await library.open(piece.id, { isOpening: false }).catch(() => undefined);
      const state = !mine ? 'new' : (await markOf(mine)) === piece.mark ? 'same' : 'differs';
      pieces.push({ id: piece.id, title: piece.title, state });
    }
    setProblem(undefined);
    setAdding({ file: music, savedAt: music.savedAt, pieces });
    return true;
  };

  const openFile = async (file: File, link?: FileSystemFileHandle) => {
    try {
      if (await listMusic(file)) return;
    } catch (error) {
      setProblem({ reason: reasonFor(error) });
      void navigate(PATHS.import);
      return;
    }
    if (!(await mayReplaceSong())) return;
    setHardToRead(undefined);
    try {
      const song = withCopy(await openPracticeFile(file), link);
      setProject(song);
      setOpened({ id: song.id, linked: Boolean(link) });
      setProblem(undefined);
      void navigate(songPath(song.id, 'practice'));
    } catch (error) {
      setProblem({ reason: reasonFor(error) });
      void navigate(PATHS.import);
    }
  };

  const openSong = useCallback(
    async (id: string) => {
      if (opening.current === id) return;
      opening.current = id;
      setHardToRead(undefined);
      /** Made from the music of the app rather than read from the songs. */
      const make = async (piece: string, load: () => Promise<Project>) => {
        setPieceProblem(undefined);
        const made = await load().catch((error) => void console.error(error));
        if (opening.current !== id) return;
        opening.current = undefined;
        // Someone who has gone elsewhere in the meantime keeps the song that is open now.
        if (!page.current.includes(`/${id}/`)) return;
        if (made) {
          setProject(made);
          setProblem(undefined);
        } else {
          setPieceProblem(piece);
          void navigate(PATHS.songs, { replace: true });
        }
      };
      // Made each time, so a walkthrough never depends on what is kept.
      if (id === EXAMPLE_ID) return make(EXAMPLE_PIECE, exampleSong);
      const song = await library.open(id).catch((error) => void console.error(error));
      // Another song may have been asked for while this one was being read.
      if (opening.current !== id) return;
      const piece = song ? undefined : pieceOfSong(id);
      if (piece) return make(piece.id, () => openPiece(piece));
      opening.current = undefined;
      if (song) {
        alreadySaved(song);
        setProject(song);
        setProblem(undefined);
      } else if (isBlankPage.current) {
        setProject({ ...newSong(t('compose.newSong')), id });
      } else if (page.current.includes(encodeURIComponent(id))) {
        setProblem({ reason: 'song-not-found' });
        void navigate(PATHS.songs, { replace: true });
      }
    },
    [library, navigate, alreadySaved, setProject, t],
  );

  const readSongs = useCallback(async () => {
    setSongs(await library.list().catch(() => []));
  }, [library]);

  useShrinking(library, project, saving === 'saved', readSongs);

  /** `follow` opens the violin that was changed, so that undo never changes something out of sight. */
  const changeHistory = (change: (history: ScoreHistory) => ScoreHistory, follow = false) =>
    setProject((p) => {
      if (!p) return p;
      const { difficulty } = p.settings;
      const before = p.edits?.[difficulty] ?? NO_HISTORY;
      const after = change(before);
      if (after === before) return p;
      const isDuet = Boolean(before.present?.second ?? after.present?.second);
      const violin = follow && isDuet ? changedViolin(before, after) : undefined;
      return behind(
        withOwnTakes(
          withOwnTime({
            ...p,
            edits: { ...p.edits, [difficulty]: after },
            ...(violin && { settings: { ...p.settings, violin } }),
          }),
        ),
      );
    });

  /** A voice takes a tenth of the space once it is compressed. Where that isn't possible, it stays as it is. */
  const shrinkVoice = async (id: string, sound: ArrayBuffer) => {
    const smaller = await compressVoice(sound).catch((error) => void console.warn('The voice stays as it is', error));
    if (smaller) setProject((p) => (p?.voices?.[id] === sound ? { ...p, voices: { ...p.voices, [id]: smaller } } : p));
  };

  const fileOf = async (song: Project) => {
    // Without them, as when the browser keeps nothing, the song has all that the file needs.
    const sounds = await library.sounds(song.id).catch(() => undefined);
    const voices = song.takes?.length ? await library.voices(song.id).catch(() => ({})) : {};
    return savePracticeFile(song, sounds, { ...voices, ...song.voices });
  };

  const downloadSong = async (song: Project) => download(`${fileSlug(song.title)}${FILE_ENDING}`, await fileOf(song));

  const saveCopy = async (id: string) => {
    const song = project?.id === id ? project : await library.open(id, { isOpening: false }).catch(console.error);
    if (!song) return;
    await downloadSong(song);
    if (project?.id === id) return setProject((p) => p && withCopy(p));
    await library.copied(id).catch(console.error);
    await readSongs();
  };

  const saveFile = async () => {
    if (!project || isBlank(project) || isExample(project) || savingFile.current) return false;
    savingFile.current = true;
    setFileSaving({ id: project.id, state: 'saving' });
    const before = changes.current;
    const result = await saveToFile({
      name: `${fileSlug(project.title)}${FILE_ENDING}`,
      description: t('file.kind'),
      content: () => fileOf(project),
      link: linkedFile(project),
    });
    savingFile.current = false;
    setFileSaving(result.state === 'failed' ? { id: project.id, state: 'failed' } : undefined);
    const isSame = (song?: Project): song is Project => song?.id === project.id;
    if (result.state === 'saved') {
      setFileSavedAt(Date.now());
      // What changed while the file was being made isn't in it.
      setProject((p) => {
        if (!isSame(p)) return p;
        const copied = withCopy(p, result.link);
        return changes.current === before ? copied : outdated(copied);
      });
    }
    // The same file would most likely fail again, so the next save asks where to put it.
    if (result.state === 'failed') setProject((p) => (isSame(p) ? unlinked(p) : p));
    return result.state === 'saved';
  };

  const store: ProjectStore = {
    job,
    problem,
    open,
    saving,
    songs,
    process,
    describeSong: (change) => {
      // Merged, as the form may send the details from before the music filled a box in: a cleared box comes as
      // undefined, and stays cleared.
      const details = { ...typed.current, ...change };
      typed.current = details;
      setJob((job) => job && { ...job, details });
      setNaming((naming) => naming && { ...naming, details });
    },
    naming: naming && { fileName: naming.song.fileName, details: naming.details },
    practise: () => {
      const waiting = job?.ready ? made.current : naming?.song;
      // Once only: the page stays until Practice has loaded, and a second press would start it again.
      if (!waiting || waiting === practised.current) return;
      practised.current = waiting;
      made.current = undefined;
      const song = withTyped(waiting);
      setProject(song);
      // In place of this page, as processing is, so that Back goes to Add a piece.
      void navigate(songPath(song.id, 'practice'), { replace: true });
    },
    leaveNaming: () => void navigate(PATHS.import, { replace: true }),
    hardToRead: hardToRead?.fileName,
    readAnyway: async () => {
      if (!hardToRead || !(await mayReplaceSong())) return;
      const { song } = hardToRead;
      setHardToRead(undefined);
      setProject(song);
      void navigate(songPath(song.id, 'practice'));
    },
    leaveHardToRead: () => setHardToRead(undefined),
    // Any browser will do when the work is done elsewhere.
    speed: async () => (chosenServer() ? 'fast' : engine.speed()),
    choosePiece,
    choosing,
    pieceProblem,
    dismissPieceProblem: () => setPieceProblem(undefined),
    keepPiece: () => {
      isAsked.current = true;
      setProject((p) => p && kept(p));
    },
    skipPiece: () => setProject((p) => (p?.unkept ? { ...p, unkept: 'declined' } : p)),
    addedPiece,
    dismissAddedPiece: () => setAddedPiece(undefined),
    startSong,
    openFile,
    opened,
    dismissOpened: () => setOpened(undefined),
    openSong,
    readSongs,
    editSong: async (id, { title, composer, link }) => {
      if (project?.id === id) setProject(behind({ ...project, title, composer, link }));
      await library.edit(id, { title, composer, link }).catch(console.error);
      await readSongs();
    },
    deleteSong: async (id) => {
      forget(id);
      if (project?.id === id) setProject(undefined);
      await library.remove(id).catch(console.error);
      // There may be room now for what could not be saved before.
      await retry();
      await readSongs();
    },
    changeSettings: (settings) => setProject((p) => p && { ...p, settings: { ...p.settings, ...settings } }),
    changeScore: (score, moved) =>
      changeHistory((history) => {
        // An imported song keeps the measures and tempo of its recording or file, which the backing follows.
        if (!project?.written) return (open && inOwnTime(recordPage(history, score), open.score)) ?? history;
        // A longer one couldn't be opened again.
        if (!isShortEnough(score)) return history;
        const marks = marksIn(history);
        const { pieces, endings } = history.present ?? {};
        const before = applyHistory(project.sheet!, history);
        return recordPage(history, score, {
          ...(moved && marks.length > 0 && { marks: moveMarks(marks, moved) }),
          ...(moved && pieces && { pieces: movePieces(pieces, before, moved) }),
          ...(moved && endings && { endings: moveEndings(endings, before, score, moved) }),
        });
      }),
    addTake: (score, take, sound) => {
      // An imported song has a length of its own, and keeps its measures.
      if (project?.written ? !isShortEnough(score) : score.measures !== open?.score.measures) return;
      // A recording that ends as someone leaves must never go into another song.
      const { id } = project ?? {};
      setProject((p) => (p && p.id === id ? withTake(p, score, take, sound) : p));
      if (sound) void shrinkVoice(take.id, sound);
    },
    changeKept: (change) => {
      if (!project?.sheet || !open) return 'tooLong';
      const history = project.edits?.[project.settings.difficulty];
      const changed = change(history, open.score);
      const after = changed && !project.written ? inOwnTime(changed, open.score) : changed;
      if (changed && !after) return 'noRoom';
      if (!after?.present || !isShortEnough({ ...open.score, ...after.present })) return 'tooLong';
      if (!hasRoom(after.present)) return 'tooMany';
      changeHistory(() => after);
      return 'done';
    },
    readVoices: async () => {
      if (!project) return {};
      // What was recorded just now is here, even where the storage of the browser is blocked.
      const kept = await library.voices(project.id).catch(() => ({}));
      return { ...kept, ...project.voices };
    },
    addIdeaTake: (change, take, sound) => {
      const { id } = project ?? {};
      const page = open?.score;
      setProject((p) => (p && page && p.id === id ? withIdeaTake(p, page, change, take, sound) : p));
      if (sound) void shrinkVoice(take.id, sound);
    },
    deleteVoice: (id) => setProject((p) => p && behind(withoutVoice(p, id))),
    changeMarks: (marks, sameStep) => changeHistory((history) => recordMarks(history, marks, sameStep)),
    undo: () => changeHistory(undo, true),
    redo: () => changeHistory(redo, true),
    resetScore: () => changeHistory(reset),
    skipCopy: () => setProject((p) => p && { ...p, reminded: true }),
    saveFile,
    fileSaving: fileSaving?.id === project?.id ? fileSaving?.state : undefined,
    fileSavedAt,
    dismissFileProblem: () => setFileSaving(undefined),
    saveCopy,
    saveMusic: async (ids, onPiece, signal) => {
      // One song is the file it has always been, which older versions of the app open too.
      if (ids.length === 1) return saveCopy(ids[0]);
      const file = startMusicFile();
      const saved: string[] = [];
      for (const [index, id] of ids.entries()) {
        signal.throwIfAborted();
        const song = project?.id === id ? project : await library.open(id, { isOpening: false }).catch(console.error);
        if (!song) continue;
        onPiece(index, song.title);
        await file.add({ id, title: song.title, mark: await markOf(song) }, await fileOf(song));
        saved.push(id);
      }
      signal.throwIfAborted();
      download(`fortissimo-music-${new Date().toISOString().slice(0, 10)}${FILE_ENDING}`, file.finish());
      for (const id of saved) {
        if (project?.id === id) setProject((p) => p && withCopy(p));
        else await library.copied(id).catch(console.error);
      }
      await readSongs();
    },
    adding: adding && { savedAt: adding.savedAt, pieces: adding.pieces },
    leaveMusic: () => setAdding(undefined),
    addMusic: async (choices) => {
      if (!adding) return { added: 0, failed: false };
      const titles = (await library.list().catch(() => [])).map(({ title }) => title);
      let added = 0;
      let failed = false;
      for (const { index, how } of choices) {
        try {
          const opened = await adding.file.open(index);
          // A piece keeps its place, so that the next file with it finds it here. Beside another, it gets a new one.
          const song = withCopy(
            how === 'both'
              ? { ...opened, title: nameBeside(opened.title, titles) }
              : { ...opened, id: adding.pieces[index].id },
          );
          titles.push(song.title);
          await library.save(song);
          if (project?.id === song.id) setProject(song);
          added++;
        } catch (error) {
          console.error(error);
          failed = true;
          break;
        }
      }
      await readSongs();
      if (!failed) {
        setAdding(undefined);
        if (pathname !== PATHS.songs) void navigate(PATHS.songs);
      }
      return { added, failed };
    },
  };
  return (
    <ProjectContext value={store}>
      {children}
      {adding && <AddMusicDialog music={adding} onAdd={store.addMusic} onCancel={() => setAdding(undefined)} />}
      {leaving && (
        <LeaveDialog
          onStay={() => leaving.answer(false)}
          onLeave={() => leaving.answer(true)}
          // A save that was given up or failed keeps the question open: leaving would lose the changes.
          onSave={() => void saveFile().then((saved) => saved && leaving.answer(true))}
        />
      )}
    </ProjectContext>
  );
}

/** A piece of the catalogue as a song that isn't kept. */
const openPiece = async (piece: Piece): Promise<Project> => ({
  ...(await loadPiece(piece)),
  id: songIdOf(piece.id),
  unkept: 'asking',
});

const reasonFor = (error: unknown): FailureReason => (error instanceof EngineError ? error.reason : 'failed');

/** Rewrites the score only when the notes or difficulty change, not on every setting. */
function useWrittenProject(project: Project | undefined): OpenProject | undefined {
  const t = useT();
  const { melody, grid, sheet: asWritten, title = '', duration = 0, original, backing } = project ?? {};
  const followScore = Boolean(project?.settings.followScore);
  const difficulty = project?.settings.difficulty;
  // A song from sheet music keeps its score as written, at every difficulty.
  const generated = useMemo(
    () => asWritten ?? (melody && grid && difficulty ? makeScore(melody, grid, difficulty) : undefined),
    [asWritten, melody, grid, difficulty],
  );
  const history = difficulty && project?.edits?.[difficulty];
  // Also null without any history, so that the first pencil mark changes nothing here.
  const version = history?.present ?? null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the notes, so that writing with the pencil doesn't stop playback.
  const written = useMemo(() => {
    if (!generated || !grid) return undefined;
    const score = applyHistory(generated, history);
    return {
      score,
      performance: perform(score, grid, duration, followScore),
      leavesRecording: leavesRecording(score),
    };
  }, [generated, version, grid, duration, followScore]);
  const marks = useMemo(() => marksIn(history), [history]);
  // Opening the other violin changes neither the sound nor the drawing, which have both.
  const violin = project?.settings.violin ?? 1;
  const opened = useMemo(() => written && withViolin(written.score, violin), [written, violin]);
  // Apart from the rest, so that renaming a song does not stop playback.
  const score = written?.score;
  const { fingers } = project?.settings ?? {};
  const sheet = useMemo(() => {
    return (
      score && {
        musicXml: toMusicXml(score, title, partNames(t, score), shownHelp({ fingers })),
      }
    );
  }, [score, title, fingers, t]);

  // Most edits leave the recordings as they are, so they are only cut again when the cuts change.
  const cuts = JSON.stringify([written?.performance.cuts, written?.performance.duration]);
  const tracks = useMemo(
    () => (cuts !== '[null,null]' ? arrangeTracks(original, backing, JSON.parse(cuts)) : undefined),
    [original, backing, cuts],
  );
  return (
    project &&
    generated &&
    written &&
    opened &&
    sheet &&
    tracks && {
      project,
      ...written,
      score: opened,
      ...sheet,
      tracks,
      fromSheet: Boolean(project.sheet),
      written: Boolean(project.written),
      changes: changeCount(history),
      listChanges: () => listChanges(generated, history),
      marks,
      pieces: version?.pieces ?? NO_PIECES,
      endings: version?.endings,
      ideas: version?.ideas ?? NO_IDEAS,
      canUndo: canUndo(history),
      canRedo: canRedo(history),
    }
  );
}

/** Cuts each recording only when something needs it, because a copy of one can take 75 MB. Either may be missing. */
function arrangeTracks(
  original: Stereo | undefined,
  backing: Stereo | undefined,
  [cuts, duration]: [Cut[], number],
): OpenProject['tracks'] {
  if (cuts.length === 1) return { original, backing };
  const made: Partial<Record<'original' | 'backing', Stereo>> = {};
  return {
    get original() {
      if (original) made.original ??= arrangeAudio(original, cuts, duration);
      return made.original;
    },
    get backing() {
      if (backing) made.backing ??= arrangeAudio(backing, cuts, duration);
      return made.backing;
    },
  };
}
