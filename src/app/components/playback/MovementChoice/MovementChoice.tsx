import type { Movements } from '@/app/hooks/useMovements';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { useT } from '@/i18n/useT';

/** The movements, each with the bar it starts on, as in the menu and on phones. */
export function MovementChoice({ movements, onChoose }: { movements: Movements; onChoose: (measure: number) => void }) {
  const t = useT();
  const { parts, current } = movements;
  return (
    <Choice
      label={t('movements.title')}
      layout="menu"
      options={parts.map(({ measure, label }) => ({
        value: String(measure),
        label,
        detail: t('movements.bar', { measure: measure + 1 }),
      }))}
      value={String(parts[current].measure)}
      onChange={(measure) => onChoose(Number(measure))}
    />
  );
}
