import { fingerings } from '@claudiamatosa/fortissimo-core/score/strings';
import { useId, useMemo } from 'react';
import { ShowSwitches } from '@/app/components/playback/ShowSwitches/ShowSwitches';
import { Fingerboard } from '@/app/components/score/Fingerboard/Fingerboard';
import { ViolinChoice } from '@/app/components/score/ViolinChoice/ViolinChoice';
import { usePitchText } from '@/app/hooks/usePitchText';
import { useShownViolins } from '@/app/hooks/useShownViolins';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { SidePanel } from '@/design-system/components/navigation/SidePanel/SidePanel';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import styles from './PlayingHelp.module.css';

/** From a tablet on its side upwards. */
const ROOM_TO_OPEN = '(min-width: 1001px)';

interface PlayingHelpProps {
  /** The written place playback is at, in ticks. */
  position: number;
  follow: boolean;
  onFollow: (on: boolean) => void;
}

/** Which note is played and how, and what is shown on the music. */
export function PlayingHelp({ position, follow, onFollow }: PlayingHelpProps) {
  const t = useT();
  const { changeSettings } = useProjectStore();
  const { project, score } = useOpenProject();
  const { fingerboard: isBoardShown = true } = project.settings;
  const board = useId();
  const violins = useShownViolins();
  const { letter } = usePitchText();
  const places = useMemo(() => fingerings(score), [score]);
  // It starts open wherever the music keeps enough room beside it, and as a tab on narrower screens.
  const isLarge = useMediaQuery(ROOM_TO_OPEN);
  const note = score.notes.findLast(({ start }) => start <= position) ?? score.notes[0];
  const place = note && places.get(note.start);
  return (
    <SidePanel
      title={t('help.title')}
      collapse={t('help.collapse')}
      expand={t('help.expand')}
      startsCollapsed={!isLarge}
    >
      {note && place && (
        <div className={styles.note}>
          <p>
            <strong>
              {t('help.played', { note: letter(note.midi, note.alter, note.start), finger: String(place.finger) })}
            </strong>
            <span>{t('help.onString', { string: place.string })}</span>
          </p>
          <button
            type="button"
            aria-label={t('help.fingerboard')}
            aria-expanded={isBoardShown}
            aria-controls={isBoardShown ? board : undefined}
            onClick={() => changeSettings({ fingerboard: !isBoardShown })}
          >
            <Icon name="down" />
          </button>
          {isBoardShown && (
            <div id={board}>
              <Fingerboard midi={note.midi} places={[place]} current={place.string} />
            </div>
          )}
        </div>
      )}
      {violins.areTwo && (
        <ViolinChoice surface="dark" className={styles.violins} value={violins.shown} onChange={violins.show} />
      )}
      <h3 className={styles.heading}>{t('help.show')}</h3>
      <ShowSwitches surface="dark" follow={follow} onFollow={onFollow} musicText />
    </SidePanel>
  );
}
