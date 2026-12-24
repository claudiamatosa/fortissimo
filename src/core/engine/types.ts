import type { Stereo } from '@/core/audio/types';
import type { BeatGrid, SungNote } from '@/core/score/types';
import type { Server } from '@/core/server/setting';
import type { Speed } from './hardware';

export const STEPS = ['tools', 'separate', 'notes', 'score'] as const;
/** The steps of reading sheet music from PDFs and pictures. */
export const SHEET_STEPS = ['readingTools', 'pages', 'reading', 'writing'] as const;
export type Step = (typeof STEPS)[number] | (typeof SHEET_STEPS)[number];

export interface Progress {
  step: Step;
  /** 0 to 1 within the step. */
  fraction: number;
  /** Pages being read, once known. */
  pages?: number;
  /** Bytes sent to a server so far, while they are being sent. */
  sending?: { done: number; total: number };
  /** The place in the queue of a server, where 1 is next. */
  queue?: number;
}

/** Something worth telling the person waiting. The words are in en.json. */
export interface LogEntry {
  id:
    | 'log.opened'
    | 'log.tools'
    | 'log.separated'
    | 'log.notes'
    | 'log.beat'
    | 'log.openedSheet'
    | 'log.readingTools'
    | 'log.sent'
    | 'log.found';
  values?: Record<string, string | number>;
}

export interface Update extends Progress {
  log?: LogEntry;
}

export interface Analysis {
  melody: SungNote[];
  grid: BeatGrid;
  backing: Stereo;
}

export type FailureReason =
  | 'unsupported'
  | 'download'
  | 'no-melody'
  | 'no-music'
  | 'time-signature'
  | 'no-beat'
  | 'unreadable'
  | 'too-long'
  | 'not-practice'
  | 'newer-practice'
  | 'sound'
  | 'reading-download'
  | 'too-large'
  | 'closed'
  | 'server-offline'
  | 'server-key'
  | 'server-busy'
  | 'server-failed'
  | 'failed';

export class EngineError extends Error {
  override name = 'EngineError';

  constructor(
    readonly reason: FailureReason,
    detail?: string,
  ) {
    super(detail ?? reason);
  }
}

/** How a score may be made. */
export interface AnalyseOptions {
  /** The person chose to wait for the processor when there is no graphics card. */
  allowSlow?: boolean;
  /** Where to make the score, in place of this device. */
  server?: Server;
  /** The recording as it was chosen, which is smaller to send than the sound in it. */
  file?: File;
}

export interface Engine {
  /** How scores can be made here: on the graphics card, only on the processor, or not at all. */
  speed(): Promise<Speed>;
  analyse(
    audio: Stereo,
    onUpdate: (update: Update) => void,
    signal: AbortSignal,
    options?: AnalyseOptions,
  ): Promise<Analysis>;
}
