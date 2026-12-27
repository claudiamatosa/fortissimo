import type { Score, Violin, ViolinLine } from '@claudiamatosa/fortissimo-core/score/types';
import { isOf, removeSecond } from '@claudiamatosa/fortissimo-core/score/violins';
import { marksIn, recordPage, type ScoreHistory } from './history';
import { type KeptChange, tuneOf } from './kept';

/** Takes the second violin away with everything that belongs to it, also in other endings. */
export const removeSecondViolin: KeptChange = (history, score: Score) => {
  if (!score.other) return history;
  const { pieces, endings } = history?.present ?? {};
  return recordPage(history, removeSecond(score), {
    marks: marksIn(history).filter(isOf(1)),
    ...(pieces && { pieces: pieces.filter(isOf(1)) }),
    ...(endings && {
      endings: {
        ...endings,
        list: endings.list.map((ending) => (ending.kept ? { ...ending, kept: tuneOf(ending.kept, 1) } : ending)),
      },
    }),
  });
};

/** The only violin that is different in another version, so that it can be opened after undo. */
export function changedViolin(before: ScoreHistory | undefined, after: ScoreHistory | undefined): Violin | undefined {
  const isChanged = (violin: Violin) => {
    const [a, b] = [before, after].map((history) => {
      const { present } = history ?? {};
      const line: ViolinLine | undefined = violin === 1 ? (present ?? undefined) : present?.second;
      // Those that are empty and those that are missing are the same.
      return JSON.stringify([
        line?.notes ?? [],
        line?.rests ?? [],
        line?.tuplets ?? [],
        present?.pieces?.filter(isOf(violin)) ?? [],
        marksIn(history).filter(isOf(violin)),
      ]);
    });
    return a !== b;
  };
  const [first, second] = [isChanged(1), isChanged(2)];
  if (first === second) return undefined;
  return first ? 1 : 2;
}
