import { tempoName } from '@claudiamatosa/fortissimo-core/score/tempo';
import { useIntl } from 'react-intl';
import { keyName, useT } from '@/i18n/useT';
import type { SavedSong } from '@/logic/project/library';
import { daysAgo, formatTime } from '@/shared/text/format';
import { sourceOf } from './arrangeSongs';

/** What the list, the menu and the recent songs say about a song. */
export function useSongText() {
  const t = useT();
  const intl = useIntl();

  const day = ({ openedAt }: SavedSong) => {
    const days = daysAgo(openedAt);
    if (days <= 0) return t('songs.today');
    if (days === 1) return t('songs.yesterday');
    if (days < 7) return intl.formatDate(openedAt, { weekday: 'long' });
    return intl.formatDate(openedAt, { day: 'numeric', month: 'long' });
  };
  const place = ({ finished, measure }: SavedSong) =>
    finished ? t('songs.finished') : measure ? t('songs.measure', { measure }) : undefined;

  return {
    day,
    /** Where practice stopped, or the day for a song that hasn't been played. */
    place: (song: SavedSong) => place(song) ?? day(song),
    opened: (song: SavedSong) => {
      const at = place(song);
      return at ? t('songs.dayAndPlace', { day: day(song), place: at }) : day(song);
    },
    source: (song: SavedSong) => t(song.duet ? 'songs.from.duet' : `songs.from.${sourceOf(song)}`),
    key: (song: SavedSong) => keyName(t, song.key),
    speed: ({ bpm }: SavedSong) => t('songs.speed', { name: t(`tempo.${tempoName(bpm)}`), bpm: Math.round(bpm) }),
    length: (song: SavedSong) => formatTime(song.duration),
  };
}
