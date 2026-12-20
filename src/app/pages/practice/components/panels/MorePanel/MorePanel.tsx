import { useId, useRef, useState } from 'react';
import { MovementChoice } from '@/app/components/playback/MovementChoice/MovementChoice';
import { ShowSwitches } from '@/app/components/playback/ShowSwitches/ShowSwitches';
import { SoundControls } from '@/app/components/playback/SoundControls/SoundControls';
import { ViolinChoice } from '@/app/components/score/ViolinChoice/ViolinChoice';
import type { Movements } from '@/app/hooks/useMovements';
import { useShownViolins } from '@/app/hooks/useShownViolins';
import { MoreRow } from '@/app/pages/practice/components/panels/MoreRow/MoreRow';
import { songPath } from '@/app/routing/paths';
import { isLink } from '@/core/project/link';
import { useOpenProject, useProjectStore } from '@/core/project/projectStore';
import { DIFFICULTIES } from '@/core/score/score';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import { useT } from '@/i18n/useT';
import styles from './MorePanel.module.css';

interface MorePanelProps {
  follow: boolean;
  onFollow: (on: boolean) => void;
  /** Starts writing on the music. */
  onPencil: () => void;
  /** Going to another movement, in a piece with movements. */
  movements?: Movements;
}

/** On phones: the sound, the level, what is shown, the pencil and the other modes, which have no room of their own. */
export function MorePanel({ follow, onFollow, onPencil, movements }: MorePanelProps) {
  const t = useT();
  const id = useId();
  const { changeSettings } = useProjectStore();
  const { project, fromSheet } = useOpenProject();
  const { difficulty, accompaniment } = project.settings;
  const violins = useShownViolins();
  const sheet = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [view, setView] = useState<'closed' | 'more' | 'sound' | 'level' | 'movement'>('closed');
  const isInside = view === 'sound' || view === 'level' || view === 'movement';
  const title = {
    closed: '',
    more: t('more.title'),
    sound: t('sound.title'),
    level: t('difficulty.label'),
    movement: t('movements.title'),
  }[view];

  const open = () => {
    setView('more');
    sheet.current!.showModal();
  };
  const close = () => sheet.current!.close();
  /** What was pressed is gone, so the name of what opened is next for the keyboard and screen readers. */
  const show = (next: typeof view) => {
    setView(next);
    heading.current!.focus();
  };
  return (
    <div className={styles.more}>
      <button
        type="button"
        className={styles.button}
        aria-label={t('more.title')}
        aria-haspopup="dialog"
        onClick={open}
      >
        <Icon name="more" />
      </button>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: pressing outside is a shortcut; the keyboard has Escape and the button. */}
      <dialog
        ref={sheet}
        className={styles.sheet}
        aria-labelledby={id}
        onClose={() => setView('closed')}
        onClick={(event) => {
          if (event.target === sheet.current) close();
        }}
      >
        {view !== 'closed' && (
          <div className={styles.content}>
            <header>
              {isInside && (
                <button type="button" aria-label={t('more.back')} onClick={() => show('more')}>
                  <Icon name="left" />
                </button>
              )}
              <h2 ref={heading} id={id} tabIndex={-1}>
                {title}
              </h2>
              <button type="button" aria-label={t('more.close')} onClick={close}>
                <Icon name="close" />
              </button>
            </header>
            {view === 'sound' && <SoundControls />}
            {view === 'movement' && movements && (
              <MovementChoice
                movements={movements}
                onChoose={(measure) => {
                  close();
                  movements.go(measure);
                }}
              />
            )}
            {view === 'level' && (
              <Choice
                layout="menu"
                label={t('difficulty.label')}
                options={DIFFICULTIES.map((value) => ({ value, label: t(`difficulty.${value}`) }))}
                value={difficulty}
                onChange={(next) => changeSettings({ difficulty: next })}
              />
            )}
            {view === 'more' && (
              <>
                {movements && (
                  <MoreRow
                    name={t('movements.title')}
                    detail={movements.parts[movements.current].label}
                    onClick={() => show('movement')}
                  />
                )}
                <MoreRow name={t('sound.title')} detail={t(`track.${accompaniment}`)} onClick={() => show('sound')} />
                {/* Sheet music is played as written. */}
                {!fromSheet && (
                  <MoreRow
                    name={t('difficulty.label')}
                    detail={t(`difficulty.${difficulty}`)}
                    onClick={() => show('level')}
                  />
                )}
                <MoreRow
                  name={t('pencil.open')}
                  detail={t('more.pencil')}
                  onClick={() => {
                    close();
                    onPencil();
                  }}
                />
                <MoreRow
                  name={t('mode.arrange')}
                  detail={t('more.biggerScreen')}
                  to={songPath(project.id, 'edit')}
                  quiet
                />
                <MoreRow
                  name={t('mode.compose')}
                  detail={t('more.biggerScreen')}
                  to={songPath(project.id, 'compose')}
                  quiet
                />
                {isLink(project.link) && <MoreRow name={t('original.view')} href={project.link} quiet />}
                {/* What opens something else comes first, and what is switched here after it. */}
                {violins.areTwo && (
                  <ViolinChoice withBoth={violins.canShowBoth} value={violins.shown} onChange={violins.show} />
                )}
                <div className={styles.show}>
                  <h3>{t('help.show')}</h3>
                  <ShowSwitches follow={follow} onFollow={onFollow} musicText />
                </div>
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
