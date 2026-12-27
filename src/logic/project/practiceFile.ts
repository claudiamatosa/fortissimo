import { SAMPLE_RATE, type Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import { decodeOwnWav, encodeWav } from '@claudiamatosa/fortissimo-core/audio/wav';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { LONGEST_SAVED } from '@/logic/audio/decode';
import { decodeSound, isCompressed } from '@/logic/audio/opus';
import { EngineError } from '@/logic/engine/types';
import { withOwnAccompaniment } from './accompaniment';
import { withOwnTime } from './newSong';
import { withPianoBacking } from './piano';
import { type Details, MOST_TAKES, readDetails } from './readDetails';
import type { Project, Recordings } from './types';

/** What saved songs are called. */
export const FILE_ENDING = '.fortissimo';
export const ACCEPTED_FILES = FILE_ENDING;

/**
 * Version 6 added the metronome with the original recording, version 7 songs written from an empty page, and version 8
 * sheet music that lasts longer than ten minutes with its slow movements.
 */
const VERSION = 8;
const VERSION_OF_COMPOSED = 7;
/** Other songs still open in the version of the app before that, unless something was composed in them. */
const VERSION_OF_OTHERS = 6;
/** The first version since the app stopped being called Counterpoint. Files from before don't open. */
const FIRST_VERSION = 5;

/** The most each part can take when unpacked. A small file can unpack to more than a computer's memory. */
const WAV_BYTES = 44 + (LONGEST_SAVED + 1) * SAMPLE_RATE * 4;
/** Three times what ten minutes take, as the size depends on the sound. */
const OPUS_BYTES = 40_000_000;
const LARGEST: Record<string, number> = {
  'project.json': 64_000_000,
  'original.wav': WAV_BYTES,
  'backing.wav': WAV_BYTES,
  'original.opus': OPUS_BYTES,
  'backing.opus': OPUS_BYTES,
};
/** Recordings in a song that is written here, such as `voice/1f2e.opus`. */
const VOICE = /^voice\/([\w-]{1,40})\.(opus|wav)$/;
/** All of them together, which is about half an hour of WAV. */
const VOICES_BYTES = 160_000_000;
export const LARGEST_FILE = Object.values(LARGEST).reduce((sum, bytes) => sum + bytes) + VOICES_BYTES;

/** `sounds` are the recordings as the browser keeps them. The compressed ones are copied, never compressed again. */
/** The latest ones first, up to what can be opened again. */
function voiceFiles({ takes = [] }: Project, voices: Record<string, ArrayBuffer>) {
  const files: Record<string, Uint8Array> = {};
  let bytes = 0;
  for (const { id } of takes.toReversed()) {
    const voice = voices[id];
    if (!voice || bytes + voice.byteLength > VOICES_BYTES) continue;
    bytes += voice.byteLength;
    files[`voice/${id}.${isCompressed(voice) ? 'opus' : 'wav'}`] = new Uint8Array(voice);
  }
  return files;
}

export function savePracticeFile(
  project: Project,
  sounds: Recordings = project.compressed ?? {},
  voices: Record<string, ArrayBuffer> = project.voices ?? {},
): Blob {
  const {
    id: _,
    original,
    backing,
    compressed: __,
    voices: _v,
    copy: _c,
    reminded: _r,
    unkept: _u,
    ...details
  } = project;
  const recording = (kind: keyof Recordings, sound?: Stereo) => {
    const kept = sounds[kind];
    if (kept && isCompressed(kept)) return { [`${kind}.opus`]: new Uint8Array(kept) };
    // One channel where both are the same, such as the piano made from sheet music.
    const right = sound?.right === sound?.left ? undefined : sound?.right;
    return sound && { [`${kind}.wav`]: new Uint8Array(encodeWav(sound.left, right, SAMPLE_RATE)) };
  };
  const zip = zipSync(
    {
      'project.json': [strToU8(JSON.stringify({ version: versionFor(project), ...details })), { level: 6 }],
      ...recording('original', original),
      // The piano of sheet music is made again from its notes, which are in project.json.
      ...(!project.piano && recording('backing', backing)),
      ...voiceFiles(project, voices),
    },
    // Recordings hardly shrink, and trying froze the page for seconds.
    { level: 0 },
  );
  return new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' });
}

/**
 * The song joins this browser's library as a new one, even if it was saved from here.
 * The file may come from anyone, so nothing in it is used before it is checked.
 */
export async function openPracticeFile(file: Blob): Promise<Project> {
  if (file.size > LARGEST_FILE) throw new EngineError('not-practice');
  let details: Details;
  const recordings: Pick<Project, 'original' | 'backing'> = {};
  const compressed: Recordings = {};
  const voices: Record<string, ArrayBuffer> = {};
  try {
    const seen = new Set<string>();
    let spoken = 0;
    let voiceCount = 0;
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: ({ name, size, originalSize, compression }) => {
        const isVoice = VOICE.test(name);
        if (!isVoice && !Object.hasOwn(LARGEST, name)) return false;
        // A part that isn't compressed is copied by its real size, and many could share the same bytes.
        if (compression === 0 && size !== originalSize) throw new Error(`${name} has the wrong size`);
        if (isVoice) {
          spoken += originalSize;
          if (++voiceCount > MOST_TAKES) throw new Error('too many voices');
        }
        if (isVoice ? spoken > VOICES_BYTES : originalSize > LARGEST[name]) return false;
        // Each repeat would take as much memory again.
        if (seen.has(name)) throw new Error(`${name} is there twice`);
        seen.add(name);
        return true;
      },
    });
    const saved = JSON.parse(strFromU8(files['project.json']));
    if (saved.version > VERSION) throw new EngineError('newer-practice');
    if (!(saved.version >= FIRST_VERSION)) throw new Error('Older version');
    details = readDetails(saved);
    for (const { id } of details.takes ?? []) {
      const voice = files[`voice/${id}.opus`] ?? files[`voice/${id}.wav`];
      if (voice) voices[id] = voice.slice().buffer;
    }
    // Songs from recordings always have both. Songs from sheet music have no original, and a backing only with a piano.
    for (const kind of ['original', 'backing'] as const) {
      const wav = files[`${kind}.wav`];
      const opus = files[`${kind}.opus`];
      if (wav && opus) throw new Error(`${kind} is there twice`);
      if (!wav && !opus && !details.sheet) throw new Error('Recordings missing');
      if (wav) recordings[kind] = decodeOwnWav(wav);
      if (!opus) continue;
      const file = opus.slice().buffer;
      if (!isCompressed(file)) throw new Error(`${kind} is not Opus`);
      recordings[kind] = await decodeSound(opus);
      compressed[kind] = file;
    }
  } catch (error) {
    throw error instanceof EngineError ? error : new EngineError('not-practice', String(error));
  }
  return withOwnTime(
    withOwnAccompaniment(
      withPianoBacking({
        ...details,
        id: crypto.randomUUID(),
        ...recordings,
        ...((compressed.original || compressed.backing) && { compressed }),
        ...(Object.keys(voices).length > 0 && { voices }),
      }),
    ),
  );
}

/** The earliest version that can read it, so that it opens in as many versions of the app as possible. */
function versionFor(project: Project) {
  if (project.duration > LONGEST_SAVED) return VERSION;
  return isComposed(project) ? VERSION_OF_COMPOSED : VERSION_OF_OTHERS;
}

/** Written here, with something only Compose adds, or with a piano kept as notes: the version before can't read those. */
function isComposed({ written, takes, edits, piano }: Project) {
  const versions = Object.values(edits ?? {}).flatMap((history) => [
    history.present,
    ...history.past,
    ...history.future,
  ]);
  return (
    Boolean(written) ||
    takes !== undefined ||
    piano !== undefined ||
    versions.some((version) => version && ['key', 'second', 'pieces', 'ideas'].some((part) => part in version))
  );
}
