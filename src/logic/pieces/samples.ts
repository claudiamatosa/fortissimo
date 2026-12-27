import type { SavedSong } from '@/logic/project/library';
import { pieceOf } from './catalogue';
import { summaryOf } from './summaries';

/** The pieces shown in the walkthrough to someone without songs, the latest first. The first is also the example. */
export const SAMPLES = ['ode-to-joy', 'long-long-ago', 'minuet-in-g', 'concerto-in-b-minor'];

/** Songs to look at, as if these pieces had just been opened. They are never kept. */
export function sampleSongs(now: number): SavedSong[] {
  return SAMPLES.flatMap((id) => {
    const piece = pieceOf(id);
    if (!piece) return [];
    const { score, duration, bpm, key } = summaryOf(id);
    return { piece, score, duration, bpm, key };
  }).map(({ piece, score, ...rest }, i) => ({
    ...rest,
    id: `sample-${piece.id}`,
    title: piece.title,
    composer: piece.composer,
    starter: piece.id,
    fromSheet: true,
    changes: 0,
    bytes: 0,
    // A moment apart, which keeps their order, and still today just after midnight.
    openedAt: now - i,
    addedAt: now - i,
    score: () => score,
  }));
}
