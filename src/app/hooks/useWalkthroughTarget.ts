import { useEffect, useState } from 'react';
import type { Box } from '@/design-system/components/feedback/WalkthroughStep/place';

/** How often the page is looked at, in milliseconds: the part may arrive with the page, or move as panels open. */
const EVERY = 100;
/** How long to wait for a part that isn't there, such as the list of songs before there is one. */
const LONGEST = 600;

/**
 * Where a part of the page is, by its `data-walkthrough` name, for as long as a walkthrough points at it. `ready` once it is found,
 * or isn't coming.
 */
export function useWalkthroughTarget(name?: string) {
  const [found, setFound] = useState<{ name?: string; box?: Box; ready: boolean }>({ ready: !name });
  useEffect(() => {
    if (!name) return setFound({ ready: true });
    const started = Date.now();
    let seen = false;
    const look = () => {
      const part = document.querySelector(`[data-walkthrough="${name}"]`);
      const size = part?.getBoundingClientRect();
      const isThere = Boolean(size && size.width > 0 && size.height > 0);
      // Once, as it is found: what the card is about has to be in sight. Before it is measured, or the card would appear
      // in one place and jump to another, and a press during the jump would be lost.
      if (isThere && !seen) part?.scrollIntoView?.({ block: 'nearest' });
      seen ||= isThere;
      const { top = 0, left = 0, width = 0, height = 0 } = part?.getBoundingClientRect() ?? {};
      setFound((last) => {
        const ready = isThere || (last.name === name && last.ready) || Date.now() - started >= LONGEST;
        const { box } = last;
        const isSame = isThere
          ? box && box.top === top && box.left === left && box.width === width && box.height === height
          : !box;
        if (last.name === name && isSame && last.ready === ready) return last;
        return { name, box: isThere ? { top, left, width, height } : undefined, ready };
      });
    };
    look();
    const timer = setInterval(look, EVERY);
    window.addEventListener('resize', look);
    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', look);
    };
  }, [name]);
  return found.name === name || !name ? { box: found.box, ready: found.ready } : { box: undefined, ready: false };
}
