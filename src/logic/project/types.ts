import type { Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import type { PlacedNote } from '@claudiamatosa/fortissimo-core/score/readMusicXml';
import type { BeatGrid, Difficulty, Score, SungNote, Violin } from '@claudiamatosa/fortissimo-core/score/types';
import type { Volumes } from '@/logic/audio/sound';
import type { Take } from '@/logic/recording/take';
import type { ScoreHistory } from './history';

export type Accompaniment = 'none' | 'original' | 'original-metronome' | 'backing' | 'backing-metronome' | 'metronome';

export interface PracticeSettings {
  difficulty: Difficulty;
  accompaniment: Accompaniment;
  /** Rearrange the recordings to match repeats, jumps and pauses in the score. */
  followScore?: boolean;
  /** How fast it plays: 1 is the speed of the song, and the default. */
  speed?: number;
  /** The same for single movements, by the measure each starts at. The others play at `speed`. */
  speeds?: Record<number, number>;
  /** Whether one bar is counted, with clicks, each time play is pressed. It is, unless this is false. */
  countIn?: boolean;
  /** Whether the beat being played is marked in the score. It is, unless this is false. */
  beatMarker?: boolean;
  /** Whether finger numbers are on the music: on every note unless this is false, or only where the string isn't the
   * usual one. Songs from before kept `strings` and `noteNames` too, which are no longer read. */
  fingers?: boolean | 'unusual';
  /** Whether the fingerboard is in Playing help. It is, unless this is false. */
  fingerboard?: boolean;
  /** Whether pencil marks are shown. They are, unless this is false. */
  pencil?: boolean;
  /** Whether notes are heard as they are written. They are, unless this is false. */
  hearNotes?: boolean;
  /** Whether recordings in a song that is written here are heard, and drawn over the music. They are, unless false. */
  voice?: boolean;
  voiceLine?: boolean;
  /** In a song with two violins, the one that is open, and those that aren't heard. */
  violin?: Violin;
  /** Only the open one is on the page in Practice. Both are, unless this is true. */
  onlyOpen?: boolean;
  muted?: Violin[];
  /** Whether the violin that isn't open is heard while recording. It needs headphones, so it isn't, unless this is true. */
  hearOther?: boolean;
  /** How loud each sound is, where that was changed. */
  volumes?: Partial<Volumes>;
  /** How warm (below 0) or bright (above 0) the violin sounds. 0 is the default. */
  tone?: number;
  /** Playback position in seconds, at the speed of the song. */
  position: number;
  /** The measure that position is in, counted from 1. For showing it without working out the score. */
  measure?: number;
  /** Played to the end. */
  finished?: boolean;
}

/** Recordings as they are kept: each is WAV, or Ogg Opus once compressed. */
export interface Recordings {
  original?: ArrayBuffer;
  backing?: ArrayBuffer;
}

/** The last file of a song that was saved to a computer. The app can't see whether it is still there. */
export interface Copy {
  /** In milliseconds since 1970. */
  at: number;
  /** The score or the name changed since. The speed, the place and other settings don't count. */
  changed?: boolean;
  /** The file itself, in browsers that can write to it again. Kept in the browser, and never in a file. */
  file?: FileSystemFileHandle;
}

/** What can be changed about a song in the list. Without a composer, none is shown. */
export type SongDetails = Pick<Project, 'title' | 'composer' | 'link'>;

export interface Project {
  /** Its place in this browser's library, and in page addresses. */
  id: string;
  title: string;
  fileName: string;
  /** Who wrote it, from the sheet music or typed in the list of songs. */
  composer?: string;
  /** The page the music came from, typed while its score was made. Always http or https, as `readLink` makes it. */
  link?: string;
  /** The piece of the catalogue that it was made from, for crediting its source. See core/pieces. */
  starter?: string;
  duration: number;
  /** What was sung, for songs from recordings. Empty for songs from sheet music. */
  melody: SungNote[];
  grid: BeatGrid;
  /** The violin part as written, for songs from sheet music. The others are made from the melody. */
  sheet?: Score;
  /**
   * The notes of the piano part of sheet music, in ticks. The backing is made from them each time the song opens,
   * rather than kept, which saves a few megabytes a minute.
   */
  piano?: PlacedNote[];
  /** Started here from an empty page, so measures, the key and the tempo can change. `sheet` is the empty page. */
  written?: boolean;
  /** What was sung or played into a song that is written here. */
  takes?: Take[];
  /**
   * The sound of those recordings, as WAV or Ogg Opus. Only the ones made since the song was opened: the others stay in
   * the library until something needs them.
   */
  voices?: Record<string, ArrayBuffer>;
  /** The recording. Songs from sheet music have none. */
  original?: Stereo;
  /** The accompaniment: from the recording, or the piano part of sheet music. Missing when there is none. */
  backing?: Stereo;
  /** The same recordings as they came compressed in a file, so they are kept as they are. */
  compressed?: Recordings;
  settings: PracticeSettings;
  /** Changes to the score. Each difficulty has its own notes, so each keeps its own changes. */
  edits?: Partial<Record<Difficulty, ScoreHistory>>;
  /** Only in this browser, so files don't have these two. Missing when no copy was saved. */
  copy?: Copy;
  /** The person was reminded to save a copy, and chose not to. */
  reminded?: boolean;
  /**
   * A ready-made piece that is open without being among the songs. `declined` is after "Not now". Never
   * written anywhere. See core/pieces/unkept.
   */
  unkept?: 'asking' | 'declined';
}
