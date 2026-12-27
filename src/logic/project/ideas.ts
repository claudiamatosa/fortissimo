import { barStart, meterAt } from '@claudiamatosa/fortissimo-core/score/bars';
import { fitMeter, setKey, withScoreFrom } from '@claudiamatosa/fortissimo-core/score/edit';
import { moveMarks } from '@claudiamatosa/fortissimo-core/score/marks';
import { forViolin, isOf, openViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import { withPiecesFrom } from '@/logic/recording/pieces';
import { hasOwnKey } from '@/logic/recording/take';
import { marksIn, recordPage } from './history';
import { ideasIn, type KeptChange, type KeptMusic, keepFrom, tuneOf, withIdeas } from './kept';

export const addIdea =
  (kept: KeptMusic): KeptChange =>
  (history, score) =>
    recordPage(history, score, { ideas: withIdeas(history, [{ kept }]) });

/** Keeps some measures of the open violin as an idea, and leaves them where they are. `until` is the first one that isn't kept. */
export const keepMeasures =
  (from: number, until: number): KeptChange =>
  (history, score) =>
    addIdea(tuneOf(keepFrom(history, score, from, until), openViolin(score)))(history, score);

/** Writes the last idea again, such as in another rhythm. It is not another step. */
export const rewriteIdea =
  (id: number, kept: KeptMusic): KeptChange =>
  (history, score) => {
    const ideas = ideasIn(history).map((idea) => (idea.id === id ? { ...idea, kept } : idea));
    return recordPage(history, score, { ideas, sameStep: true });
  };

export const renameIdea =
  (id: number, name: string): KeptChange =>
  (history, score) => {
    const ideas = ideasIn(history).map(({ name: before, ...idea }) => {
      const next = idea.id === id ? name : before;
      return next ? { ...idea, name: next } : idea;
    });
    return recordPage(history, score, { ideas });
  };

export const deleteIdea =
  (id: number): KeptChange =>
  (history, score) =>
    recordPage(history, score, { ideas: ideasIn(history).filter((idea) => idea.id !== id) });

/** Writes an idea for the open violin, in the place of as many measures as it has. It is kept, to be used again. */
export const putIdea =
  (id: number, measure: number): KeptChange =>
  (history, page) => {
    const idea = ideasIn(history).find((i) => i.id === id);
    if (!idea) return history;
    const { score: tune, pieces = [], marks = [] } = idea.kept;
    const violin = openViolin(page);
    const isOpen = isOf(violin);
    const music = fitMeter(tune, meterAt(page, measure));
    // The violin beside it, and the repeats they share, stay as they are.
    const { other, ...score } = hasOwnKey(page) ? page : setKey(page, music.key);
    const until = measure + music.measures;
    const rest = until < score.measures ? keepFrom(history, score, until) : undefined;
    const written = withScoreFrom(score, measure, music);
    const after = rest ? withScoreFrom(written, until, rest.score) : written;
    const [at, end] = [barStart(score, measure), barStart(after, until)];
    const before = history?.present?.pieces ?? [];
    const own = withPiecesFrom(
      before.filter(isOpen),
      at,
      pieces.map((piece) => forViolin(piece, violin)),
    );
    const around = rest ? withPiecesFrom(own, end, (rest.pieces ?? []).filter(isOpen)) : own;
    const isCovered = (place: number) => place >= at && (!rest || place < end);
    return recordPage(
      history,
      { ...after, ...(other && { other, signs: page.signs ?? {} }) },
      {
        pieces: [...around, ...before.filter((piece) => !isOpen(piece))].sort((a, b) => a.at - b.at),
        marks: [
          ...marksIn(history).flatMap((mark) =>
            isOpen(mark) ? moveMarks([mark], (place) => (isCovered(place) ? undefined : place)) : [mark],
          ),
          ...moveMarks(marks, (place) => place + at).map((mark) => forViolin(mark, violin)),
        ],
      },
    );
  };
