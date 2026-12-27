import { useT } from '@/i18n/useT';
import type { LogEntry } from '@/logic/engine/types';
import styles from './ActivityLog.module.css';

/** What has been done so far, in plain words. */
export function ActivityLog({ entries }: { entries: LogEntry[] }) {
  const t = useT();
  return (
    <section className={styles.activity}>
      <h3 id="activity-title">{t('processing.activity')}</h3>
      <div role="log" aria-labelledby="activity-title">
        <ol>
          {entries.map(({ id, values }) => (
            <li key={id}>{t(id, values)}</li>
          ))}
        </ol>
      </div>
    </section>
  );
}
