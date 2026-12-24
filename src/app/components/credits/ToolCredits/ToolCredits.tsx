import { REPOSITORY } from '@/app/helpers/repository';
import { useServerHost } from '@/app/hooks/useServer';
import shared from '@/design-system/shared.module.css';
import type { Translate } from '@/i18n/useT';
import { useT } from '@/i18n/useT';
import styles from './ToolCredits.module.css';

interface Credit {
  text: string;
  href: string;
}

/**
 * fortissimo-api separates the voice with another model. homr's licence asks for its notice, with homr first and the port
 * after it.
 */
const creditsIn = (t: Translate, onServer: boolean): Credit[] => [
  onServer
    ? { text: t('credits.scnet'), href: 'https://github.com/starrytong/SCNet' }
    : { text: t('credits.demucs'), href: 'https://github.com/facebookresearch/demucs' },
  { text: t('credits.basicPitch'), href: 'https://github.com/spotify/basic-pitch-ts' },
  { text: t('credits.beatThis'), href: 'https://github.com/CPJKU/beat_this' },
  { text: t('credits.homr'), href: 'https://github.com/liebharc/homr' },
  {
    text: t(onServer ? 'credits.homrWebServer' : 'credits.homrWeb'),
    href: 'https://github.com/claudiamatosa/homr-web',
  },
  { text: t('credits.homrWeights'), href: 'https://github.com/liebharc/homr' },
];

/** Shows where the music is processed, credits the open-source tools that make the score, and links to the code of the
 * app. Links open in a new tab, so that nothing in progress is lost. */
export function ToolCredits() {
  const t = useT();
  const host = useServerHost();
  const newTab = <span className={shared.visuallyHidden}>({t('credits.newTab')})</span>;
  return (
    <section>
      <h2>{t(host ? 'credits.serverTitle' : 'credits.title')}</h2>
      <p>{host ? t('credits.serverText', { host }) : t('credits.text')}</p>
      <ul className={styles.credits}>
        {creditsIn(t, Boolean(host)).map(({ text, href }) => (
          <li key={text}>
            <a href={href} target="_blank" rel="noopener noreferrer">
              {text} {newTab}
            </a>
          </li>
        ))}
      </ul>
      <p className={styles.code}>
        <a href={REPOSITORY} target="_blank" rel="noopener noreferrer">
          {t('credits.app')} {newTab}
        </a>
      </p>
    </section>
  );
}
