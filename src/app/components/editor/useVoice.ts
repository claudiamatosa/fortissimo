import { SAMPLE_RATE } from '@claudiamatosa/fortissimo-core/audio/types';
import { barStart } from '@claudiamatosa/fortissimo-core/score/bars';
import { temposOf } from '@claudiamatosa/fortissimo-core/score/tempo';
import type { Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { isOf } from '@claudiamatosa/fortissimo-core/score/violins';
import { useEffect, useMemo, useState } from 'react';
import { arrangeSide } from '@/logic/audio/arrange';
import { lazyTrack, type Track } from '@/logic/audio/player';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { readVoice } from '@/logic/project/takes';
import type { VoicePiece } from '@/logic/recording/pieces';
import { linesOf, mixVoice, tracePitch, type VoicePoint } from '@/logic/recording/voice';

const NONE: VoicePiece[] = [];

/** What was recorded for the first violin, and for the second. */
export interface VoiceTracks {
  voice?: Track;
  secondVoice?: Track;
}

interface Heard {
  sound: Float32Array;
  /** The pitch takes longer to work out, and comes later. */
  trace?: Float32Array;
}

export interface Voice {
  /** Something in this version of the score was recorded, and the sound is kept. */
  isThere: boolean;
  /** To play with each violin. Only worked out once it is heard. */
  tracks: VoiceTracks;
  /** To draw over the staff of each violin. */
  lines: Record<Violin, VoicePoint[][]>;
}

/** Reads each recording in turn. One that can't be read is left out, and the others are still read. */
export async function readEach<T>(
  ids: string[],
  read: (id: string) => Promise<T>,
  onRead: (id: string, value: T) => void,
  signal: AbortSignal,
) {
  for (const id of ids) {
    signal.throwIfAborted();
    try {
      onRead(id, await read(id));
    } catch (error) {
      if (signal.aborted) throw error;
      console.warn('A recording could not be read', error);
    }
  }
}

/** What was recorded in the open song, as one sound and as lines over the music. Only Compose wants it. */
export function useVoice(isWanted: boolean): Voice {
  const { readVoices } = useProjectStore();
  const { project, score, performance, ...open } = useOpenProject();
  const pieces = isWanted ? open.pieces : NONE;
  const takes = project.takes ?? [];
  const [heard, setHeard] = useState<Record<string, Heard>>({});
  const names = [...new Set(pieces.map((piece) => piece.take))].filter((id) => takes.some((take) => take.id === id));
  const missing = names.filter((id) => !heard[id]).join();

  // biome-ignore lint/correctness/useExhaustiveDependencies: only for recordings that were not read yet.
  useEffect(() => {
    if (!missing) return;
    const controller = new AbortController();
    const { signal } = controller;
    const read = async () => {
      const files = await readVoices();
      const ids = missing.split(',').filter((id) => files[id]);
      await readEach(
        ids,
        async (id) => {
          const sound = await readVoice(files[id]);
          return { sound, trace: await tracePitch(sound, signal) };
        },
        (id, read) => setHeard((before) => ({ ...before, [id]: read })),
        signal,
      );
    };
    read().catch((error) => {
      if (!signal.aborted) console.warn('A recording could not be read', error);
    });
    return () => controller.abort();
  }, [missing]);

  const { cuts, duration } = performance;
  // The beats of a song that is written here are made again with each change, so they are compared by their speeds.
  const timeKey = JSON.stringify([score.bpm, temposOf(score)]);
  const ready = names.filter((id) => heard[id]).join();
  const cutKey = JSON.stringify(cuts);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new track stops what is playing, so only for a new sound.
  const tracks = useMemo((): VoiceTracks => {
    const trackOf = (violin: Violin) => {
      const own = pieces.filter(isOf(violin));
      if (!own.some((piece) => heard[piece.take])) return undefined;
      const changes = (score.movements ?? []).map(({ measure }) => barStart(score, measure));
      return lazyTrack(SAMPLE_RATE, () => {
        const sounds = Object.fromEntries(Object.entries(heard).map(([id, { sound }]) => [id, sound]));
        const mixed = mixVoice(own, takes, sounds, { grid: project.grid, changes }, project.duration);
        return [cuts.length > 1 ? arrangeSide(mixed, cuts, duration) : mixed];
      });
    };
    const [voice, secondVoice] = [trackOf(1), trackOf(2)];
    return { ...(voice && { voice }), ...(secondVoice && { secondVoice }) };
  }, [ready, pieces, timeKey, project.duration, duration, cutKey]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: what was heard only grows by what is ready.
  const lines = useMemo(() => {
    const linesFor = (violin: Violin) =>
      pieces.filter(isOf(violin)).flatMap((piece) => {
        const take = takes.find((t) => t.id === piece.take);
        const trace = heard[piece.take]?.trace;
        return take && trace ? linesOf(piece, take, trace) : [];
      });
    return { 1: linesFor(1), 2: linesFor(2) };
  }, [ready, pieces, project.takes]);
  return { isThere: names.length > 0, tracks, lines };
}
