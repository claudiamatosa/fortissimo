import { DIFFICULTIES } from '@claudiamatosa/fortissimo-core/score/score';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { Opener } from '@/design-system/components/navigation/Opener/Opener';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import styles from './LevelChoice.module.css';

/** How hard the score is, above the music. Songs from sheet music have one level, as written. */
export function LevelChoice({ onChange }: { onChange?: () => void }) {
  const t = useT();
  const { changeSettings } = useProjectStore();
  const { project, fromSheet } = useOpenProject();
  if (fromSheet) return null;
  const { difficulty } = project.settings;
  const name = t(`difficulty.${difficulty}`);
  return (
    <Opener
      name={t('setting.name', { name: t('difficulty.label'), value: name })}
      className={styles.level}
      buttonClass={styles.button}
      button={
        <>
          <span data-testid="difficulty">{name}</span>
          <Icon name="down" />
        </>
      }
    >
      {(close) => (
        <Choice
          label={t('difficulty.label')}
          layout="menu"
          options={DIFFICULTIES.map((value) => ({ value, label: t(`difficulty.${value}`) }))}
          value={difficulty}
          onChange={(next) => {
            changeSettings({ difficulty: next });
            onChange?.();
            close();
          }}
        />
      )}
    </Opener>
  );
}
