import { forViolin, isOf } from '@claudiamatosa/fortissimo-core/score/violins';
import { useState } from 'react';
import { scorePdf } from '@/app/components/export/scorePdf';
import { useScoreFile } from '@/app/components/export/useScoreFile';
import { type Shown, ViolinChoice } from '@/app/components/score/ViolinChoice/ViolinChoice';
import { shownHelp } from '@/app/helpers/shownHelp';
import { Button } from '@/design-system/components/actions/Button/Button';
import { Dialog } from '@/design-system/components/feedback/Dialog/Dialog';
import { Choice } from '@/design-system/components/forms/Choice/Choice';
import { SwitchList } from '@/design-system/components/forms/SwitchList/SwitchList';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import { download } from '@/shared/dom/download';
import styles from './PrintDialog.module.css';

/** Asks what to print with the notes, then makes a PDF. */
export function PrintDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { name, write, credit } = useScoreFile();
  const [fingers, setFingers] = useState(true);
  const [which, setWhich] = useState<'all' | 'unusual'>('unusual');
  const { score, marks } = useOpenProject();
  const [shown, setShown] = useState<Shown>('both');
  const [pencil, setPencil] = useState(true);
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle');
  const isWorking = state === 'working';

  const save = async () => {
    setState('working');
    try {
      const violin = score.other && shown !== 'both' ? shown : undefined;
      const numbered = fingers && (which === 'all' ? true : 'unusual');
      const music = write(shownHelp({ fingers: numbered }), violin);
      // Alone, either one is the first on the paper.
      const own = violin ? marks.filter(isOf(violin)).map((mark) => forViolin(mark, 1)) : marks;
      const pdf = await scorePdf(music, pencil ? own : [], credit);
      download(`${name}${violin ? `-violin-${violin}` : ''}.pdf`, pdf);
      onClose();
    } catch {
      setState('failed');
    }
  };

  return (
    <Dialog
      title={t('print.title')}
      onCancel={onClose}
      details={
        <div className={styles.options}>
          {score.other && <ViolinChoice value={shown} onChange={setShown} />}
          <SwitchList switches={[{ name: t('help.fingers'), on: fingers, onChange: setFingers }]} />
          {fingers && (
            <>
              <Choice
                layout="menu"
                label={t('fingers.which')}
                options={[
                  { value: 'unusual', label: t('fingers.unusual') },
                  { value: 'all', label: t('fingers.all') },
                ]}
                value={which}
                onChange={setWhich}
              />
              <p>{t('fingers.hint')}</p>
            </>
          )}
          <SwitchList switches={[{ name: t('help.pencil'), on: pencil, onChange: setPencil }]} />
          {state === 'failed' && (
            <p role="alert" className={styles.error}>
              {t('print.failed')}
            </p>
          )}
        </div>
      }
      actions={
        <>
          <Button onClick={onClose}>{t('action.cancel')}</Button>
          <Button appearance="primary" disabled={isWorking} onClick={() => void save()}>
            {t(isWorking ? 'print.saving' : 'print.save')}
          </Button>
        </>
      }
    >
      {t('print.text')}
    </Dialog>
  );
}
