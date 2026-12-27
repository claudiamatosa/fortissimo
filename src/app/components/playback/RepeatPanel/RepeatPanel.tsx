import type { Section } from '@claudiamatosa/fortissimo-core/score/section';
import { Setting } from '@/app/components/playback/Setting/Setting';
import type { Repeat } from '@/app/hooks/useScorePlayback';
import { EditorStepper } from '@/design-system/components/editor/EditorStepper/EditorStepper';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import styles from './RepeatPanel.module.css';

const CHOICES = ['off', 'whole', 'section'] as const;

/** Plays the whole piece, or some of the measures, again and again. */
export function RepeatPanel({ repeat }: { repeat: Repeat }) {
  const t = useT();
  const { score } = useOpenProject();
  const { kind, section, choose, changeSection } = repeat;
  const { first, last } = section;
  const step = (change: Partial<Section>) => () => changeSection({ ...section, ...change });
  const value = kind === 'section' ? t('repeat.range', { first: first + 1, last: last + 1 }) : t(`repeat.${kind}`);
  return (
    <Setting name={t('repeat.title')} value={value}>
      <Choice
        label={t('repeat.title')}
        layout="menu"
        options={CHOICES.map((value) => ({ value, label: t(`repeat.${value}`) }))}
        value={kind}
        onChange={choose}
      />
      {kind === 'section' && (
        <div className={styles.section}>
          <EditorStepper
            label={t('repeat.first')}
            value={String(first + 1)}
            less={{
              icon: 'minus',
              label: t('repeat.firstEarlier'),
              disabled: first === 0,
              onClick: step({ first: first - 1 }),
            }}
            more={{
              icon: 'plus',
              label: t('repeat.firstLater'),
              disabled: first === last,
              onClick: step({ first: first + 1 }),
            }}
          />
          <EditorStepper
            label={t('repeat.last')}
            value={String(last + 1)}
            less={{
              icon: 'minus',
              label: t('repeat.lastEarlier'),
              disabled: last === first,
              onClick: step({ last: last - 1 }),
            }}
            more={{
              icon: 'plus',
              label: t('repeat.lastLater'),
              disabled: last === score.measures - 1,
              onClick: step({ last: last + 1 }),
            }}
          />
          <p>{t('repeat.hint')}</p>
        </div>
      )}
    </Setting>
  );
}
