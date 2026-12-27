import { canSetMeter, setMeter } from '@claudiamatosa/fortissimo-core/score/edit';
import { PageMenu } from '@/app/pages/compose/components/page/PageMenu/PageMenu';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';

const METERS = [
  { beats: 2, beatType: 4 },
  { beats: 3, beatType: 4 },
  { beats: 4, beatType: 4 },
  { beats: 2, beatType: 2 },
  { beats: 3, beatType: 8 },
  { beats: 6, beatType: 8 },
  { beats: 9, beatType: 8 },
  { beats: 12, beatType: 8 },
] as const;
const nameOf = ({ beats, beatType }: { beats: number; beatType: number }) => `${beats}/${beatType}`;

/** The time signature of the song. Notes keep their place in time, and the bar lines move. */
export function MeterMenu() {
  const t = useT();
  const { changeScore } = useProjectStore();
  const { score, endings } = useOpenProject();
  const now = nameOf(score.meters[0]);
  // One that would cut a triplet in two is left out, and the menu says why. With several endings, the bar lines of
  // those that aren't in the score would move as well.
  const meters = METERS.filter((meter) => nameOf(meter) === now || (!endings && canSetMeter(score, meter)));
  return (
    <PageMenu name={t('meter.title')} value={now}>
      {(close) => (
        <>
          <Choice
            label={t('meter.title')}
            layout="menu"
            options={meters.map((meter) => ({ value: nameOf(meter), label: nameOf(meter) }))}
            value={now}
            onChange={(name) => {
              changeScore(setMeter(score, METERS.find((meter) => nameOf(meter) === name)!));
              close();
            }}
          />
          {meters.length < METERS.length && <p>{t(endings ? 'meter.hintEndings' : 'meter.hint')}</p>}
        </>
      )}
    </PageMenu>
  );
}
