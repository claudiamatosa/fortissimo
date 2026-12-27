import { SAMPLE_RATE, type Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import { encodeWav } from '@claudiamatosa/fortissimo-core/audio/wav';
import { findKey, makeScore } from '@claudiamatosa/fortissimo-core/score/score';
import type { Key, Score } from '@claudiamatosa/fortissimo-core/score/types';
import { decodeSound } from '@/logic/audio/opus';
import { keepSongs } from '@/logic/install/persist';
import { withOwnAccompaniment } from './accompaniment';
import { outdated, withCopy } from './copy';
import { applyHistory, changeCount } from './history';
import { inTicks } from './inTicks';
import { withPianoBacking } from './piano';
import { withPieces } from './takes';
import type { Copy, Project, Recordings, SongDetails } from './types';

export interface SavedSong {
  id: string;
  title: string;
  /** In seconds. */
  duration: number;
  changes: number;
  composer?: string;
  /** The page the music came from. */
  link?: string;
  /** The piece of the catalogue that it was made from. */
  starter?: string;
  fromSheet: boolean;
  /** Started here from an empty page. */
  written?: boolean;
  /** For two violins. */
  duet?: boolean;
  key: Key;
  /** Quarter notes a minute, at the speed chosen for practice. */
  bpm: number;
  /** When it was last opened or changed, in milliseconds since 1970. */
  openedAt: number;
  /** Where practice stopped, counted from 1. Missing before it has started. */
  measure?: number;
  finished?: boolean;
  /** When it was added, in milliseconds since 1970. */
  addedAt: number;
  /** The last file that was saved of it, if any. */
  copy?: Copy;
  /** The score as it is now. Worked out when asked for, as that takes a moment. */
  score: () => Score;
  /** Space the audio takes. Everything else is tiny. */
  bytes: number;
}

/** Songs kept between visits. */
export interface Library {
  /** Latest first. */
  list: () => Promise<SavedSong[]>;
  /** `isOpening: false` only reads it, as for saving a copy, so it keeps its place in the list. */
  open: (id: string, options?: { isOpening?: boolean }) => Promise<Project | undefined>;
  save: (project: Project) => Promise<void>;
  edit: (id: string, details: SongDetails) => Promise<void>;
  /** Notes that a file was saved of a song that isn't open. */
  copied: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  /** The recordings as they are kept. */
  sounds: (id: string) => Promise<Recordings | undefined>;
  /** The sound of what was sung into a song, by the name of each recording. */
  voices: (id: string) => Promise<Record<string, ArrayBuffer>>;
  /** Puts compressed recordings in the place of WAV. Says whether it did: not when the song has gone, for one. */
  shrink: (id: string, compressed: Recordings) => Promise<boolean>;
}

/** Songs from before `openedAt` was kept have only `changedAt`. */
type Details = Omit<Project, 'original' | 'backing' | 'compressed' | 'voices'> & {
  /** How much space each of `voices` takes. Part of `bytes`. */
  voiceBytes?: Record<string, number>;
  changedAt: number;
  openedAt?: number;
  /** Missing for songs from before this was kept, until their next change. */
  addedAt?: number;
  bytes: number;
};
/** Songs saved since scores count in ticks have `ticks`. */
type Saved = Details & { ticks?: true };
/**
 * Songs from sheet music have no original, and a backing only when there is a piano part. Compressed recordings are in
 * a place of their own: a tab with an older version of the app would play them as loud noise.
 */
interface Audio extends Recordings {
  opus?: Recordings;
}
const KINDS = ['original', 'backing'] as const;

const recordingsOf = ({ original, backing, opus }: Audio): Recordings => ({
  ...((opus?.original ?? original) && { original: opus?.original ?? original }),
  ...((opus?.backing ?? backing) && { backing: opus?.backing ?? backing }),
});
const sizeOf = (audio: Audio) => {
  const { original, backing } = recordingsOf(audio);
  return (original?.byteLength ?? 0) + (backing?.byteLength ?? 0);
};

/** Chrome takes at most 133 MB in one value, which the two recordings of a song of seven minutes pass together. */
const LARGEST_VALUE = 100_000_000;
const backingKey = (id: string) => `${id}/backing`;

/** The recordings of a song, wherever they are. */
async function readAudio(audio: IDBObjectStore, id: string): Promise<Audio | undefined> {
  const [sound, apart] = await Promise.all([
    result<Audio | undefined>(audio.get(id)),
    result<Audio | undefined>(audio.get(backingKey(id))),
  ]);
  return sound && { ...sound, ...apart, opus: { ...sound.opus, ...apart?.opus } };
}

/** Both recordings are in one value, as always, unless they are too large. Then the backing gets its own. */
async function writeAudio(audio: IDBObjectStore, id: string, sound: Audio) {
  if (sizeOf(sound) <= LARGEST_VALUE) {
    await Promise.all([result(audio.put(sound, id)), result(audio.delete(backingKey(id)))]);
    return;
  }
  const only = (kind: (typeof KINDS)[number]): Audio => ({
    ...(sound[kind] && { [kind]: sound[kind] }),
    ...(sound.opus?.[kind] && { opus: { [kind]: sound.opus[kind] } }),
  });
  await Promise.all([result(audio.put(only('original'), id)), result(audio.put(only('backing'), backingKey(id)))]);
}

/** Each in a place of its own, so that a new one doesn't write the others again. */
const voiceKey = (id: string, take: string) => `${id}/voice/${take}`;
const voicesOf = (id: string) => IDBKeyRange.bound(voiceKey(id, ''), voiceKey(id, '\uffff'));
const total = (bytes: Record<string, number> = {}) => Object.values(bytes).reduce((sum, b) => sum + b, 0);

/** Keeps new voices, and lets go of those that the song no longer has. Says how much space each takes. */
async function writeVoices(
  audio: IDBObjectStore,
  { id, takes = [], voices = {} }: Pick<Project, 'id' | 'takes' | 'voices'>,
  before: Record<string, number> = {},
) {
  const after: Record<string, number> = {};
  for (const { id: take } of takes) {
    const voice = voices[take];
    if (voice && voice.byteLength !== before[take]) await result(audio.put(voice, voiceKey(id, take)));
    if (voice || before[take]) after[take] = voice?.byteLength ?? before[take];
  }
  for (const take of Object.keys(before)) if (!after[take]) await result(audio.delete(voiceKey(id, take)));
  return after;
}

const DETAILS = 'songs';
const AUDIO = 'audio';

/**
 * IndexedDB, because localStorage holds about 5 MB and the audio of a new song is often 70 MB.
 * Audio is kept apart and written twice at most, as WAV and then compressed; details are written after every change.
 */
export function browserLibrary(): Library {
  let database: Promise<IDBDatabase> | undefined;
  const connect = () => {
    database ??= new Promise<IDBDatabase>((resolve, reject) => {
      // The app's first name. Another one here would lose everyone's songs.
      const request = indexedDB.open('counterpart', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(DETAILS, { keyPath: 'id' });
        request.result.createObjectStore(AUDIO);
      };
      request.onsuccess = () => {
        // Closing lets another tab update the database; the next use connects again.
        request.result.onversionchange = () => {
          request.result.close();
          database = undefined;
        };
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    }).catch((error) => {
      database = undefined;
      throw error;
    });
    return database;
  };

  /** Runs `work` as one step that either happens completely or not at all. */
  const transact = async <T>(
    mode: IDBTransactionMode,
    work: (details: IDBObjectStore, audio: IDBObjectStore) => Promise<T>,
  ): Promise<T> => {
    const transaction = (await connect()).transaction([DETAILS, AUDIO], mode);
    const finished = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    finished.catch(() => {});
    try {
      const result = await work(transaction.objectStore(DETAILS), transaction.objectStore(AUDIO));
      await finished;
      return result;
    } catch (error) {
      try {
        transaction.abort();
      } catch {
        // It had already stopped by itself.
      }
      throw error ?? transaction.error;
    }
  };

  return {
    list: () =>
      transact('readonly', async (details) => {
        const songs = await result<Saved[]>(details.getAll());
        return songs.map(describe).sort((a, b) => b.openedAt - a.openedAt);
      }),

    open: async (id, { isOpening = true } = {}) => {
      const [song, sound] = await transact('readonly', (details, audio) =>
        Promise.all([result<Saved | undefined>(details.get(id)), readAudio(audio, id)]),
      );
      if (!song || !sound) return undefined;
      // Only for the order of the list, so a full disk must not stop the song from opening.
      if (isOpening)
        await transact('readwrite', async (details) => {
          const now = await result<Saved | undefined>(details.get(id));
          if (now) await result(details.put({ ...now, openedAt: Date.now() }));
        }).catch(() => {});
      const kept = recordingsOf(sound);
      const original = kept.original && (await decodeSound(new Uint8Array(kept.original)));
      const backing = kept.backing && (await decodeSound(new Uint8Array(kept.backing)));
      // Songs saved before scores counted in ticks count in sixteenths. They are saved in ticks on their next change.
      const {
        changedAt: _,
        openedAt: __,
        addedAt: _a,
        bytes: ___,
        ticks: ____,
        voiceBytes: _v,
        ...project
      } = current(song);
      return withPieces(
        withOwnAccompaniment(
          withPianoBacking({
            ...project,
            ...(original && { original }),
            ...(backing && { backing }),
          }),
        ),
      );
    },

    save: async ({ original, backing, compressed, voices, ...project }) => {
      await transact('readwrite', async (details, audio) => {
        const before = await result<Details | undefined>(details.get(project.id));
        const voiceBytes = await writeVoices(audio, { ...project, voices }, before?.voiceBytes);
        const put = (recordings: number) =>
          details.put({
            ...project,
            ...(total(voiceBytes) > 0 && { voiceBytes }),
            changedAt: Date.now(),
            openedAt: Date.now(),
            addedAt: before ? addedAt(before) : Date.now(),
            bytes: recordings + total(voiceBytes),
            ticks: true,
          } satisfies Saved);
        if (await result(audio.getKey(project.id))) {
          return void (await result(put((before?.bytes ?? 0) - total(before?.voiceBytes))));
        }
        // The piano of sheet music is made again from its notes, so only a backing that came with the song is kept.
        const kept = project.piano ? undefined : backing;
        const sound: Audio = {
          ...(original && !compressed?.original && { original: toWav(original) }),
          ...(kept && !compressed?.backing && { backing: toWav(kept) }),
          ...(compressed && { opus: compressed }),
        };
        put(sizeOf(sound));
        await writeAudio(audio, project.id, sound);
      });
      // Asks the browser not to clear songs by itself when space runs low.
      void keepSongs();
    },

    edit: (id, { title, composer, link }) =>
      transact('readwrite', async (details) => {
        const song = await result<Details | undefined>(details.get(id));
        if (song) await result(details.put(outdated({ ...song, title, composer, link })));
      }),

    copied: (id) =>
      transact('readwrite', async (details) => {
        const song = await result<Details | undefined>(details.get(id));
        if (song) await result(details.put(withCopy(song)));
      }),

    remove: (id) =>
      transact('readwrite', async (details, audio) => {
        await Promise.all([
          result(details.delete(id)),
          result(audio.delete(id)),
          result(audio.delete(backingKey(id))),
          result(audio.delete(voicesOf(id))),
        ]);
      }),

    sounds: async (id) => {
      const sound = await transact('readonly', (_, audio) => readAudio(audio, id));
      return sound && recordingsOf(sound);
    },

    voices: (id) =>
      transact('readonly', async (_, audio) => {
        const [keys, voices] = await Promise.all([
          result(audio.getAllKeys(voicesOf(id))),
          result<ArrayBuffer[]>(audio.getAll(voicesOf(id))),
        ]);
        return Object.fromEntries(voices.map((voice, i) => [String(keys[i]).slice(voiceKey(id, '').length), voice]));
      }),

    shrink: (id, compressed) =>
      transact('readwrite', async (details, audio) => {
        const [song, sound] = await Promise.all([result<Details | undefined>(details.get(id)), readAudio(audio, id)]);
        if (!song || !sound) return false;
        const next: Audio = { ...sound, opus: { ...sound.opus } };
        let isChanged = false;
        for (const kind of KINDS) {
          if (!compressed[kind] || !next[kind]) continue;
          next.opus![kind] = compressed[kind];
          delete next[kind];
          isChanged = true;
        }
        if (!isChanged) return false;
        await writeAudio(audio, id, next);
        await result(details.put({ ...song, bytes: sizeOf(next) + total(song.voiceBytes) }));
        return true;
      }),
  };
}

const addedAt = (song: Pick<Details, 'addedAt' | 'changedAt'>) => song.addedAt ?? song.changedAt;

const current = (song: Saved) => (song.ticks ? song : inTicks(song)) as Saved;

function describe(saved: Saved): SavedSong {
  const {
    id,
    title,
    composer,
    link,
    starter,
    duration,
    melody,
    grid,
    written,
    settings,
    edits,
    changedAt,
    openedAt,
    bytes,
    copy,
  } = saved;
  // A song written here can have changed its key and tempo since the empty page.
  const sheet = saved.sheet && (written ? applyHistory(saved.sheet, edits?.[settings.difficulty]) : saved.sheet);
  const { speeds, speed = 1, measure, finished } = settings;
  return {
    id,
    title,
    duration,
    changes: Object.values(edits ?? {}).reduce((sum, history) => sum + changeCount(history), 0),
    ...(composer && { composer }),
    ...(link && { link }),
    ...(starter && { starter }),
    fromSheet: Boolean(sheet),
    ...(written && { written }),
    ...(sheet?.other && { duet: true }),
    key: sheet?.key ?? findKey(melody),
    bpm: (sheet?.bpm ?? grid.bpm) * (speeds?.[0] ?? speed),
    openedAt: openedAt ?? changedAt,
    ...(measure && { measure }),
    ...(finished && { finished }),
    addedAt: addedAt(saved),
    ...(copy && { copy }),
    bytes,
    score: () => {
      const { sheet, edits } = current(saved);
      return applyHistory(sheet ?? makeScore(melody, grid, settings.difficulty), edits?.[settings.difficulty]);
    },
  };
}

const result = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** One channel where both are the same, such as the piano made from sheet music: half the space. */
const toWav = ({ left, right }: Stereo) => encodeWav(left, right === left ? undefined : right, SAMPLE_RATE);
