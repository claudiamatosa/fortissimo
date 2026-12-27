import { useT } from '@/i18n/useT';
import type { Progress, Step } from '@/logic/engine/types';
import { cx } from '@/shared/text/cx';
import { formatTime, megabytes } from '@/shared/text/format';
import styles from './ProcessingStep.module.css';

const TOOLS_MB = 264;
const READING_MB = 175;

export type StepState = 'done' | 'current' | 'waiting' | 'stopped' | 'not-started';

interface ProcessingStepProps extends Pick<Progress, 'sending' | 'queue'> {
  step: Step;
  state: StepState;
  /** How far through the current step, from 0 to 1. */
  fraction?: number;
  /** Length of the song. */
  seconds?: number;
  /** Pages being read, for sheet music. */
  pages?: number;
  /** The work is done on a server, so the first step is to send the music there. */
  server?: boolean;
}

/** What the first step is called with a server. */
const SENDING = { tools: 'processing.sendRecording', readingTools: 'processing.sendPages' } as const;

const WORDS = {
  done: 'processing.stepDone',
  current: 'processing.stepNow',
  waiting: 'processing.stepWaiting',
  stopped: 'processing.stepStopped',
  'not-started': 'processing.stepNotStarted',
} as const;

/** One part of the work, and how it is going. */
export function ProcessingStep({
  step,
  state,
  fraction = 0,
  seconds = 0,
  pages,
  server,
  sending,
  queue,
}: ProcessingStepProps) {
  const t = useT();
  const heard = t('processing.songDetail', { done: formatTime(fraction * seconds), total: formatTime(seconds) });
  const detail = {
    tools: t('processing.toolsDetail', { done: Math.round(fraction * TOOLS_MB), total: TOOLS_MB }),
    separate: heard,
    notes: heard,
    score: t('processing.scoreDetail'),
    readingTools: t('processing.toolsDetail', { done: Math.round(fraction * READING_MB), total: READING_MB }),
    pages: pages
      ? t('processing.pagesDetail', { done: Math.min(pages, Math.floor(fraction * pages) + 1), total: pages })
      : '',
    reading: '',
    writing: '',
  }[step];
  const isSent = server && (step === 'tools' || step === 'readingTools');
  const sent = () => {
    if (queue) return t('processing.queue', { position: queue });
    if (!sending) return t('processing.gettingReady');
    return t('processing.toolsDetail', { done: megabytes(sending.done), total: Math.max(1, megabytes(sending.total)) });
  };
  const isActive = state === 'current' || state === 'stopped';
  return (
    <li
      data-testid="step"
      className={cx(styles.step, state === 'done' && styles.done, isActive && styles.current)}
      aria-current={state === 'current' ? 'step' : undefined}
    >
      <svg className={styles.marker} viewBox="0 0 30 30" width="30" height="30" aria-hidden="true">
        <circle cx={15} cy={15} r={15} />
        {state === 'done' && <path d="M9 15.5l4 4 8-9" />}
        {isActive && <circle className={styles.dot} cx={15} cy={15} r={5} />}
      </svg>
      <strong>{t(isSent ? SENDING[step] : `processing.${step}`)}</strong>{' '}
      <small>{(state === 'current' && (isSent ? sent() : detail)) || t(WORDS[state])}</small>
    </li>
  );
}
