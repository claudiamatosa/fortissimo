import { useSongs } from '@/app/hooks/useSongs';
import { useT } from '@/i18n/useT';
import { megabytes } from '@/shared/text/format';

/** The space that the saved songs take in this browser. Nothing until there is a song. */
export function SongsStorage() {
  const t = useT();
  const songs = useSongs() ?? [];
  const count = songs.length;
  if (!count) return null;
  const size = megabytes(songs.reduce((sum, { bytes }) => sum + bytes, 0));
  return (
    <section>
      <h2>{t('songs.storage', { count, size })}</h2>
      <p>{t('songs.storageHint')}</p>
    </section>
  );
}
