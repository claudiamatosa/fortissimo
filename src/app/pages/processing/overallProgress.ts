import { type Progress, SHEET_STEPS, STEPS, type Step } from '@/logic/engine/types';

/** Roughly how much of the wait each step takes once the tools are stored. */
const SHARE: Record<Step, number> = {
  tools: 0.2,
  separate: 0.6,
  notes: 0.15,
  score: 0.05,
  readingTools: 0.2,
  pages: 0.76,
  reading: 0.02,
  writing: 0.02,
};

export function overallProgress({ step, fraction }: Progress) {
  const steps: readonly Step[] = (SHEET_STEPS as readonly Step[]).includes(step) ? SHEET_STEPS : STEPS;
  const before = steps.slice(0, steps.indexOf(step)).reduce((sum, s) => sum + SHARE[s], 0);
  return Math.round(100 * (before + SHARE[step] * fraction));
}
