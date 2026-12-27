import { barStart } from '@claudiamatosa/fortissimo-core/score/bars';
import { setKey, setKeyFrom } from '@claudiamatosa/fortissimo-core/score/edit';
import { keyWith, MOST_SIGNS, tonicOf } from '@claudiamatosa/fortissimo-core/score/keys';
import { keyAt } from '@claudiamatosa/fortissimo-core/score/movements';
import { useNoteNames } from '@/app/components/editor/useNoteNames';
import { useMovements } from '@/app/hooks/useMovements';
import { PageMenu } from '@/app/pages/compose/components/page/PageMenu/PageMenu';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import styles from './KeyMenu.module.css';

const SIGNS = { '-1': '♭', 0: '', 1: '♯' };
/** From no signs to the most, with the sharps and flats of each number together. */
const FIFTHS = Array.from({ length: 2 * MOST_SIGNS + 1 }, (_, i) => (i % 2 ? (i + 1) / 2 : -i / 2));

/** Nothing to do: the menu only reads the name of the movement. */
const STAY = () => {};

/**
 * The key of the song, or of the movement with the selected note, at `measure`. Notes keep how they sound.
 */
export function KeyMenu({ measure }: { measure?: number }) {
  const t = useT();
  const names = useNoteNames();
  const { changeScore } = useProjectStore();
  const { score } = useOpenProject();
  const movements = useMovements(barStart(score, measure ?? 0), STAY);
  const inMovement = movements && measure !== undefined;
  const { fifths, minor } = inMovement ? keyAt(score, measure) : score.key;
  const nameOf = (signs: number, isMinor: boolean) => {
    const { letter, sign } = tonicOf({ fifths: signs, minor: isMinor });
    return t(isMinor ? 'key.minor' : 'key.major', { tonic: `${names[letter]}${SIGNS[sign]}` });
  };
  const change = (signs: number, isMinor: boolean) => {
    const key = keyWith(signs, isMinor);
    changeScore(inMovement ? setKeyFrom(score, measure, key) : setKey(score, key));
  };
  const name = nameOf(fifths, minor);
  return (
    <PageMenu name={t('key.title')} value={name}>
      {(close) => (
        <>
          {inMovement && <p className={styles.of}>{t('key.of', { name: movements.parts[movements.current].label })}</p>}
          <Choice
            label={t('key.mode')}
            options={[
              { value: 'major', label: t('key.major.name') },
              { value: 'minor', label: t('key.minor.name') },
            ]}
            value={minor ? 'minor' : 'major'}
            onChange={(mode) => change(fifths, mode === 'minor')}
          />
          <Choice
            label={t('key.title')}
            layout="menu"
            options={FIFTHS.map((signs) => ({
              value: String(signs),
              label: nameOf(signs, minor),
              detail: signs < 0 ? t('key.flats', { count: -signs }) : t('key.sharps', { count: signs }),
            }))}
            value={String(fifths)}
            onChange={(signs) => {
              change(Number(signs), minor);
              close();
            }}
          />
        </>
      )}
    </PageMenu>
  );
}
