import { Navigate } from 'react-router';
import { SongDetails } from '@/app/components/details/SongDetails/SongDetails';
import { AppShell } from '@/app/components/layout/AppShell/AppShell';
import { BlankScore } from '@/app/components/progress/BlankScore/BlankScore';
import { ReadyBar } from '@/app/components/progress/ReadyBar/ReadyBar';
import { PATHS } from '@/app/routing/paths';
import { useProjectStore } from '@/logic/project/projectStore';

/**
 * Sheet music in MusicXML is read at once, so it has no processing page to type its details on. They are asked for here
 * instead, before it opens in Practice, already filled in from the sheet music where it has them.
 */
export function DetailsPage() {
  const { naming, describeSong } = useProjectStore();
  if (!naming) return <Navigate to={PATHS.import} replace />;
  const { fileName, details } = naming;
  return (
    <AppShell title={details.title || fileName} songTitle panel={null} bar={<ReadyBar details={fileName} />}>
      <BlankScore heading={<SongDetails details={details} onChange={describeSong} />} percent={100} />
    </AppShell>
  );
}
