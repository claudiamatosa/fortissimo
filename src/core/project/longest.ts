import { MAX_SECONDS } from '@claudiamatosa/fortissimo-core/audio/limits';
import { secondsLong } from '@claudiamatosa/fortissimo-core/score/tempo';
import { TICKS_PER_QUARTER } from '@claudiamatosa/fortissimo-core/score/ticks';
import type { Score } from '@claudiamatosa/fortissimo-core/score/types';

/** Time for the last notes to ring after the final bar line, in seconds. */
export const RING = 2;

/**
 * Whether a song that is written here is short enough to be kept. Its sound is worked out from the measures and the
 * tempo, so without this a file could ask for hours of it.
 */
export const isShortEnough = (score: Pick<Score, 'meters' | 'measures' | 'bpm' | 'movements'>) =>
  secondsLong(score) <= MAX_SECONDS - RING;

/** The same for a length in ticks. */
export const isShortLength = (ticks: number, bpm: number) =>
  (ticks / TICKS_PER_QUARTER) * (60 / bpm) <= MAX_SECONDS - RING;
