import { barStart, measureAt, totalLength } from '@claudiamatosa/fortissimo-core/score/bars';
import { withScoreFrom } from '@claudiamatosa/fortissimo-core/score/edit';
import { moveMarks } from '@claudiamatosa/fortissimo-core/score/marks';
import type { Score, Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { withPiecesFrom } from '@/logic/recording/pieces';
import { applyHistory, marksIn, recordPage, type ScoreHistory } from './history';
import { type KeptChange, type KeptMusic, keepFrom, tunesOf, withIdeas } from './kept';

export interface Ending {
  id: number;
  /** Chosen by someone. Without one, it is called by its number. */
  name?: string;
  /** Missing for the one in the score, which is written there. */
  kept?: KeptMusic;
}

/** Several endings of one song. They all begin at the same measure, and one is in the score. */
export interface Endings {
  /** The first measure that isn't shared, counted from 0. */
  measure: number;
  chosen: number;
  list: Ending[];
}

const endingsIn = (history?: ScoreHistory) => history?.present?.endings;

/** Writes an ending into the score, and the list of them that there is then. */
function write(
  history: ScoreHistory | undefined,
  score: Score,
  measure: number,
  { score: music, pieces = [], marks = [] }: KeptMusic,
  endings?: Endings,
) {
  const at = barStart(score, measure);
  const shared = moveMarks(marksIn(history), (place) => (place < at ? place : undefined));
  return recordPage(history, withScoreFrom(score, measure, music), {
    pieces: withPiecesFrom(history?.present?.pieces ?? [], at, pieces),
    marks: [...shared, ...moveMarks(marks, (place) => place + at)],
    endings,
  });
}

/** The list with the music of the one in the score, so that another can take its place. */
const allKept = (history: ScoreHistory | undefined, score: Score, { measure, chosen, list }: Endings) =>
  list.map((ending) => (ending.id === chosen ? { ...ending, kept: keepFrom(history, score, measure) } : ending));

/** Keeps what is there, and gives an empty page from that measure on. Later ones begin where the first did. */
export const tryAnother =
  (from: number): KeptChange =>
  (history, score) => {
    const now = endingsIn(history) ?? { measure: from, chosen: 1, list: [{ id: 1 }] };
    const { measure } = now;
    const list = allKept(history, score, now);
    const chosen = Math.max(...list.map((e) => e.id)) + 1;
    const before = list.find((e) => e.id === now.chosen)!.kept!.score;
    const { tuplets: _, other: __, ...page } = before;
    const empty = { score: { ...page, notes: [], rests: [], signs: {} } };
    return write(history, score, measure, empty, { measure, chosen, list: [...list, { id: chosen }] });
  };

const choose = (
  history: ScoreHistory | undefined,
  score: Score,
  { measure, list }: Endings,
  id: number,
  isOnly = false,
) => {
  const { kept, ...ending } = list.find((e) => e.id === id)!;
  if (!kept) return history;
  const endings = { measure, chosen: id, list: list.map((e) => (e.id === id ? ending : e)) };
  return write(history, score, measure, kept, isOnly ? undefined : endings);
};

/** Puts an ending into the score, in the place of the one that is there, which is kept. */
export const chooseEnding =
  (id: number): KeptChange =>
  (history, score) => {
    const now = endingsIn(history);
    if (!now || now.chosen === id || !now.list.some((e) => e.id === id)) return history;
    return choose(history, score, { ...now, list: allKept(history, score, now) }, id);
  };

/** Takes the ending in the score away, and puts the one before it there. The last one left is the music of the song. */
export const deleteEnding: KeptChange = (history, score) => {
  const now = endingsIn(history);
  if (!now) return history;
  const at = now.list.findIndex((e) => e.id === now.chosen);
  const list = now.list.filter((e) => e.id !== now.chosen);
  return choose(history, score, { ...now, list }, list[Math.max(0, at - 1)].id, list.length === 1);
};

const ideasFrom = (kept: KeptMusic, nameOf: (violin?: Violin) => string) =>
  tunesOf(kept).map(({ violin, tune }) => ({ name: nameOf(violin), kept: tune }));

/**
 * Takes the ending in the score away as well, and keeps it as an idea, or as one for each violin. `nameOf` says what
 * it was called, and gets the violin where there are two.
 */
export const endingToIdea =
  (nameOf: (violin?: Violin) => string): KeptChange =>
  (history, score) => {
    const now = endingsIn(history);
    const after = now && deleteEnding(history, score);
    if (!after) return history;
    const ideas = withIdeas(history, ideasFrom(keepFrom(history, score, now.measure), nameOf));
    return recordPage(after, applyHistory(score, after), { ideas, sameStep: true });
  };

/** The ending in the score becomes the music of the song, and the others become ideas. */
export const keepEnding =
  (nameOf: (ending: Ending, violin?: Violin) => string): KeptChange =>
  (history, score) => {
    const now = endingsIn(history);
    if (!now) return history;
    const others = now.list.flatMap((ending) =>
      ending.kept ? ideasFrom(ending.kept, (violin) => nameOf(ending, violin)) : [],
    );
    return recordPage(history, score, { endings: undefined, ideas: withIdeas(history, others) });
  };

export const renameEnding =
  (id: number, name: string): KeptChange =>
  (history, score) => {
    const now = endingsIn(history);
    if (!now) return history;
    const list = now.list.map((ending) => {
      if (ending.id !== id) return ending;
      const { name: _, ...rest } = ending;
      return name ? { ...rest, name } : rest;
    });
    return recordPage(history, score, { endings: { ...now, list } });
  };

/** Takes the place where endings begin along when measures come or go, with `moved` as in an Edit. */
export function moveEndings(
  endings: Endings,
  before: Score,
  after: Score,
  moved: (at: number) => number | undefined,
): Endings {
  const place = barStart(before, endings.measure);
  const at = moved(place) ?? place;
  return { ...endings, measure: at >= totalLength(after) ? after.measures : measureAt(after, at) };
}
