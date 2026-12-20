import { useEffect, useEffectEvent } from 'react';

/** Saves with the keys that every program has, while a song is open. They work while something is typed, too. */
export function useSaveKey(save: () => void) {
  const pressed = useEffectEvent((event: KeyboardEvent) => {
    if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
    if (event.key.toLowerCase() !== 's') return;
    // Otherwise the browser offers to save the page itself.
    event.preventDefault();
    save();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => pressed(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
}
