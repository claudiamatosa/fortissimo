import type { Jump } from '@claudiamatosa/fortissimo-core/score/types';

/** Printed the same in every language. */
export const JUMPS: Record<Jump, string> = {
  fine: 'Fine',
  'to-coda': 'To Coda',
  dc: 'D.C.',
  'dc-al-fine': 'D.C. al Fine',
  'dc-al-coda': 'D.C. al Coda',
  ds: 'D.S.',
  'ds-al-fine': 'D.S. al Fine',
  'ds-al-coda': 'D.S. al Coda',
};

export const isJump = (sign: string): sign is Jump => sign in JUMPS;
