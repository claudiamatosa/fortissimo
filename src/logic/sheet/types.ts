/** Reading sheet music from PDFs and pictures, which homr-web does in the browser or on a server. */
import type * as rules from '@claudiamatosa/fortissimo-core/sheet/types';
import type { Server } from '@/logic/server/setting';

export type SheetReading = rules.SheetReading;

/** Progress: model bytes while the reading tools download, then pages read. The total is 0 until it is known. */
export interface SheetUpdate extends rules.SheetUpdate {
  /** On a server: the bytes sent so far, and the place in the queue. */
  sending?: { done: number; total: number };
  queue?: number;
}

export interface SheetReader {
  /**
   * Reads the files, in order, as one piece, on this device or on `server`. Fails with an EngineError, or with the
   * signal's reason when stopped.
   */
  read(
    files: File[],
    onUpdate: (update: SheetUpdate) => void,
    signal: AbortSignal,
    server?: Server,
  ): Promise<SheetReading>;
}
