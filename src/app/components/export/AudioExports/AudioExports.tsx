import { type AudioExport, audioExport } from '@/app/components/export/audioExport';
import { DownloadRow } from '@/design-system/components/actions/DownloadRow/DownloadRow';
import { useT } from '@/i18n/useT';
import { useOpenProject } from '@/logic/project/projectStore';
import { download } from '@/shared/dom/download';
import { fileSlug } from '@/shared/text/format';

const TRACKS: AudioExport[] = ['backing', 'backing-metronome', 'metronome'];

/** The sound to play along with elsewhere. */
export function AudioExports() {
  const t = useT();
  const open = useOpenProject();
  // Without a backing there are only the clicks.
  const tracks = open.project.backing ? TRACKS : TRACKS.filter((track) => track === 'metronome');
  return (
    <section aria-labelledby="export-sound">
      <h2 id="export-sound">{t('sound.title')}</h2>
      {tracks.map((track) => (
        <DownloadRow
          key={track}
          label={t(`export.${track}`)}
          format="WAV"
          onClick={() => download(`${fileSlug(open.project.title)}-${track}.wav`, audioExport(open, track))}
        />
      ))}
    </section>
  );
}
