import type { Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import type { PencilMark } from '@claudiamatosa/fortissimo-core/score/marks';
import type { Performance } from '@claudiamatosa/fortissimo-core/score/performance';
import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { createContext, use } from 'react';
import { useOutletContext } from 'react-router';
import type { Speed } from '@/logic/engine/hardware';
import type { FailureReason, LogEntry, Progress, Step } from '@/logic/engine/types';
import type { VoicePiece } from '@/logic/recording/pieces';
import type { Take } from '@/logic/recording/take';
import type { Endings } from './endings';
import type { ChangeList } from './history';
import type { Idea, KeptChange } from './kept';

import type { SavedSong } from './library';
import type { Source } from './sources';
import type { PracticeSettings, Project, SongDetails } from './types';

/** `noRoom` when an imported song would need more measures than it has. */
export type KeptResult = 'done' | 'tooLong' | 'tooMany' | 'noRoom';

export interface Job {
  source: Source;
  progress: Progress;
  log: LogEntry[];
  /** Length of the song, once it has been read. */
  seconds?: number;
  /** Read from a PDF or pictures. */
  sheet?: boolean;
  /** The host of the server that makes the score, when that isn't this device. */
  server?: string;
  /** The name, who it is by and the link to the original, as typed so far. They go with the song when it opens. */
  details: SongDetails;
  /** The score is made, and waits for the person to open it with `practise`, so that they can finish typing. */
  ready?: boolean;
  /**
   * Which boxes the music filled in, such as from the words printed on a PDF, counted each time, so that those boxes
   * show the new words. Only boxes nothing was typed in are filled.
   */
  filledIn?: Partial<Record<'title' | 'composer', number>>;
}

export interface Problem {
  reason: FailureReason | 'song-not-found';
  retry?: Source;
  /** The song that was being made, and the step where the work stopped. Sheet music in MusicXML has no steps. */
  song?: { title: string; step?: Step; server?: string };
}

/** Whether the open song is safely in this browser. The last two need the user's help. */
export type SaveStatus = 'saved' | 'saving' | 'no-space' | 'blocked';

export interface OpenProject {
  project: Project;
  /** At the chosen difficulty, with any changes, and with the chosen violin open in a song with two. */
  score: Score;
  /** As it is shown, with or without fingers and strings. */
  musicXml: string;
  /** How the score is played back. The first violin always comes first here, whichever is open. */
  performance: Performance;
  /** The recordings, arranged like the performance. Songs from sheet music have no original, and may have no backing. */
  tracks: { readonly original?: Stereo; readonly backing?: Stereo };
  /** The song was read from sheet music: no recording, no difficulty levels. */
  fromSheet: boolean;
  /** Started here from an empty page: measures, the key and the tempo can change. */
  written: boolean;
  /** The score has repeats, jumps or pauses that the recording does not. */
  leavesRecording: boolean;
  /** Changes since the score was generated. */
  changes: number;
  /** What each of them did. Worked out only when it is shown. */
  listChanges: () => ChangeList;
  /** What was recorded into this version of the score, in order. */
  pieces: VoicePiece[];
  /** Other endings that were tried, in a song that is written here. */
  endings?: Endings;
  /** Tunes that are kept with the song and aren't in the score. */
  ideas: Idea[];
  /** Written with the pencil at this level. */
  marks: PencilMark[];
  canUndo: boolean;
  canRedo: boolean;
}

/** A piece in a file with several, and whether it is in this browser already: the same, or one that differs. */
export interface PieceToAdd {
  id: string;
  title: string;
  state: 'new' | 'same' | 'differs';
}

/** A file with several pieces, as far as it has been read. */
export interface MusicToAdd {
  /** When it was saved, in milliseconds since 1970. */
  savedAt: number;
  pieces: PieceToAdd[];
}

/** What to do with a piece: `both` keeps the one here and adds the other beside it, `replace` puts it in its place. */
export interface PieceChoice {
  /** Its place in the file. */
  index: number;
  how: 'add' | 'both' | 'replace';
}

export interface AddedPiece {
  id: string;
  how: 'asked' | 'changed';
}

export interface ProjectStore {
  job?: Job;
  problem?: Problem;
  open?: OpenProject;
  saving: SaveStatus;
  /** Saved songs, latest first, once they have been read. */
  songs?: SavedSong[];
  process: (source: Source) => Promise<void>;
  /** Changes the details of the song that is being made, or of the sheet music waiting in `naming`. */
  describeSong: (details: SongDetails) => void;
  /** Sheet music in MusicXML, which is read at once, waiting for its details before it opens. */
  naming?: { fileName: string; details: SongDetails };
  /** Opens the score that is ready, or the sheet music in `naming`, in Practice, with the details as they are. */
  practise: () => void;
  /** Leaves that sheet music, to add something else. */
  leaveNaming: () => void;
  /** The file read from pictures that may be hard to read, waiting for the person to decide. */
  hardToRead?: string;
  /** Opens the song read from pictures that may be hard to read. */
  readAnyway: () => void;
  /** Leaves that song, to add another. */
  leaveHardToRead: () => void;
  /** How scores can be made here: on the graphics card, only on the processor, or not at all. */
  speed: () => Promise<Speed>;
  /** Opens a piece of the catalogue in Practice, by its id, without adding it to the songs. */
  choosePiece: (id: string) => Promise<void>;
  /** The piece whose music is being loaded. */
  choosing?: string;
  /** The piece whose music couldn't be loaded, until the notice about it is closed or another is chosen. */
  pieceProblem?: string;
  dismissPieceProblem: () => void;
  /** Adds the open piece to the songs. */
  keepPiece: () => void;
  /** Answers the question about that with "Not now". */
  skipPiece: () => void;
  /** How the open piece was added: by asking, or by changing it. Until the notice about it is closed. */
  addedPiece?: AddedPiece;
  dismissAddedPiece: () => void;
  /** Opens an empty page to write a song in. */
  startSong: () => Promise<void>;
  /** `link` is the file itself, in browsers that can write to it again. A file with several pieces isn't linked. */
  openFile: (file: File, link?: FileSystemFileHandle) => Promise<void>;
  /** The song that was just added from a file, until the notice about it is closed. */
  opened?: { id: string; linked: boolean };
  dismissOpened: () => void;
  /** A file with several pieces that was opened, until the person has chosen what to add. */
  adding?: MusicToAdd;
  /** Adds the chosen pieces to this browser. Says how many were added, and whether the rest couldn't be. */
  addMusic: (choices: PieceChoice[]) => Promise<{ added: number; failed: boolean }>;
  /** Closes that file without adding more. */
  leaveMusic: () => void;
  openSong: (id: string) => Promise<void>;
  readSongs: () => Promise<void>;
  editSong: (id: string, details: SongDetails) => Promise<void>;
  deleteSong: (id: string) => Promise<void>;
  changeSettings: (settings: Partial<PracticeSettings>) => void;
  /** `moved` says where places have gone when measures came or went, as in an Edit. Marks and recordings go along. */
  changeScore: (score: Score, moved?: (at: number) => number | undefined) => void;
  /**
   * Writes a recording, with the sound of it. Without a sound, it is the same recording in another rhythm, which takes
   * the place of the last change.
   */
  addTake: (score: Score, take: Take, sound?: ArrayBuffer) => void;
  /** Changes the endings or the ideas. Says whether the song is short enough for that. */
  /** `tooLong` when the song would be too long to keep, and `tooMany` when it would have too many endings or ideas. */
  changeKept: (change: KeptChange) => KeptResult;
  /** The sound of every recording in the open song, by name. Some may only be in the library. */
  readVoices: () => Promise<Record<string, ArrayBuffer>>;
  /** The same as addTake for an idea, which `change` writes. */
  addIdeaTake: (change: KeptChange, take: Take, sound?: ArrayBuffer) => void;
  /** Deletes the sound of a recording, and keeps the notes. */
  deleteVoice: (take: string) => void;
  /** Keeps these pencil marks. `sameStep` adds lines to the last one, which undo takes away together. */
  changeMarks: (marks: PencilMark[], sameStep?: boolean) => void;
  undo: () => void;
  redo: () => void;
  resetScore: () => void;
  /** Answers the reminder to save a copy of the open song with "Not now". It isn't shown again for this song. */
  skipCopy: () => void;
  /**
   * Saves the open song as a .fortissimo file: over the file it is linked to, through the share sheet of a phone or
   * tablet, or as a download, whichever the browser can do. Nothing happens while an earlier save is still going. True once a file was saved.
   */
  saveFile: () => Promise<boolean>;
  /** When a file of the open song was last saved in this visit, for announcing it. */
  fileSavedAt?: number;
  /** A file is being saved, or the last one couldn't be written. */
  fileSaving?: 'saving' | 'failed';
  /** Closes the notice about a file that couldn't be written. */
  dismissFileProblem: () => void;
  /** Downloads a song from the list, without opening it. */
  saveCopy: (id: string) => Promise<void>;
  /**
   * Downloads several songs as one file, or one song as its own. `onPiece` is called as each is packed. Stopping it
   * with the signal saves nothing.
   */
  saveMusic: (ids: string[], onPiece: (index: number, title: string) => void, signal: AbortSignal) => Promise<void>;
}

export const ProjectContext = createContext<ProjectStore | undefined>(undefined);

export function useProjectStore() {
  const store = use(ProjectContext);
  if (!store) throw new Error('useProjectStore needs a ProjectProvider');
  return store;
}

/** The open song, on pages inside RequireProject. */
export const useOpenProject = () => useOutletContext<OpenProject>();
