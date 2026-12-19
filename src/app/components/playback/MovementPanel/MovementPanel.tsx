import { MovementChoice } from '@/app/components/playback/MovementChoice/MovementChoice';
import { Setting } from '@/app/components/playback/Setting/Setting';
import type { Movements } from '@/app/hooks/useMovements';
import { useT } from '@/i18n/useT';

/** Goes to the start of another movement of the piece. */
export function MovementPanel({ movements }: { movements: Movements }) {
  const t = useT();
  const { parts, current, go } = movements;
  return (
    <Setting name={t('movements.title')} value={parts[current].label}>
      <MovementChoice movements={movements} onChoose={go} />
    </Setting>
  );
}
