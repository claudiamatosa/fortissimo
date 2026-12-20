import type { Stereo } from '@/core/audio/types';

/**
 * Separation keeps four full-length tracks in memory, which grows with the song. Separating two minutes at a time,
 * each part in a worker of its own, keeps the most memory used near that of a two-minute song.
 */
export const PART_SECONDS = 120;
/** Each part reaches this far into the next, so that the voice can be crossfaded instead of cut. */
export const OVERLAP_SECONDS = 5;
/** A remainder shorter than this joins the part before, rather than become a part of its own. */
const SHORTEST_REMAINDER_SECONDS = 30;

/** Samples of the song a part covers, its overlap included. */
export interface Part {
  start: number;
  end: number;
}

export function partsOf(length: number, sampleRate: number): Part[] {
  const core = PART_SECONDS * sampleRate;
  const overlap = OVERLAP_SECONDS * sampleRate;
  const count = Math.max(1, Math.ceil((length - SHORTEST_REMAINDER_SECONDS * sampleRate) / core));
  return Array.from({ length: count }, (_, i) => ({
    start: Math.max(0, i * core - overlap),
    end: i === count - 1 ? length : Math.min(length, (i + 1) * core + overlap),
  }));
}

/** The voice of the whole song from the voices of its parts, faded from one part into the next where they overlap. */
export function joinParts(parts: { part: Part; vocals: Stereo }[], length: number): Stereo {
  const joined = { left: new Float32Array(length), right: new Float32Array(length) };
  parts.forEach(({ part, vocals }, i) => {
    const before = parts[i - 1]?.part;
    const after = parts[i + 1]?.part;
    // Where this part overlaps the one before, it fades in; where it overlaps the one after, it fades out.
    const fadeIn = before ? before.end - part.start : 0;
    const fadeOut = after ? part.end - after.start : 0;
    const size = part.end - part.start;
    for (let at = 0; at < size; at++) {
      const weight = Math.min(1, fadeIn ? at / fadeIn : 1, fadeOut ? (size - at) / fadeOut : 1);
      joined.left[part.start + at] += vocals.left[at] * weight;
      joined.right[part.start + at] += vocals.right[at] * weight;
    }
  });
  return joined;
}
