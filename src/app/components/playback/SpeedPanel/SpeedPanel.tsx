import { Setting } from '@/app/components/playback/Setting/Setting';
import type { Movements } from '@/app/hooks/useMovements';
import { useSpeed } from '@/app/hooks/useSpeed';
import { EditorTool } from '@/design-system/components/editor/EditorTool/EditorTool';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { useT } from '@/i18n/useT';
import styles from './SpeedPanel.module.css';

interface SpeedPanelProps {
  /** Changes the song itself. */
  composing?: boolean;
  /** Changes only the movement that is playing or selected. */
  movements?: Movements;
}

/** How fast the song, or a movement of it, plays: by tempo name, or one beat a minute at a time. */
export function SpeedPanel({ composing, movements }: SpeedPanelProps) {
  const t = useT();
  const { bpm, name, of, least, most, options, chosen, change, choose } = useSpeed({ composing, movements });
  return (
    <Setting asSheet name={t('speed.title')} value={t('songs.speed', { name, bpm })}>
      <div className={styles.panel}>
        {of && <p className={styles.of}>{t('speed.of', { name: of })}</p>}
        <div className={styles.speed}>
          <EditorTool
            outlined
            icon="minus"
            label={t('speed.slower')}
            disabled={bpm <= least}
            onClick={() => change(bpm - 1)}
          />
          <output>
            <strong>{bpm}</strong> {t('speed.unit')}
          </output>
          <EditorTool
            outlined
            icon="plus"
            label={t('speed.faster')}
            disabled={bpm >= most}
            onClick={() => change(bpm + 1)}
          />
        </div>
        <Choice label={t('speed.presets')} layout="menu" options={options} value={chosen} onChange={choose} />
      </div>{' '}
    </Setting>
  );
}
