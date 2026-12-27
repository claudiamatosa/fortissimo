import type { StaffRow } from '@claudiamatosa/fortissimo-core/score/marks';
import type { Violin } from '@claudiamatosa/fortissimo-core/score/types';
import { forViolin } from '@claudiamatosa/fortissimo-core/score/violins';
import type { DrawnAnchor } from './useAnchors';
import type { DrawnMeasure, DrawnScore } from './useDrawnScore';

export interface Point {
  x: number;
  y: number;
}

/** The middle of something drawn, and the position in the score it stands for. */
export interface Anchor {
  start: number;
  x: number;
  isRest?: boolean;
}

/** The top line of a treble staff is F5. */
const TOP_LINE = 5 * 7 + 3;
/** How far from the staff, in line gaps, a touch still counts as being on it. */
const REACH = 5;
const CLOSE_ENOUGH = 18;

/** The measure that a position in the score is in. */
export const measureOf = ({ measures }: Pick<DrawnScore, 'measures'>, position: number) =>
  measures.find((m) => m.start <= position && position < m.end);

/** The bottom line of a staff, or of the one below where both count as one. */
export const bottomOf = ({ top, gap, bottom = top + 4 * gap }: Pick<DrawnMeasure, 'top' | 'gap' | 'bottom'>) => bottom;

const fromMiddle = (m: DrawnMeasure, y: number) => Math.abs(y - (m.top + bottomOf(m)) / 2);

export function measureAt({ measures }: Pick<DrawnScore, 'measures'>, { x, y }: Point) {
  const rows = measures.filter((m) => y > m.top - REACH * m.gap && y < bottomOf(m) + REACH * m.gap);
  const middle = (m: DrawnMeasure) => fromMiddle(m, y);
  const nearest = Math.min(...rows.map(middle));
  return rows.find((m) => middle(m) === nearest && x >= m.left && x <= m.right);
}

/** Whether a point is nearer to the second of two staves than to the first. Between them, the nearest one counts. */
export function isOnOther(own: Pick<DrawnScore, 'measures'>, other: Pick<DrawnScore, 'measures'>, point: Point) {
  const there = measureAt(other, point);
  const here = measureAt(own, point);
  return Boolean(there) && (!here || fromMiddle(there!, point.y) < fromMiddle(here, point.y));
}

/**
 * Where the beats of both violins are: for each measure, from the one with notes there, as a rest for a whole measure
 * is in the middle of it.
 */
export function anchorsOfBoth(measures: DrawnMeasure[], own: Anchor[], other: Anchor[]) {
  if (!other.length) return own;
  return measures.flatMap((measure) => {
    const here = inside(measure, own);
    return here.some((a) => !a.isRest) ? here : inside(measure, other);
  });
}

/** The line or space at a height, counted as in staffPlace. */
export const placeAt = ({ top, gap }: DrawnMeasure, y: number) => TOP_LINE - Math.round((2 * (y - top)) / gap);

export const heightOf = ({ top, gap }: DrawnMeasure, place: number) => top + ((TOP_LINE - place) * gap) / 2;

const inside = ({ start, end }: DrawnMeasure, anchors: Anchor[]) =>
  anchors.filter((a) => a.start >= start && a.start < end).sort((a, b) => a.start - b.start);

/** Known positions from the first beat to the end of a bar. */
function pointsIn(measure: DrawnMeasure, anchors: Anchor[]): Anchor[] {
  const written = inside(measure, anchors);
  if (written.some((a) => !a.isRest)) return [...written, { start: measure.end, x: measure.right }];
  // Rests are drawn in the middle of an empty bar, so they say nothing about where its beats are. Spread those evenly.
  const { start, end, inner, right, gap } = measure;
  return [
    { start, x: inner + gap },
    { start: end, x: right + gap },
  ];
}

/** What was pointed at, if it is close enough. */
export function anchorAt(measure: DrawnMeasure, anchors: Anchor[], x: number) {
  const distance = (a: Anchor) => Math.abs(a.x - x);
  const nearest = inside(measure, anchors).reduce<Anchor | undefined>(
    (best, a) => (!best || distance(a) < distance(best) ? a : best),
    undefined,
  );
  return nearest && distance(nearest) <= CLOSE_ENOUGH ? nearest : undefined;
}

/** Notes are not spaced evenly, so positions between them are judged from their neighbours. */
export function positionAt(measure: DrawnMeasure, anchors: Anchor[], x: number, step: number) {
  const points = pointsIn(measure, anchors);
  if (x <= points[0].x) return points[0].start;
  const next = points.findIndex((p) => p.x >= x);
  const to = points[next < 0 ? points.length - 1 : next];
  const from = points[next < 0 ? points.length - 2 : next - 1] ?? to;
  const share = to.x === from.x ? 0 : Math.min(1, (x - from.x) / (to.x - from.x));
  const position = Math.round((from.start + share * (to.start - from.start)) / step) * step;
  return Math.max(measure.start, Math.min(measure.end - step, position));
}

export function xOf(measure: DrawnMeasure, anchors: Anchor[], position: number) {
  const points = pointsIn(measure, anchors);
  const next = points.findIndex((p) => p.start >= position);
  const to = points[next];
  const from = points[next - 1];
  if (!from) return to.x;
  return from.x + ((position - from.start) / (to.start - from.start)) * (to.x - from.x);
}

/** Lines of music of one violin, with everything drawn on each, to attach pencil marks to. */
export function rowsOf(measures: DrawnMeasure[], anchors: DrawnAnchor[], violin: Violin = 1): StaffRow[] {
  const rows: StaffRow[] = [];
  for (const { start, end, left, right, top, gap } of measures) {
    const last = rows.at(-1);
    if (last?.top === top) Object.assign(last, { end, right });
    else rows.push(forViolin<StaffRow>({ start, end, left, right, top, gap, notes: [] }, violin));
  }
  for (const { start, x, top, bottom } of [...anchors].sort((a, b) => a.start - b.start)) {
    const notes = rows.find((row) => row.start <= start && start < row.end)?.notes;
    // Places in time are found between neighbours, so each has to be further along than the one before.
    const before = notes?.at(-1);
    if (notes && !(before && (before.start === start || before.x >= x)))
      notes.push({ start, x, y: (top + bottom) / 2 });
  }
  return rows;
}
