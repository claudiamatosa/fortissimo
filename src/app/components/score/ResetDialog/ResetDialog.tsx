import { Dialog } from '@/design-system/components/feedback/Dialog/Dialog';
import { useT } from '@/i18n/useT';
import { useOpenProject, useProjectStore } from '@/logic/project/projectStore';

export function ResetDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { resetScore } = useProjectStore();
  const { difficulty } = useOpenProject().project.settings;
  return (
    <Dialog
      title={t('reset.title')}
      confirm={t('history.reset')}
      cancel={t('reset.keep')}
      onCancel={onClose}
      onConfirm={() => {
        resetScore();
        onClose();
      }}
    >
      {t('reset.text', { difficulty: t(`difficulty.${difficulty}`) })}
    </Dialog>
  );
}
