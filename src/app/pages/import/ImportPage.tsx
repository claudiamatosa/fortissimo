import { type ReactNode, useState } from 'react';
import { AppShell } from '@/app/components/layout/AppShell/AppShell';
import { MessageBar } from '@/app/components/layout/MessageBar/MessageBar';
import { SidePage } from '@/app/components/layout/SidePage/SidePage';
import { PieceProblem } from '@/app/components/pieces/PieceProblem/PieceProblem';
import { StepsPanel } from '@/app/components/progress/StepsPanel/StepsPanel';
import { useServerHost } from '@/app/hooks/useServer';
import { useSongs } from '@/app/hooks/useSongs';
import { PieceList } from '@/app/pages/import/components/pieces/PieceList/PieceList';
import { ProblemSheet } from '@/app/pages/import/components/problems/ProblemSheet/ProblemSheet';
import { DropZone } from '@/app/pages/import/components/upload/DropZone/DropZone';
import { OutputOverview } from '@/app/pages/import/components/upload/OutputOverview/OutputOverview';
import { Button } from '@/design-system/components/actions/Button/Button';
import { FileButton } from '@/design-system/components/actions/FileButton/FileButton';
import { Dialog } from '@/design-system/components/feedback/Dialog/Dialog';
import { useT } from '@/i18n/useT';
import { isAudioFile } from '@/logic/audio/formats';
import { offeredPieces } from '@/logic/pieces/catalogue';
import { ACCEPTED_FILES as SAVED_FILES } from '@/logic/project/practiceFile';
import { useProjectStore } from '@/logic/project/projectStore';
import { fromFile, fromPictures, isPicturedMusic, ACCEPTED_FILES as MUSIC_FILES } from '@/logic/project/sources';
import { SMALL_SCREEN, useMediaQuery } from '@/shared/hooks/useMediaQuery';

const ACCEPTED_FILES = `${MUSIC_FILES},${SAVED_FILES}`;
/** Where opening a saved song is a way on. */
const NEEDS_SAVED = new Set(['unsupported', 'not-practice', 'newer-practice']);

export function ImportPage() {
  const t = useT();
  const {
    process,
    openFile,
    speed,
    problem: latest,
    hardToRead,
    readAnyway,
    leaveHardToRead,
    startSong,
    choosePiece,
    choosing,
  } = useProjectStore();
  const songs = useSongs();
  const isPhone = useMediaQuery(SMALL_SCREEN);
  const host = useServerHost();
  // A recording chosen in a browser without WebGPU, waiting for the person to decide.
  const [slowFile, setSlowFile] = useState<File>();
  // A recording chosen in a browser that can't make scores at all.
  const [refused, setRefused] = useState(false);
  // A missing song is explained on the songs page.
  const problem = refused
    ? { reason: 'unsupported' as const, retry: undefined, song: undefined }
    : latest?.reason === 'song-not-found'
      ? undefined
      : latest;
  const retry = problem?.retry;
  const song = problem?.song;

  const start = (source: Parameters<typeof process>[0]) => {
    setRefused(false);
    setSlowFile(undefined);
    void process(source);
  };
  /** One file, or several pictures of pages, which are read together as one piece. */
  const importFiles = async (files: File[]) => {
    const [file] = files;
    if (file.name.toLowerCase().endsWith(SAVED_FILES)) return void openFile(file);
    const pictures = files.every(({ name }) => isPicturedMusic(name) && !/\.pdf$/i.test(name));
    if (files.length > 1 && pictures) return start(fromPictures(files));
    if (isPicturedMusic(file.name)) return start(fromPictures([file]));
    const pace = isAudioFile(file.name) ? await speed() : 'fast';
    if (pace === 'fast') return start(fromFile(file));
    setRefused(pace === 'none');
    setSlowFile(pace === 'slow' ? file : undefined);
  };

  const another = (appearance: 'primary' | 'secondary') => (
    <FileButton
      appearance={appearance}
      size="large"
      accept={ACCEPTED_FILES}
      onFile={(file) => void importFiles([file])}
      onFiles={(files) => void importFiles(files)}
    >
      {t('import.another')}
    </FileButton>
  );
  /** A file that can be used, but not as well as it could be. Another one may be better. */
  const question = (title: string, text: string, proceed: string, onProceed: () => void, onCancel: () => void) => (
    <Dialog
      title={title}
      onCancel={onCancel}
      actions={
        <>
          <Button size="large" onClick={onProceed}>
            {proceed}
          </Button>
          {another('primary')}
        </>
      }
    >
      {text}
    </Dialog>
  );
  const waiting = slowFile?.name ?? (refused ? undefined : hardToRead);

  // Once the songs have been read, so that none shows that is already there.
  const pieces = songs && !waiting ? offeredPieces(songs) : [];

  let panel: ReactNode = <OutputOverview onCompose={() => void startSong()} />;
  if (waiting)
    panel = (
      <SidePage title={t('import.source')}>
        <p translate="no">{waiting}</p>
      </SidePage>
    );
  else if (song?.step) panel = <StepsPanel step={song.step} server={Boolean(song.server)} stopped />;

  return (
    <AppShell
      title={song?.title ?? t('import.title')}
      songTitle={Boolean(song)}
      panel={panel}
      // The list is long on a phone, and the bar would cover a third of it.
      barAtEnd={isPhone && pieces.length > 0}
      bar={
        song ? (
          <MessageBar title={t('import.notMade', { name: song.title })}>{t('import.others')}</MessageBar>
        ) : isPhone && host ? (
          <MessageBar title={t('import.phone.serverTitle')}>{t('import.phone.serverText', { host })}</MessageBar>
        ) : isPhone ? (
          <MessageBar title={t('import.phone.title')}>{t('import.phone.text')}</MessageBar>
        ) : (
          <MessageBar title={t('import.tip.title')}>{t('import.tip.text')}</MessageBar>
        )
      }
    >
      {problem && !waiting ? (
        <ProblemSheet
          title={t(`failure.${problem.reason}.title`)}
          actions={
            <>
              {retry && (
                <Button appearance="primary" size="large" onClick={() => void process(retry)}>
                  {t('action.tryAgain')}
                </Button>
              )}
              {another(retry ? 'secondary' : 'primary')}
              {NEEDS_SAVED.has(problem.reason) && (
                <FileButton linked size="large" accept={SAVED_FILES} onFile={(file, link) => void openFile(file, link)}>
                  {t('file.open')}
                </FileButton>
              )}
            </>
          }
        >
          {t(`failure.${problem.reason}.text`)}
        </ProblemSheet>
      ) : (
        <>
          <DropZone
            accept={ACCEPTED_FILES}
            onFiles={(files) => void importFiles(files)}
            onSaved={(file, link) => void openFile(file, link)}
            compact={pieces.length > 0}
          />
          <PieceList pieces={pieces} choosing={choosing} onChoose={(id) => void choosePiece(id)} />
          <PieceProblem />
        </>
      )}
      {slowFile
        ? question(
            t('import.slow.title'),
            t('import.slow.text'),
            t('import.slow.proceed'),
            () => start({ ...fromFile(slowFile), allowSlow: true }),
            () => setSlowFile(undefined),
          )
        : waiting &&
          question(
            t('import.hard.title'),
            t('import.hard.text', { name: waiting }),
            t('import.hard.proceed'),
            readAnyway,
            leaveHardToRead,
          )}
    </AppShell>
  );
}
