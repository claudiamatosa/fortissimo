import { WalkthroughList } from '@/app/components/walkthrough/WalkthroughList/WalkthroughList';
import { FOR } from '@/app/components/walkthrough/walkthroughText';
import { useServerHost } from '@/app/hooks/useServer';
import { useWalkthroughTarget } from '@/app/hooks/useWalkthroughTarget';
import { Button } from '@/design-system/components/actions/Button/Button';
import { WalkthroughStep } from '@/design-system/components/feedback/WalkthroughStep/WalkthroughStep';
import { useT } from '@/i18n/useT';
import { offeredPieces } from '@/logic/pieces/catalogue';
import { useProjectStore } from '@/logic/project/projectStore';
import {
  lastPlace,
  NEEDS_ROOM,
  nextPlace,
  stopAt,
  WALKTHROUGHS,
  type WalkthroughPlace,
} from '@/logic/walkthrough/walkthroughs';
import { SMALL_SCREEN, useMediaQuery } from '@/shared/hooks/useMediaQuery';

/** For each stop: the name of its page, what the card says, and the part of the page it is about, by `data-walkthrough`. */
const STOPS = {
  practice: {
    page: 'mode.practice',
    title: 'walkthrough.practice.title',
    text: 'walkthrough.practice.text',
    part: 'playback',
  },
  songs: { page: 'songs.title', title: 'walkthrough.songs.title', text: 'walkthrough.songs.text', part: 'songs' },
  add: { page: 'import.title', title: 'walkthrough.add.title', text: 'walkthrough.add.text', part: 'add' },
  arrange: {
    page: 'mode.arrange',
    title: 'walkthrough.arrange.title',
    text: 'walkthrough.arrange.text',
    part: 'add-panel',
  },
  compose: {
    page: 'mode.compose',
    title: 'walkthrough.compose.title',
    text: 'walkthrough.compose.text',
    part: 'record',
  },
} as const;

/** What the card says where the page has no room, as on a phone. */
const SMALL = { arrange: 'walkthrough.arrange.small', compose: 'walkthrough.compose.small' } as const;

const START = {
  student: 'walkthrough.start.student',
  teacher: 'walkthrough.start.teacher',
  composer: 'walkthrough.start.composer',
} as const;

interface WalkthroughStopProps {
  place: WalkthroughPlace;
  /** Somewhere else in the walkthrough, or out of it. */
  onMove: (place?: WalkthroughPlace) => void;
}

/** The card for where a walkthrough is: choosing one, before its first stop, at a stop, or after the last. */
export function WalkthroughStop({ place, onMove }: WalkthroughStopProps) {
  const t = useT();
  const host = useServerHost();
  const { songs = [] } = useProjectStore();
  const isSmall = useMediaQuery(SMALL_SCREEN);
  const stop = stopAt(place);
  const lacksRoom = Boolean(stop && isSmall && NEEDS_ROOM.has(stop));
  const { box, ready } = useWalkthroughTarget(stop && !lacksRoom ? STOPS[stop].part : undefined);
  const end = () => onMove();

  if (place.at === 'choice')
    return (
      <WalkthroughStep
        title={t('walkthrough.title')}
        close={t('walkthrough.close')}
        onClose={end}
        details={<WalkthroughList onChoose={(name) => onMove({ at: 'start', name })} />}
      />
    );
  if (place.at === 'start')
    return (
      <WalkthroughStep
        title={t(FOR[place.name])}
        onClose={end}
        actions={
          <>
            <Button onClick={end}>{t('walkthrough.notNow')}</Button>
            <Button appearance="primary" onClick={() => onMove(nextPlace(place))}>
              {t('walkthrough.begin')}
            </Button>
          </>
        }
      >
        {t(START[place.name])}
      </WalkthroughStep>
    );
  if (place.at === 'end')
    return (
      <WalkthroughStep
        title={t('walkthrough.end.title')}
        onClose={end}
        actions={
          <>
            <Button onClick={() => onMove({ at: 'choice' })}>{t('walkthrough.others')}</Button>
            <Button appearance="primary" onClick={end}>
              {t('walkthrough.done')}
            </Button>
          </>
        }
      >
        {t('walkthrough.end.text')}
      </WalkthroughStep>
    );
  // The page of this stop may still be opening.
  if (!stop || !ready) return null;
  const count = WALKTHROUGHS[place.name].length;
  const isLast = place.at === count - 1;
  const text = host && stop === 'add' ? 'walkthrough.add.serverText' : STOPS[stop].text;
  const isReady = stop === 'add' && offeredPieces(songs).length > 0;
  const small = lacksRoom && stop in SMALL ? SMALL[stop as keyof typeof SMALL] : undefined;
  return (
    <WalkthroughStep
      counter={t('walkthrough.counter', { page: t(STOPS[stop].page), step: place.at + 1, count })}
      title={t(STOPS[stop].title)}
      close={t('walkthrough.close')}
      onClose={end}
      target={box}
      actions={
        <>
          <Button onClick={() => onMove(lastPlace(place))}>{t('walkthrough.back')}</Button>
          <Button appearance="primary" onClick={() => onMove(nextPlace(place))}>
            {t(isLast ? 'walkthrough.finish' : 'walkthrough.next')}
          </Button>
        </>
      }
    >
      {t(small ?? text)}
      {isReady && ` ${t('walkthrough.add.ready')}`}
    </WalkthroughStep>
  );
}
