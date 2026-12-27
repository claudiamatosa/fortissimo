import { SAMPLE_RATE } from '@claudiamatosa/fortissimo-core/audio/types';
import { rateOf } from '@claudiamatosa/fortissimo-core/audio/wav';
import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { forViolin, openViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import { canCompress, compress, decodeSound, isCompressed } from '@/logic/audio/opus';
import { atRate } from '@/logic/audio/recorder';
import { pieceOf, type VoicePiece, withinScore, withPiece } from '@/logic/recording/pieces';
import type { Take } from '@/logic/recording/take';
import { outdated } from './copy';
import { inOwnTime, recordPage, type ScoreHistory, takesIn } from './history';
import type { KeptChange } from './kept';
import { hasRoom } from './limits';
import { withOwnTime } from './newSong';
import type { Project } from './types';

/** Only the recordings that some version of the score still has, and their sounds. */
export function withOwnTakes(song: Project): Project {
  if (!song.takes) return song;
  const used = new Set(Object.values(song.edits ?? {}).flatMap((history) => [...takesIn(history)]));
  const takes = song.takes.filter((take) => used.has(take.id));
  if (takes.length === song.takes.length) return song;
  const voices = Object.fromEntries(Object.entries(song.voices ?? {}).filter(([id]) => used.has(id)));
  return { ...song, takes, voices };
}

/** Writes a recording into a song, for the open violin. It takes the place of what was recorded in its measures. */
export function withTake(song: Project, score: Score, take: Take, sound?: ArrayBuffer): Project {
  const { difficulty } = song.settings;
  const history = song.edits?.[difficulty];
  const pieces = withPiece(history?.present?.pieces ?? [], forViolin(pieceOf(score, take), openViolin(score)));
  const page = recordPage(history, score, { pieces, sameStep: !sound });
  // An imported song keeps the measures and tempo of its recording or file.
  const next = song.written ? page : (inOwnTime(page, score) ?? history ?? page);
  return outdated(
    withOwnTakes(
      withOwnTime({
        ...song,
        edits: { ...song.edits, [difficulty]: next },
        takes: [...(song.takes ?? []).filter((t) => t.id !== take.id), take],
        ...(sound && { voices: { ...song.voices, [take.id]: sound } }),
      }),
    ),
  );
}

/** The same for an idea, which `change` writes. The page, as it is open, stays as it is. */
export function withIdeaTake(song: Project, page: Score, change: KeptChange, take: Take, sound?: ArrayBuffer): Project {
  const { difficulty } = song.settings;
  const history = song.edits?.[difficulty];
  const changed = change(history, page);
  const next = changed && !song.written ? inOwnTime(changed, page) : changed;
  if (!next || !hasRoom(next.present)) return song;
  return outdated(
    withOwnTakes({
      ...song,
      edits: { ...song.edits, [difficulty]: next },
      takes: [...(song.takes ?? []).filter((t) => t.id !== take.id), take],
      ...(sound && { voices: { ...song.voices, [take.id]: sound } }),
    }),
  );
}

/** Keeps the notes of a recording, and nothing else of it. */
export function withoutVoice(song: Project, id: string): Project {
  const { [id]: _, ...voices } = song.voices ?? {};
  return { ...song, takes: song.takes?.filter((take) => take.id !== id), voices };
}

/**
 * The sound of a recording, at the rate that songs have. A microphone has a rate of its own, which WAV keeps, so that
 * nothing has to be worked out before the sound is safe.
 */
export async function readVoice(file: ArrayBuffer): Promise<Float32Array> {
  const bytes = new Uint8Array(file);
  const { left } = await decodeSound(bytes);
  return isCompressed(file) ? left : atRate(left, rateOf(bytes), SAMPLE_RATE);
}

let able: Promise<boolean> | undefined;

/** A smaller file of the same sound, if this browser can make one. */
export async function compressVoice(sound: ArrayBuffer): Promise<ArrayBuffer | undefined> {
  able ??= canCompress();
  if (!(await able)) return undefined;
  const voice = await readVoice(sound);
  const file = await compress({ left: voice, right: voice }, new AbortController().signal);
  return file && file.byteLength < sound.byteLength ? file : undefined;
}

/** Songs from the day recording was made say which recordings a version has, and not where. */
export function withPieces(song: Project): Project {
  const { takes = [], sheet, edits } = song;
  if (!takes.length || !sheet || !edits) return song;
  const placed = <T extends ScoreHistory['present']>(version: T): T => {
    const { takes: names, ...rest } = (version ?? {}) as { takes?: string[] } & NonNullable<ScoreHistory['present']>;
    if (!names) return version;
    const score = { ...sheet, ...rest };
    const pieces = names
      .flatMap((name) => takes.find((take) => take.id === name) ?? [])
      .reduce<VoicePiece[]>((all, take) => withPiece(all, pieceOf(score, take)), []);
    return { ...rest, pieces: withinScore(pieces, score) } as T;
  };
  const all = Object.entries(edits).map(([level, history]) => [
    level,
    {
      ...history,
      past: history.past.map(placed),
      present: placed(history.present),
      future: history.future.map(placed),
    },
  ]);
  return { ...song, edits: Object.fromEntries(all) };
}
