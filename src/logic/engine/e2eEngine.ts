import { type Engine, EngineError, type FailureReason, type LogEntry, STEPS } from './types';

const LOG: Record<(typeof STEPS)[number], LogEntry> = {
  tools: { id: 'log.tools' },
  separate: { id: 'log.separated' },
  notes: { id: 'log.notes', values: { found: 22, tidied: 3 } },
  score: { id: 'log.beat', values: { bpm: 120, beats: 4 } },
};

/**
 * Stands in for the audio models in end-to-end tests, which use ?engine= to choose an outcome.
 * Only the e2e build includes it.
 */
const hasNoGpu = () => new URLSearchParams(location.search).get('gpu') === 'none';
const hasNoWasm = () => new URLSearchParams(location.search).get('wasm') === 'none';

export const e2eEngine: Engine = {
  // ?gpu=none stands for a browser without WebGPU, and ?wasm=none for one without WebAssembly as well.
  speed: async () => (hasNoWasm() ? 'none' : hasNoGpu() ? 'slow' : 'fast'),
  async analyse(audio, onUpdate, signal, options = {}) {
    if (hasNoGpu() && !options.allowSlow) throw new EngineError('unsupported');
    const scenario = new URLSearchParams(location.search).get('engine') ?? 'ok';
    const pause = scenario === 'slow' ? 250 : 5;
    for (const step of STEPS) {
      for (const fraction of [0, 0.5, 1]) {
        onUpdate({ step, fraction });
        await new Promise((resolve) => setTimeout(resolve, pause));
        signal.throwIfAborted();
      }
      const failsHere = {
        tools: ['unsupported', 'download'],
        separate: ['failed'],
        notes: ['no-melody'],
        score: ['no-beat'],
      };
      if (failsHere[step].includes(scenario)) throw new EngineError(scenario as FailureReason);
      onUpdate({ step, fraction: 1, log: LOG[step] });
    }
    // 120 beats a minute: two bars of quarter notes, then sixteenths that only experts see.
    const starts = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.125, 4.25, 4.375, 4.5, 5, 5.5, 6, 6.5, 7, 8, 9, 10, 10.5];
    return {
      melody: starts.map((start, i) => ({
        start,
        end: (starts[i + 1] ?? 11.5) - 0.01,
        midi: 67 + [0, 2, 4, 5, 7][i % 5],
      })),
      grid: { beats: Array.from({ length: 32 }, (_, i) => i * 0.5), beatsPerBar: 4, bpm: 120 },
      backing: { left: audio.left.map((v) => v / 2), right: audio.right.map((v) => v / 2) },
    };
  },
};
