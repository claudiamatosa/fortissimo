import type { FailureReason } from '@/logic/engine/types';

/** Failures where the same song may work a second time. Their text is in en.json. */
export const WORTH_RETRYING: ReadonlySet<FailureReason> = new Set([
  'download',
  'reading-download',
  'failed',
  'server-offline',
  'server-key',
  'server-busy',
  'server-failed',
]);
