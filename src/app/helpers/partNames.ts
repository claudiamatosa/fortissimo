import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import type { useT } from '@/i18n/useT';

/** What the violins are called in the music, in files and beside the staves. One alone has no number. */
export const partNames = (t: ReturnType<typeof useT>, score: Pick<Score, 'other'>): string | [string, string] =>
  score.other ? [t('violins.name', { violin: 1 }), t('violins.name', { violin: 2 })] : t('score.part');
