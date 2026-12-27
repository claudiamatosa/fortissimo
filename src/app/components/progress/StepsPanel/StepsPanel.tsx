import type { ReactNode } from 'react';
import { SidePage } from '@/app/components/layout/SidePage/SidePage';
import { ProcessingStep, type StepState } from '@/app/components/progress/ProcessingStep/ProcessingStep';
import { useT } from '@/i18n/useT';
import { type Progress, SHEET_STEPS, STEPS, type Step } from '@/logic/engine/types';
import styles from './StepsPanel.module.css';

interface StepsPanelProps extends Pick<Progress, 'sending' | 'queue'> {
  step: Step;
  /** The work is done on a server. */
  server?: boolean;
  /** The work ended at this step, without a score. */
  stopped?: boolean;
  /** Every step is done, and the score is ready. */
  done?: boolean;
  fraction?: number;
  /** Length of the song, once known. */
  seconds?: number;
  pages?: number;
  /** The file, and how long it is. */
  details?: string;
  children?: ReactNode;
}

/** Every step from a recording, or from pages, to a score, and how far it is. */
export function StepsPanel({ step, stopped, done, details, children, ...progress }: StepsPanelProps) {
  const t = useT();
  const sheet = (SHEET_STEPS as readonly Step[]).includes(step);
  const steps: readonly Step[] = sheet ? SHEET_STEPS : STEPS;
  const now = steps.indexOf(step);
  const stateOf = (i: number): StepState => {
    if (i < now || done) return 'done';
    if (stopped) return i === now ? 'stopped' : 'not-started';
    return i === now ? 'current' : 'waiting';
  };
  return (
    <SidePage title={t(sheet ? 'processing.readTitle' : 'processing.title')}>
      {details && (
        <p translate="no" className={styles.details}>
          {details}
        </p>
      )}
      <ol className={styles.steps}>
        {steps.map((name, i) => (
          <ProcessingStep key={name} step={name} state={stateOf(i)} {...progress} />
        ))}
      </ol>
      {children}
    </SidePage>
  );
}
