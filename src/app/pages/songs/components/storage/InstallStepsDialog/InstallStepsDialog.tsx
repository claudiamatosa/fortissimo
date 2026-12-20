import { InstallSteps } from '@/app/components/settings/InstallSteps/InstallSteps';
import { Button } from '@/design-system/components/actions/Button/Button';
import { Dialog } from '@/design-system/components/feedback/Dialog/Dialog';
import { useT } from '@/i18n/useT';

/** The steps for installing from Safari, which has no install button for the page to use. */
export function InstallStepsDialog({ device, onClose }: { device: 'ios' | 'mac'; onClose: () => void }) {
  const t = useT();
  return (
    <Dialog
      title={t(device === 'ios' ? 'install.ios.title' : 'install.mac.title')}
      onCancel={onClose}
      actions={
        <Button appearance="primary" onClick={onClose}>
          {t('install.close')}
        </Button>
      }
      details={<InstallSteps device={device} />}
    />
  );
}
