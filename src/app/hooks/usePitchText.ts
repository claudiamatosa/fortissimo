import { noteName } from '@/app/helpers/noteNames';
import { useOpenProject } from '@/core/project/projectStore';
import { keyAtTick } from '@/core/score/movements';
import { spell } from '@/core/score/spelling';
import type { Alter } from '@/core/score/types';
import { useT } from '@/i18n/useT';

/** Names for pitches, as they are written in the score, in the key of the movement at `at`, in ticks. */
export function usePitchText() {
  const t = useT();
  const { score } = useOpenProject();
  const fifthsAt = (at = 0) => keyAtTick(score, at).fifths;
  /** The name without the octave. */
  const letter = (midi: number, alter?: Alter, at?: number) => noteName(t, fifthsAt(at), midi, alter);
  return {
    letter,
    pitch: (midi: number, alter?: Alter, at?: number) =>
      `${letter(midi, alter, at)}${spell(midi, fifthsAt(at), alter).octave}`,
  };
}
