import { MessageBar } from '@/app/components/layout/MessageBar/MessageBar';
import { Button } from '@/design-system/components/actions/Button/Button';
import { useT } from '@/i18n/useT';
import { useProjectStore } from '@/logic/project/projectStore';
import styles from './ReadyBar.module.css';

/**
 * The bar once a score is made, or sheet music is read: it waits there until the person chooses to practise, so that
 * the details can be finished first. `details` says which file it is.
 */
export function ReadyBar({ details }: { details: string }) {
  const t = useT();
  const { practise, leaveNaming } = useProjectStore();
  return (
    <MessageBar
      title={t('details.ready')}
      action={
        <div className={styles.actions}>
          <Button appearance="on-bar" size="large" onClick={leaveNaming}>
            {t('action.cancel')}
          </Button>
          <Button appearance="primary" size="large" onClick={practise} data-testid="practise">
            {t('details.practise')}
          </Button>
        </div>
      }
    >
      <span translate="no">{details}</span>
    </MessageBar>
  );
}
