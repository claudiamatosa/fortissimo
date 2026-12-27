import { spell } from '@claudiamatosa/fortissimo-core/score/spelling';
import type { Alter } from '@claudiamatosa/fortissimo-core/score/types';
import type { MessageId } from '@/i18n/locales';
import type { useT } from '@/i18n/useT';

const NATURALS = [0, 2, 4, 5, 7, 9, 11];
const SIGNS = { '-1': '♭', 0: '', 1: '♯' };

/** The name of a pitch as it is written in a key, without the octave. */
export function noteName(t: ReturnType<typeof useT>, fifths: number, midi: number, alter?: Alter) {
  const spelling = spell(midi, fifths, alter);
  return `${t(`note.${NATURALS[spelling.letter]}` as MessageId)}${SIGNS[spelling.alter]}`;
}
