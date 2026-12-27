import type { Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import type * as rules from '@claudiamatosa/fortissimo-core/engine/types';
import { EngineError as RulesError } from '@claudiamatosa/fortissimo-core/engine/types';
import type { Server } from '@/logic/server/setting';
import type { Speed } from './hardware';

/** The steps and failures of making a score, as in fortissimo-core, with those of a server added. */
export { SHEET_STEPS, STEPS } from '@claudiamatosa/fortissimo-core/engine/types';
export type Step = rules.Step;
export type Analysis = rules.Analysis;

export interface Progress extends rules.Progress {
  /** Bytes sent to a server so far, while they are being sent. */
  sending?: { done: number; total: number };
  /** The place in the queue of a server, where 1 is next. */
  queue?: number;
}

/** Something worth telling the person waiting. The words are in en.json. */
export interface LogEntry extends Omit<rules.LogEntry, 'id'> {
  id: rules.LogEntry['id'] | 'log.sent' | 'log.found';
}

export interface Update extends Progress {
  log?: LogEntry;
}

export type FailureReason = rules.FailureReason | 'server-offline' | 'server-key' | 'server-busy' | 'server-failed';

/**
 * The error class of fortissimo-core, so that `instanceof` finds errors from there and from the app alike. Only the
 * type is wider here, for the reasons that a server adds.
 */
export type EngineError = Omit<RulesError, 'reason'> & { readonly reason: FailureReason };
export const EngineError = RulesError as unknown as new (reason: FailureReason, detail?: string) => EngineError;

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
