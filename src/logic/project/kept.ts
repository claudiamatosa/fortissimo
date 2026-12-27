import { barStart } from '@claudiamatosa/fortissimo-core/score/bars';
import { scoreFrom, scoreUntil } from '@claudiamatosa/fortissimo-core/score/edit';
import { moveMarks, type PencilMark } from '@claudiamatosa/fortissimo-core/score/marks';
import type { Score, Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { forViolin, isOf, withViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import { piecesFrom, type VoicePiece, withinScore } from '@/logic/recording/pieces';
import { marksIn, type ScoreHistory } from './history';

/** Music that is kept beside the score, with everything that belongs to it. Places count from its own beginning. */
export interface KeptMusic {
  score: Score;
  pieces?: VoicePiece[];
  marks?: PencilMark[];
}

/** A tune that is kept with a song and isn't in the score. */
export interface Idea {
  id: number;
  /** Chosen by someone. Without one, it is called by its number. */
  name?: string;
  kept: KeptMusic;
}

/** A change to the history of a song, as one step. `score` is the one that `history` gives. */
export type KeptChange = (history: ScoreHistory | undefined, score: Score) => ScoreHistory | undefined;

/** Only what belongs to one violin, as a tune that either can play. */
export function tuneOf({ score, pieces, marks }: KeptMusic, violin: Violin): KeptMusic {
  const only = <T extends VoicePiece | PencilMark>(all: T[] = []) =>
    all.filter(isOf(violin)).map((item) => forViolin(item, 1));
  const [own, written] = [only(pieces), only(marks)];
  const { other: _, ...tune } = withViolin(score, violin);
  return { score: tune, ...(own.length > 0 && { pieces: own }), ...(written.length > 0 && { marks: written }) };
}

/** The tunes in some music, for each violin that has notes. The violin is only given where there are two. */
export function tunesOf(kept: KeptMusic): { violin?: Violin; tune: KeptMusic }[] {
  const tunes = ([1, 2] as const)
    .filter((violin) => violin === 1 || kept.score.other)
    .map((violin) => ({ violin, tune: tuneOf(kept, violin) }))
    .filter(({ tune }) => tune.score.notes.length > 0);
  return tunes.length > 1 ? tunes : tunes.map(({ tune }) => ({ tune }));
}

/** What is there from a measure on, up to another one or to the end. */
export function keepFrom(
  history: ScoreHistory | undefined,
  score: Score,
  measure: number,
  until = score.measures,
): KeptMusic {
  const [at, end] = [barStart(score, measure), barStart(score, until)];
  const music = scoreFrom(score, measure);
  const kept = until < score.measures ? scoreUntil(music, until - measure) : music;
  const pieces = withinScore(piecesFrom(history?.present?.pieces ?? [], at), kept);
  const isHere = (place: number) => place >= at && (place < end || until >= score.measures);
  const marks = moveMarks(marksIn(history), (place) => (isHere(place) ? place - at : undefined));
  return {
    score: withViolin(kept, 1),
    ...(pieces.length > 0 && { pieces }),
    // They get a number of their own once they are in the score.
    ...(marks.length > 0 && { marks: marks.map((mark) => ({ ...mark, id: 0 })) }),
  };
}

export const ideasIn = (history?: ScoreHistory) => history?.present?.ideas ?? [];

/** The number of the next one. */
export const nextIdea = (ideas: Idea[] = []) => Math.max(0, ...ideas.map((idea) => idea.id)) + 1;

/** The ideas of a song with others at the end, which get numbers. */
export function withIdeas(history: ScoreHistory | undefined, more: Omit<Idea, 'id'>[]): Idea[] {
  const ideas = ideasIn(history);
  const first = nextIdea(ideas);
  return [...ideas, ...more.map((idea, i) => ({ id: first + i, ...idea }))];
}
