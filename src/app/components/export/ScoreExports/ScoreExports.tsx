import { useScoreFile } from '@/app/components/export/useScoreFile';
import { DownloadRow } from '@/design-system/components/actions/DownloadRow/DownloadRow';
import { useT } from '@/i18n/useT';
import { download } from '@/shared/dom/download';

const MUSICXML_TYPE = 'application/vnd.recordare.musicxml+xml';

/** The score at the level that is open, to print or for another app. */
export function ScoreExports({ onPrint }: { onPrint: () => void }) {
  const t = useT();
  const { name, write } = useScoreFile();
  return (
    <section aria-labelledby="export-music">
      <h2 id="export-music">{t('export.music')}</h2>
      <DownloadRow label={t('export.print')} format="PDF" onClick={onPrint} />
      <DownloadRow
        label={t('export.otherApps')}
        format="MusicXML"
        onClick={() => download(`${name}.musicxml`, new Blob([write()], { type: MUSICXML_TYPE }))}
      />
    </section>
  );
}
