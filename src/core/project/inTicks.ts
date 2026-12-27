import { SIXTEENTH } from '@claudiamatosa/fortissimo-core/score/ticks';

/**
 * Songs saved before scores counted in ticks counted in sixteenths. This copies a song with its sheet and every
 * version of its changes in ticks, and the sheet's beats per bar as a time signature. Anything of the wrong shape is
 * left as it is, for the checks to refuse.
 */
export function inTicks(song: unknown): unknown {
  if (!isRecord(song)) return song;
  const sheet = isRecord(song.sheet) ? withMeters(scoreInTicks(song.sheet)) : song.sheet;
  const edits = isRecord(song.edits)
    ? Object.fromEntries(
        Object.entries(song.edits).map(([difficulty, history]) => [difficulty, historyInTicks(history)]),
      )
    : song.edits;
  return { ...song, ...(song.sheet !== undefined && { sheet }), ...(song.edits !== undefined && { edits }) };
}

function withMeters({ beatsPerBar, ...sheet }: Record<string, unknown>) {
  return sheet.meters === undefined && typeof beatsPerBar === 'number'
    ? { ...sheet, meters: [{ measure: 0, beats: beatsPerBar, beatType: 4 }] }
    : sheet;
}

function historyInTicks(history: unknown) {
  if (!isRecord(history)) return history;
  const versions = (value: unknown) => (Array.isArray(value) ? value.map(versionInTicks) : value);
  return {
    ...history,
    past: versions(history.past),
    present: versionInTicks(history.present),
    future: versions(history.future),
  };
}

const versionInTicks = (version: unknown) => (isRecord(version) ? scoreInTicks(version) : version);

function scoreInTicks(score: Record<string, unknown>) {
  const items = (value: unknown) => (Array.isArray(value) ? value.map(itemInTicks) : value);
  return {
    ...score,
    ...(score.notes !== undefined && { notes: items(score.notes) }),
    ...(score.rests !== undefined && { rests: items(score.rests) }),
  };
}

function itemInTicks(item: unknown) {
  if (!isRecord(item)) return item;
  const { start, length, spans } = item;
  return {
    ...item,
    start: times(start),
    length: times(length),
    ...(isRecord(spans) && {
      spans: Object.fromEntries(Object.entries(spans).map(([span, end]) => [span, times(end)])),
    }),
  };
}

const times = (value: unknown) => (typeof value === 'number' ? value * SIXTEENTH : value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
