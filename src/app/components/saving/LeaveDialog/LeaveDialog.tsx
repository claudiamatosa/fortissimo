import { Button } from '@/design-system/components/actions/Button/Button';
import { Dialog } from '@/design-system/components/feedback/Dialog/Dialog';
import { useT } from '@/i18n/useT';

interface LeaveDialogProps {
  onStay: () => void;
  onLeave: () => void;
  /** Saves a file, then leaves if that worked. */
  onSave: () => void;
}

/** Asks before another song takes the place of one whose latest changes aren't saved. */
export function LeaveDialog({ onStay, onLeave, onSave }: LeaveDialogProps) {
  const t = useT();
  return (
    <Dialog
      title={t('leave.title')}
      onCancel={onStay}
      actions={
        <>
          <Button onClick={onStay}>{t('leave.stay')}</Button>
          <Button onClick={onLeave}>{t('leave.leave')}</Button>
          <Button appearance="primary" onClick={onSave}>
            {t('file.save')}
          </Button>
        </>
      }
    >
      {t('leave.text')}
    </Dialog>
  );
}
