import { useIntl } from 'react-intl';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import styles from './InstallSteps.module.css';

const KEYS = {
  ios: {
    steps: ['install.ios.1', 'install.ios.2', 'install.ios.3'],
    done: 'install.ios.done',
    songs: 'install.ios.songs',
  },
  mac: {
    steps: ['install.mac.1', 'install.mac.2', 'install.mac.3'],
    done: 'install.mac.done',
    songs: 'install.mac.songs',
  },
} as const;

/** The three steps for installing from Safari, which has no install button for the page to use. */
export function InstallSteps({ device }: { device: 'ios' | 'mac' }) {
  const intl = useIntl();
  const { steps, done, songs } = KEYS[device];
  // Only the first step on iOS has a tag: the menu icon, drawn inline with a text alternative.
  const menu = () => (
    <span role="img" aria-label={intl.formatMessage({ id: 'install.ios.menu' })}>
      <Icon name="menu-short" />
    </span>
  );
  return (
    <div className={styles.steps}>
      <ol>
        {steps.map((step) => (
          <li key={step}>
            <span>{intl.formatMessage({ id: step }, { menu })}</span>
          </li>
        ))}
      </ol>
      <p>{intl.formatMessage({ id: done })}</p>
      {/* An installed app stores songs apart from the browser, so it starts with an empty list. */}
      <p>{intl.formatMessage({ id: songs })}</p>
    </div>
  );
}
