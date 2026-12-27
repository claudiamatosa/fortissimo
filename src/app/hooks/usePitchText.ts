import { keyAtTick } from '@claudiamatosa/fortissimo-core/score/movements';
import { spell } from '@claudiamatosa/fortissimo-core/score/spelling';
import type { Alter } from '@claudiamatosa/fortissimo-core/score/types';
import { noteName } from '@/app/helpers/noteNames';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';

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
