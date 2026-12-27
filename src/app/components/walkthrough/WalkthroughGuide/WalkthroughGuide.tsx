import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { WalkthroughStop } from '@/app/components/walkthrough/WalkthroughStop/WalkthroughStop';
import { WalkthroughContext } from '@/app/hooks/useWalkthrough';
import { PATHS, songPath } from '@/app/routing/paths';
import { EXAMPLE_ID } from '@/logic/project/example';
import { useProjectStore } from '@/logic/project/projectStore';
import {
  type Stop,
  stopAt,
  type WalkthroughName,
  type WalkthroughPlace,
  walkthroughIn,
  withoutWalkthrough,
} from '@/logic/walkthrough/walkthroughs';

/** The page of each stop. Those of a song show the example. */
const PAGE: Record<Stop, string> = {
  practice: songPath(EXAMPLE_ID, 'practice'),
  songs: PATHS.songs,
  add: PATHS.import,
  arrange: songPath(EXAMPLE_ID, 'edit'),
  compose: songPath(EXAMPLE_ID, 'compose'),
};

const isOnExample = (pathname: string) => pathname.startsWith(`/songs/${EXAMPLE_ID}/`);

/**
 * Runs the walkthroughs: from the question mark on the bar, or from an address such as `?walkthrough=student`, before or after the
 * `#`. It goes from page to page, with a card on each.
 */
export function WalkthroughGuide({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { pieceProblem } = useProjectStore();
  const [place, setPlace] = useState<WalkthroughPlace>();

  // The example couldn't be loaded, so there is nothing to show, and the notice about it is on the page behind.
  useEffect(() => {
    if (pieceProblem) setPlace(undefined);
  }, [pieceProblem]);

  useEffect(() => {
    const inPage = walkthroughIn(window.location.search);
    const inHash = walkthroughIn(search);
    const name = inHash ?? inPage;
    if (!name) return;
    setPlace({ at: 'start', name });
    // Taken out of the address, so that the walkthrough starts once and not with every refresh.
    if (inPage) {
      const { pathname: path, search: asked, hash } = window.location;
      window.history.replaceState(window.history.state, '', `${path}${withoutWalkthrough(asked)}${hash}`);
    }
    if (inHash) void navigate({ pathname, search: withoutWalkthrough(search) }, { replace: true });
  }, [pathname, search, navigate]);

  const move = (next?: WalkthroughPlace) => {
    setPlace(next);
    const stop = next && stopAt(next);
    if (stop) void navigate(PAGE[stop]);
    // The example is only for the walkthrough, so nobody is left in it.
    else if (next?.at === 'end' || (!next && isOnExample(pathname))) void navigate(PATHS.songs);
  };
  const start = useCallback((name: WalkthroughName) => setPlace({ at: 'start', name }), []);

  const stop = place && stopAt(place);
  const walkthrough = useMemo(() => ({ start, stop }), [start, stop]);

  return (
    <WalkthroughContext value={walkthrough}>
      {children}
      {place && <WalkthroughStop key={`${place.at}`} place={place} onMove={move} />}
    </WalkthroughContext>
  );
}
