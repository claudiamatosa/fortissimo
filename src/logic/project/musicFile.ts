import { strFromU8, strToU8, unzipSync, Zip, ZipPassThrough } from 'fflate';
import { EngineError } from '@/logic/engine/types';
import { LARGEST_FILE, openPracticeFile } from './practiceFile';
import type { Project } from './types';

/**
 * Several pieces in one file: each as the file it would be alone, and a list of them. The list has what tells whether
 * a piece is already in a library, so that nothing has to be unpacked to ask the person what to add.
 */
const LIST = 'music.json';
const VERSION = 1;
/** More than anyone keeps, and few enough to list. */
export const MOST_PIECES = 1000;
const LARGEST_LIST = 2_000_000;
const pieceName = (index: number) => `pieces/${index}.fortissimo`;

export interface PieceInFile {
  /** Its place in the library it was saved from, which it keeps in the next one. */
  id: string;
  title: string;
  /** The same for two copies of a piece with the same name, notes and recordings of ideas. See markOf. */
  mark: string;
}

export interface MusicFile {
  /** When it was saved, in milliseconds since 1970. */
  savedAt: number;
  pieces: PieceInFile[];
  /** Unpacks one piece, as a song that isn't in any library yet. */
  open: (index: number) => Promise<Project>;
}

/** The same text for the same values, whatever order they were written in. */
const inOrder = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(inOrder)
    : value && typeof value === 'object'
      ? Object.fromEntries(
          Object.entries(value)
            .filter(([, part]) => part !== undefined)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([key, part]) => [key, inOrder(part)]),
        )
      : value;

/**
 * A fingerprint of what makes a piece differ from another copy of it: the name, the composer, the link, the notes as they are
 * now at each level, and which recordings were sung into it. The speed, the place and other settings don't count, and
 * neither does what can be undone.
 */
export async function markOf({ title, composer, link, written, takes, edits }: Project): Promise<string> {
  const notes = Object.fromEntries(Object.entries(edits ?? {}).map(([level, history]) => [level, history?.present]));
  const text = JSON.stringify(inOrder({ title, composer, link, written, takes: takes?.map(({ id }) => id), notes }));
  const hash = await crypto.subtle.digest('SHA-256', strToU8(text) as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Builds the file a piece at a time, so that only one of them is being packed at any moment. */
export function startMusicFile() {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const pieces: PieceInFile[] = [];
  const zip = new Zip((error, chunk) => {
    if (error) throw error;
    parts.push(chunk as Uint8Array<ArrayBuffer>);
  });
  // Recordings hardly shrink, so nothing is compressed again.
  const put = (name: string, bytes: Uint8Array) => {
    const entry = new ZipPassThrough(name);
    zip.add(entry);
    entry.push(bytes, true);
  };
  return {
    /** `file` is the piece as savePracticeFile makes it. */
    async add(piece: PieceInFile, file: Blob) {
      put(pieceName(pieces.length), new Uint8Array(await file.arrayBuffer()));
      pieces.push(piece);
    },
    finish(): Blob {
      put(LIST, strToU8(JSON.stringify({ version: VERSION, savedAt: Date.now(), pieces })));
      zip.end();
      return new Blob(parts, { type: 'application/octet-stream' });
    },
  };
}

const ID = /^[\w-]{1,64}$/;
const MARK = /^[0-9a-f]{64}$/;

/** The file may come from anyone, so the list is checked before any of it is shown. */
function readList(text: string): Pick<MusicFile, 'savedAt' | 'pieces'> {
  const list: unknown = JSON.parse(text);
  if (!list || typeof list !== 'object') throw new Error('No list');
  const { version, savedAt, pieces } = list as Record<string, unknown>;
  if (typeof version === 'number' && version > VERSION) throw new EngineError('newer-practice');
  if (version !== VERSION) throw new Error('Unknown version');
  if (typeof savedAt !== 'number' || !Number.isFinite(savedAt)) throw new Error('No date');
  if (!Array.isArray(pieces) || pieces.length === 0 || pieces.length > MOST_PIECES) throw new Error('No pieces');
  const seen = new Set<string>();
  return {
    savedAt,
    pieces: pieces.map((piece: unknown) => {
      const { id, title, mark } = (piece ?? {}) as Record<string, unknown>;
      if (typeof id !== 'string' || !ID.test(id) || seen.has(id)) throw new Error('A piece has no place of its own');
      if (typeof title !== 'string' || typeof mark !== 'string' || !MARK.test(mark))
        throw new Error('A piece is unclear');
      seen.add(id);
      return { id, title: title.slice(0, 300), mark };
    }),
  };
}

/**
 * Reads the list of a file with several pieces. Gives nothing for any other file, such as a single song, which
 * openPracticeFile opens or explains.
 */
export async function readMusicFile(file: Blob): Promise<MusicFile | undefined> {
  let bytes: Uint8Array;
  let list: Uint8Array | undefined;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
    list = unzipSync(bytes, {
      filter: ({ name, originalSize }) => name === LIST && originalSize <= LARGEST_LIST,
    })[LIST];
  } catch {
    return undefined;
  }
  if (!list) return undefined;
  let read: Pick<MusicFile, 'savedAt' | 'pieces'>;
  try {
    read = readList(strFromU8(list));
  } catch (error) {
    throw error instanceof EngineError ? error : new EngineError('not-practice', String(error));
  }
  return {
    ...read,
    open: async (index) => {
      const name = pieceName(index);
      let piece: Uint8Array | undefined;
      try {
        piece = unzipSync(bytes, {
          filter: ({ name: found, size, originalSize, compression }) => {
            if (found !== name) return false;
            // A small file can unpack to more than a computer's memory, or share its bytes among many parts.
            if (originalSize > LARGEST_FILE || (compression === 0 && size !== originalSize))
              throw new Error(`${name} has the wrong size`);
            return true;
          },
        })[name];
      } catch (error) {
        throw new EngineError('not-practice', String(error));
      }
      if (!piece) throw new EngineError('not-practice', `${name} is missing`);
      return openPracticeFile(new Blob([piece as Uint8Array<ArrayBuffer>]));
    },
  };
}

/** A name for a piece kept beside another of the same name: "Minuet (2)", or the next number that is free. */
export function nameBeside(title: string, taken: string[]): string {
  for (let number = 2; ; number++) {
    const name = `${title} (${number})`;
    if (!taken.includes(name)) return name;
  }
}
