import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { TopBar } from '@/app/components/layout/TopBar/TopBar';
import { Logo } from '@/app/components/navigation/Logo/Logo';
import { ShortcutsBar } from '@/app/components/navigation/ShortcutsBar/ShortcutsBar';
import { PieceProblem } from '@/app/components/pieces/PieceProblem/PieceProblem';
import { useShortcuts } from '@/app/hooks/useShortcuts';
import { useSongs } from '@/app/hooks/useSongs';
import { useWalkthroughStop } from '@/app/hooks/useWalkthrough';
import { useWindowTitle } from '@/app/hooks/useWindowTitle';
import { PATHS } from '@/app/routing/paths';
import { Button } from '@/design-system/components/actions/Button/Button';
import { ButtonLink } from '@/design-system/components/actions/ButtonLink/ButtonLink';
import { Chip } from '@/design-system/components/actions/Chip/Chip';
import { FileButton } from '@/design-system/components/actions/FileButton/FileButton';
import { Notice } from '@/design-system/components/feedback/Notice/Notice';
import { SearchField } from '@/design-system/components/forms/SearchField/SearchField';
import { Icon } from '@/design-system/components/icons/Icon/Icon';
import shared from '@/design-system/shared.module.css';
import { useT } from '@/i18n/useT';
import { sampleSongs } from '@/logic/pieces/samples';
import { ACCEPTED_FILES } from '@/logic/project/practiceFile';
import { useProjectStore } from '@/logic/project/projectStore';
import { SMALL_SCREEN, useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { ALL, arrangeSongs, type View } from './arrangeSongs';
import { SongFilters } from './components/list/SongFilters/SongFilters';
import { SongTable } from './components/list/SongTable/SongTable';
import { RecentSongs } from './components/recent/RecentSongs/RecentSongs';
import { CopiesReminder } from './components/storage/CopiesReminder/CopiesReminder';
import { InstallSuggestion } from './components/storage/InstallSuggestion/InstallSuggestion';
import { MusicButtons } from './components/storage/MusicButtons/MusicButtons';
import { Welcome } from './components/welcome/Welcome/Welcome';
import styles from './SongsPage.module.css';

/** Where the app starts: every song kept in this browser, or the way to a first one. */
export function SongsPage() {
  const t = useT();
  const navigate = useNavigate();
  const mine = useSongs();
  // The walkthrough shows what this page is like with songs, to someone who has none yet.
  const isSample = useWalkthroughStop() === 'songs' && mine?.length === 0;
  const samples = useMemo(() => (isSample ? sampleSongs(Date.now()) : undefined), [isSample]);
  const songs = samples ?? mine;
  const { problem, openFile, startSong } = useProjectStore();
  // Writing music needs room for the page and the tools.
  const canCompose = !useMediaQuery(SMALL_SCREEN);
  const [view, setView] = useState<View>(ALL);
  const field = useRef<HTMLInputElement>(null);
  useWindowTitle(t('songs.title'));
  useShortcuts({
    a: () => void navigate(PATHS.import),
    c: () => canCompose && void startSong(),
    '/': () => field.current?.focus(),
  });

  const change = (next: Partial<View>) => setView((now) => ({ ...now, ...next }));
  const shown = arrangeSongs(songs ?? [], view);
  const isNarrowed = Boolean(view.find.trim() || view.from.length);
  const hasSongs = Boolean(songs?.length);
  return (
    <div className={styles.page}>
      <TopBar
        actions={
          <>
            {canCompose && (
              <Button appearance="quiet" className={styles.action} onClick={() => void startSong()}>
                {t('mode.compose')}
              </Button>
            )}
            <ButtonLink appearance="on-dark" className={styles.action} to={PATHS.import} label={t('songs.add')}>
              <Icon name="plus" className={styles.plus} />
              <span className={styles.add}>{t('songs.add')}</span>
            </ButtonLink>
          </>
        }
      >
        <Logo />
      </TopBar>
      <main id="content" className={styles.main} tabIndex={-1}>
        {problem?.reason === 'song-not-found' && (
          <div className={styles.problem}>
            <Notice
              title={t('failure.song-not-found.title')}
              actions={
                <FileButton
                  linked
                  appearance="primary"
                  accept={ACCEPTED_FILES}
                  onFile={(file, link) => void openFile(file, link)}
                >
                  {t('file.open')}
                </FileButton>
              }
            >
              {t('failure.song-not-found.text')}
            </Notice>
          </div>
        )}
        {songs && !hasSongs && <Welcome onCompose={canCompose ? () => void startSong() : undefined} />}
        {songs && hasSongs && (
          <>
            <h1 className={shared.visuallyHidden} tabIndex={-1}>
              {t('songs.title')}
            </h1>
            <RecentSongs songs={arrangeSongs(songs, ALL)} />
            <div className={styles.ledge} data-walkthrough="songs">
              <SearchField
                ref={field}
                className={styles.search}
                label={t('songs.find')}
                value={view.find}
                onChange={(find) => change({ find })}
              />
              {view.from.map((source) => (
                <Chip
                  key={source}
                  className={styles.filter}
                  label={t(`songs.filterBy.${source}`)}
                  remove={t('songs.removeFilter', { name: t(`songs.filterBy.${source}`) })}
                  onRemove={() => change({ from: view.from.filter((other) => other !== source) })}
                />
              ))}
              <p className={styles.count} role="status">
                {isNarrowed && t('songs.count', { shown: shown.length, all: songs.length })}
              </p>
              <MusicButtons songs={songs} />
              <SongFilters songs={songs} view={view} onChange={change} />
            </div>
            <div className={styles.list}>
              {shown.length > 0 ? (
                <SongTable songs={shown} sort={view.sort} onSort={(sort) => change({ sort })} />
              ) : (
                <div className={styles.nothing}>
                  <p>{t('songs.noMatch')}</p>
                  <Button onClick={() => change({ find: '', from: [] })}>{t('songs.showAll')}</Button>
                </div>
              )}
            </div>
          </>
        )}
      </main>
      {mine && <CopiesReminder songs={mine} />}
      {mine && <InstallSuggestion songs={mine} />}
      <PieceProblem />
      {songs && (
        <ShortcutsBar
          shortcuts={[
            ...(hasSongs ? [{ keys: '/', does: t('shortcuts.find') }] : []),
            { keys: 'A', does: t('shortcuts.add') },
            ...(canCompose ? [{ keys: 'C', does: t('shortcuts.compose') }] : []),
          ]}
        />
      )}
    </div>
  );
}
