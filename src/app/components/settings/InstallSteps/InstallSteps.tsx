import { useT } from '@/i18n/useT';
import styles from './InstallSteps.module.css';

const KEYS = {
  ios: { lead: 'install.ios.lead', steps: ['install.ios.1', 'install.ios.2', 'install.ios.3'] },
  mac: { lead: 'install.mac.lead', steps: ['install.mac.1', 'install.mac.2', 'install.mac.3'] },
} as const;

/** The three steps for installing from Safari, which has no install button for the page to use. */
export function InstallSteps({ device }: { device: 'ios' | 'mac' }) {
  const t = useT();
  const { lead, steps } = KEYS[device];
  return (
    <div className={styles.steps}>
      <p>{t(lead)}</p>
      <ol>
        {steps.map((step) => (
          <li key={step}>{t(step)}</li>
        ))}
      </ol>
    </div>
  );
}
