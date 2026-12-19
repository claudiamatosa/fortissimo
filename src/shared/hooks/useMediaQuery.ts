import { useCallback, useSyncExternalStore } from 'react';

/** Phones. The same width is used in the CSS. */
export const SMALL_SCREEN = '(max-width: 700px)';

export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (changed: () => void) => {
      const list = matchMedia(query);
      list.addEventListener('change', changed);
      return () => list.removeEventListener('change', changed);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}
