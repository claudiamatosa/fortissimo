import { barStart, measureAt } from '@claudiamatosa/fortissimo-core/score/bars';
import { movementRanges, nextPart, partStart, previousPart } from '@claudiamatosa/fortissimo-core/score/movements';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';

/** The movements of the open piece, and going from one to another. */
export interface Movements {
  /** Each part: the movements, and the bars before the first one if it starts later. */
  parts: { measure: number; label: string }[];
  /** The part that is playing, or selected. */
  current: number;
  go: (measure: number) => void;
  next: () => void;
  previous: () => void;
}

/**
 * Goes to the start of a part, and scrolls its heading into view. `goTo` takes a written position, as playback does,
 * and `onGo` does more, such as selecting the first note. Undefined for a piece without movements.
 */
export function useMovements(
  written: number,
  goTo: (at: number) => void,
  onGo?: (measure: number) => void,
): Movements | undefined {
  const t = useT();
  const { score } = useOpenProject();
  const { movements } = score;
  if (!movements?.length) return undefined;
  let number = 0;
  const parts = movementRanges(score).map(({ first }) => {
    const movement = movements.find((m) => m.measure === first);
    if (!movement) return { measure: first, label: t('movements.beginning') };
    number += 1;
    return { measure: first, label: movement.title ?? t('movements.untitled', { number }) };
  });
  const measure = measureAt(score, Math.max(0, written));
  const go = (to: number) => {
    goTo(barStart(score, to));
    onGo?.(to);
    document.querySelector(`[data-movement="${to}"]`)?.scrollIntoView?.({ block: 'start' });
  };
  const goIf = (to: number | undefined) => {
    if (to !== undefined) go(to);
  };
  return {
    parts,
    current: Math.max(
      0,
      parts.findIndex((part) => part.measure === partStart(score, measure)),
    ),
    go,
    next: () => goIf(nextPart(score, measure)),
    previous: () => goIf(previousPart(score, measure)),
  };
}
