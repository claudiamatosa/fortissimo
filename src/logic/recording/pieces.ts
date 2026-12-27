import {
  barFinder,
  barLength,
  barStart,
  measureAt,
  meterAt,
  totalLength,
} from '@claudiamatosa/fortissimo-core/score/bars';
import { TICKS_PER_QUARTER } from '@claudiamatosa/fortissimo-core/score/ticks';
import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { isOf, type OfViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import type { Take } from './take';

/**
 * A stretch of a recording, and where in the score it is, in ticks. Measures that come, go or are recorded over only cut
 * and move these, so each version of a score has its own and the sound itself never changes.
 */
export interface VoicePiece extends OfViolin {
  take: string;
  /** In the score. */
  at: number;
  /** In the recording, from its first beat. */
  from: number;
  length: number;
}

/** All of a recording: to the end of the measure with its last note. */
export function pieceOf(score: Pick<Score, 'meters' | 'measures'>, { id, start, bpm, notes }: Take): VoicePiece {
  const end = start + ((notes.at(-1)?.end ?? 0) * bpm * TICKS_PER_QUARTER) / 60;
  const last = measureAt(score, Math.max(start, end - 1));
  return { take: id, at: start, from: 0, length: barStart(score, last) + barLength(meterAt(score, last)) - start };
}

/** The part of a piece between two places, if there is any. */
function between(piece: VoicePiece, from: number, to: number): VoicePiece[] {
  const start = Math.max(piece.at, from);
  const end = Math.min(piece.at + piece.length, to);
  return end > start ? [{ ...piece, at: start, from: piece.from + start - piece.at, length: end - start }] : [];
}

/** Puts a recording in the place of what was recorded there before, for the same violin. */
export const withPiece = (pieces: VoicePiece[], piece: VoicePiece): VoicePiece[] =>
  [
    ...pieces
      .filter((p) => p.take !== piece.take)
      .flatMap((p) =>
        isOf(p.violin ?? 1)(piece)
          ? [...between(p, 0, piece.at), ...between(p, piece.at + piece.length, Infinity)]
          : [p],
      ),
    piece,
  ].sort((a, b) => a.at - b.at);

/** What was recorded from a place on, counted from there. */
export const piecesFrom = (pieces: VoicePiece[], at: number) =>
  pieces.flatMap((piece) => between(piece, at, Infinity)).map((piece) => ({ ...piece, at: piece.at - at }));

/** Puts other recordings in the place of everything from a place on. */
export const withPiecesFrom = (pieces: VoicePiece[], at: number, other: VoicePiece[]) => [
  ...pieces.flatMap((piece) => between(piece, 0, at)),
  ...other.map((piece) => ({ ...piece, at: piece.at + at })),
];

/** Only what is inside the score, as it can get shorter. */
export const withinScore = (pieces: VoicePiece[], score: Pick<Score, 'meters' | 'measures'>) =>
  pieces.flatMap((piece) => between(piece, 0, totalLength(score)));

/** Takes pieces along when measures come or go, with `moved` as in an Edit. `score` is the one before. */
export function movePieces(
  pieces: VoicePiece[],
  score: Pick<Score, 'meters' | 'measures'>,
  moved: (at: number) => number | undefined,
): VoicePiece[] {
  const barAt = barFinder(score);
  const next: VoicePiece[] = [];
  for (const piece of pieces) {
    const end = piece.at + piece.length;
    for (let at = piece.at; at < end; ) {
      const until = Math.min(end, barStart(score, barAt(at) + 1));
      const to = moved(at);
      const from = piece.from + at - piece.at;
      const last = next.at(-1);
      if (to !== undefined) {
        const isNext = last?.take === piece.take && last.at + last.length === to && last.from + last.length === from;
        if (isNext) last.length += until - at;
        else next.push({ ...piece, at: to, from, length: until - at });
      }
      at = until;
    }
  }
  return next.sort((a, b) => a.at - b.at);
}
