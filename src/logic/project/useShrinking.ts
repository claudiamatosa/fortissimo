import { SAMPLE_RATE, type Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import { encodeWav } from '@claudiamatosa/fortissimo-core/audio/wav';
import { useEffect, useRef } from 'react';
import { canCompress, compress, isCompressed } from '@/logic/audio/opus';
import type { Library } from './library';
import type { Project, Recordings } from './types';

const TOOLS = { canCompress, compress };

const about = (recording?: ArrayBuffer) =>
  recording && { isCompressed: isCompressed(recording), bytes: recording.byteLength };
/** Such as the piano made from sheet music, which needs one channel, not two. */
const isSameOnBothSides = ({ left, right }: Stereo) =>
  left === right || (left.length === right.length && left.every((sample, i) => sample === right[i]));
/** WAV with two channels takes four bytes for each sample, after a header of 44. */
const isTwoChannels = (bytes: number, { left }: Stereo) => bytes > 44 + 2 * left.length;

/** What there is to do, without holding on to the recordings: together they can take 200 MB. */
const summary = (kept?: Recordings) => kept && { original: about(kept.original), backing: about(kept.backing) };

/**
 * Compresses the recordings of the open song in the background once it is saved, which takes a few seconds and a tenth
 * of the space. A recording that can't be compressed well stays as it is, so nothing here can lose one.
 */
export function useShrinking(
  library: Library,
  project: Project | undefined,
  isSaved: boolean,
  onShrunk: () => void,
  tools: typeof TOOLS = TOOLS,
) {
  const id = project?.id;
  const song = useRef(project);
  song.current = project;
  const shrunk = useRef(onShrunk);
  shrunk.current = onShrunk;
  /** Whether this browser can, once it has been tried. */
  const able = useRef<Promise<boolean>>(undefined);
  const working = useRef<{ id: string; controller: AbortController }>(undefined);

  // Stops with the song, but not when the song only changes.
  useEffect(
    () => () => {
      if (working.current?.id === id) working.current?.controller.abort();
      working.current = undefined;
    },
    [id],
  );

  useEffect(() => {
    if (!id || !isSaved || working.current) return;
    // The piano of sheet music isn't kept, as it is made again from its notes.
    const { original, piano } = song.current ?? {};
    const backing = piano ? undefined : song.current?.backing;
    if (!original && !backing) return;
    const controller = new AbortController();
    const { signal } = controller;
    working.current = { id, controller };
    const work = async () => {
      able.current ??= tools.canCompress();
      if (signal.aborted) return;
      if (!(await able.current)) return keepOnce();
      const kept = await library.sounds(id).then(summary);
      if (!kept) {
        // Not written yet: the next save starts this again.
        if (working.current?.controller === controller) working.current = undefined;
        return;
      }
      for (const [kind, recording] of [
        ['original', original],
        ['backing', backing],
      ] as const) {
        const before = kept[kind];
        if (signal.aborted) return;
        if (!recording || !before || before.isCompressed) continue;
        try {
          const file = await tools.compress(recording, signal);
          if (signal.aborted) return;
          if (file && file.byteLength < before.bytes && (await library.shrink(id, { [kind]: file }))) shrunk.current();
        } catch (error) {
          if (signal.aborted) return;
          console.warn(`The ${kind} stays as it is`, error);
        }
      }
    };
    /** Where the browser can't compress, a recording the same on both sides at least takes half the space. */
    const keepOnce = async () => {
      const same = (['original', 'backing'] as const).filter((kind) => {
        const recording = kind === 'original' ? original : backing;
        return recording && isSameOnBothSides(recording);
      });
      if (!same.length) return;
      const kept = await library.sounds(id).then(summary);
      for (const kind of same) {
        const recording = (kind === 'original' ? original : backing)!;
        const before = kept?.[kind];
        if (signal.aborted) return;
        if (!before || before.isCompressed || !isTwoChannels(before.bytes, recording)) continue;
        const file = encodeWav(recording.left, undefined, SAMPLE_RATE);
        if (await library.shrink(id, { [kind]: file })) shrunk.current();
      }
    };
    work().catch((error) => console.warn('The recordings stay as they are', error));
  }, [id, isSaved, library, tools]);
}
