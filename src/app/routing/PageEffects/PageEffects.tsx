import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/** Starts each page at the top, with its title focused so screen readers say where they are. */
export function PageEffects() {
  const { pathname } = useLocation();
  const last = useRef(pathname);
  useEffect(() => {
    window.scrollTo(0, 0);
    // Browsers look after the first page themselves.
    if (last.current !== pathname) document.querySelector('h1')?.focus({ preventScroll: true });
    last.current = pathname;
  }, [pathname]);
  return null;
}
