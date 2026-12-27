import { barStart } from '@claudiamatosa/fortissimo-core/score/bars';
import { movementRanges } from '@claudiamatosa/fortissimo-core/score/movements';
import type { Performance } from '@claudiamatosa/fortissimo-core/score/performance';
import { secondsAt } from '@claudiamatosa/fortissimo-core/score/rhythm';
import { bpmAt, tempoIn } from '@claudiamatosa/fortissimo-core/score/tempo';
import type { Score } from '@claudiamatosa/fortissimo-core/score/types';
import { evenPace, type Pace } from '@/logic/audio/pace';
import type { PracticeSettings, Project } from './types';

type Speeds = Pick<PracticeSettings, 'speed' | 'speeds'>;

/** How fast the movement that starts at a measure is practised, where 1 is the speed it is written in. */
export const practiceSpeed = ({ speed = 1, speeds }: Speeds, measure: number) => speeds?.[measure] ?? speed;

/**
 * The speed a measure is written in, in quarter notes a minute. An imported song keeps the beats it came with, whatever
 * happens to its movements. A recording has one speed.
 */
export function ownSpeed(
  { sheet, written, grid }: Pick<Project, 'sheet' | 'written' | 'grid'>,
  score: Score,
  measure = 0,
) {
  if (written) return bpmAt(score, measure);
  return sheet ? tempoIn(grid, barStart(score, measure)) : score.bpm;
}

/** The speeds along a performance, which can play a movement more than once. */
export function practicePace(
  score: Score,
  { grid, settings }: Pick<Project, 'grid' | 'settings'>,
  cuts: Performance['cuts'],
): Pace {
  const parts = movementRanges(score).map(({ first }) => ({
    from: first === 0 ? -Infinity : secondsAt(grid, barStart(score, first)),
    speed: practiceSpeed(settings, first),
  }));
  const pace: Pace = [];
  for (const cut of cuts)
    for (const [i, { from, speed }] of parts.entries()) {
      const start = Math.max(cut.from, from);
      if (start >= Math.min(cut.to, parts[i + 1]?.from ?? Infinity) || pace.at(-1)?.speed === speed) continue;
      pace.push({ from: pace.length ? cut.at + start - cut.from : 0, speed });
    }
  return pace.length ? pace : evenPace(practiceSpeed(settings, 0));
}
