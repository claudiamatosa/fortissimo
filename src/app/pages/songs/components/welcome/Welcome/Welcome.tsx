import logo from '@/app/components/navigation/Logo/logo.svg?raw';
import { useWalkthrough } from '@/app/hooks/useWalkthrough';
import { PeekingSheets } from '@/app/pages/songs/components/welcome/PeekingSheets/PeekingSheets';
import { PATHS } from '@/app/routing/paths';
import { ACCEPTED_FILES } from '@/core/project/practiceFile';
import { useProjectStore } from '@/core/project/projectStore';
import { Button } from '@/design-system/components/actions/Button/Button';
import { ButtonLink } from '@/design-system/components/actions/ButtonLink/ButtonLink';
import { FileButton } from '@/design-system/components/actions/FileButton/FileButton';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import { cx } from '@/shared/text/cx';
import styles from './Welcome.module.css';

/** The first visit, and whenever there are no songs. On computers and tablets, "Open saved music" is a third button
 * after "Compose a song". `onCompose` is left out where there isn't room to write music:
 * then "Open saved music" is the second button, in its place, and a sentence says where music can be written. */
export function Welcome({ onCompose }: { onCompose?: () => void }) {
  const t = useT();
  const { openFile } = useProjectStore();
  const startWalkthrough = useWalkthrough();
  const drawn = { __html: logo };
  const open = (className: string | undefined, words: string) => (
    <FileButton
      linked
      appearance="quiet"
      className={className}
      accept={ACCEPTED_FILES}
      onFile={(file, link) => void openFile(file, link)}
    >
      {words}
    </FileButton>
  );
  const add = (
    <ButtonLink appearance="on-dark" className={styles.action} to={PATHS.import}>
      {t('songs.add')}
    </ButtonLink>
  );
  return (
    <div className={styles.welcome}>
      <div className={styles.main}>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: this is our own file, bundled with the app. */}
        <span className={styles.logo} aria-hidden="true" dangerouslySetInnerHTML={drawn} />
        <div className={styles.words}>
          <h1 tabIndex={-1}>{t('welcome.title')}</h1>
          <p>
            {t('welcome.text')}{' '}
            {/* A link to look at, but a button to press, as it starts the walkthrough on this page. */}
            <button type="button" className={styles.showMe} onClick={() => startWalkthrough('student')}>
              {t('welcome.showMe')}
            </button>
          </p>
          {onCompose ? (
            <div className={cx(shared.actions, styles.actions)}>
              {add}
              <Button appearance="quiet" className={styles.action} onClick={onCompose}>
                {t('welcome.compose')}
              </Button>
              {open(styles.action, t('file.open'))}
            </div>
          ) : (
            <>
              <div className={cx(shared.actions, styles.actions)}>
                {add}
                {open(styles.action, t('file.open'))}
              </div>
              <p className={styles.elsewhere}>{t('welcome.elsewhere')}</p>
            </>
          )}
        </div>
      </div>
      <div className={styles.end}>
        <PeekingSheets />
        <p className={styles.edge}>{t('songs.noneHint')}</p>
      </div>
    </div>
  );
}
