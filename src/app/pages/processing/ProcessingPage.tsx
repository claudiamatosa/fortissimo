import { useEffect, useRef } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { HomrNotice } from '@/app/components/credits/HomrNotice/HomrNotice';
import { SongDetails } from '@/app/components/details/SongDetails/SongDetails';
import { AppShell } from '@/app/components/layout/AppShell/AppShell';
import { MessageBar } from '@/app/components/layout/MessageBar/MessageBar';
import { BlankScore } from '@/app/components/progress/BlankScore/BlankScore';
import { ReadyBar } from '@/app/components/progress/ReadyBar/ReadyBar';
import { StepsPanel } from '@/app/components/progress/StepsPanel/StepsPanel';
import { ActivityLog } from '@/app/pages/processing/components/progress/ActivityLog/ActivityLog';
import { PATHS } from '@/app/routing/paths';
import { Button } from '@/design-system/components/actions/Button/Button';
import { useT } from '@/i18n/useT';
import { useProjectStore } from '@/logic/project/projectStore';
import { SMALL_SCREEN, useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { cx } from '@/shared/text/cx';
import { formatTime } from '@/shared/text/format';
import { overallProgress } from './overallProgress';
import styles from './ProcessingPage.module.css';

export function ProcessingPage() {
  const t = useT();
  const { job, describeSong } = useProjectStore();
  const navigate = useNavigate();
  const isPhone = useMediaQuery(SMALL_SCREEN);
  const formRef = useRef<HTMLFormElement>(null);
  const ready = job?.ready;
  // On phones the details sit under the steps, out of sight, so once the score is ready they come into view before Let’s practise!
  useEffect(() => {
    if (!ready || !isPhone) return;
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    formRef.current?.scrollIntoView?.({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
  }, [ready, isPhone]);
  if (!job) return <Navigate to={PATHS.import} replace />;

  const { source, progress, seconds, log, sheet, server, details: typed, filledIn } = job;
  const { step, fraction, pages, sending, queue } = progress;
  const percent = ready ? 100 : overallProgress(progress);
  const isGettingTools = step === 'tools' || step === 'readingTools';
  const details =
    sheet && pages
      ? t('processing.sheetDetails', { name: source.fileName, pages })
      : seconds
        ? `${source.fileName} · ${formatTime(seconds)}`
        : source.fileName;
  const wait = server
    ? 'processing.serverWait'
    : sheet
      ? 'processing.readWait'
      : source.allowSlow
        ? 'processing.slow'
        : 'processing.wait';
  const now = () => {
    if (queue) return t('processing.now.queue');
    return t(sending ? 'processing.now.sending' : `processing.now.${step}`);
  };
  const aboutTools = server
    ? t('processing.onServer', { host: server })
    : t(sheet ? 'processing.firstPages' : 'processing.firstVisit');
  // In one place at a time: on the sheet, or after the steps on phones, where the sheet has no room.
  const form = (className?: string) => (
    <SongDetails ref={formRef} details={typed} filledIn={filledIn} onChange={describeSong} className={className} />
  );
  return (
    <AppShell
      title={typed.title || source.title}
      songTitle
      hidesSheetOnPhones
      panel={
        <>
          <StepsPanel
            step={step}
            fraction={fraction}
            seconds={seconds}
            pages={pages}
            server={Boolean(server)}
            sending={sending}
            queue={queue}
            details={details}
            done={ready}
          >
            {isGettingTools && <p>{aboutTools}</p>}
            <ActivityLog entries={log} />
            {sheet && <HomrNotice />}
          </StepsPanel>
          {isPhone && form(styles.paper)}
        </>
      }
      bar={
        ready ? (
          <ReadyBar details={details} />
        ) : (
          <MessageBar
            title={
              <>
                <span className={styles.wide}>{t('processing.percent', { percent: percent / 100, now: now() })}</span>
                <span className={cx(styles.narrow, styles.percent)}>
                  {t('processing.percentShort', { percent: percent / 100 })}
                </span>
              </>
            }
            progress={{ label: t('processing.overall'), percent }}
            action={
              <Button appearance="on-bar" size="large" onClick={() => void navigate(PATHS.import, { replace: true })}>
                {t('action.cancel')}
              </Button>
            }
          >
            <span className={styles.wide}>
              {!isGettingTools && <span>{t(wait)}</span>} <span>{t('processing.keepOpen')}</span>
            </span>
            <span className={styles.narrow}>{t('processing.keepOpenShort')}</span>
          </MessageBar>
        )
      }
    >
      <BlankScore heading={!isPhone && form()} percent={percent} />
    </AppShell>
  );
}
