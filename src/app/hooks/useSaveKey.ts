import { useEffect, useEffectEvent } from 'react';

/**
 * Keyboards for other alphabets, such as Russian and Greek, write another letter with the S key, so there the place
 * of the key counts. Where the key writes a Latin letter, that letter counts: on Dvorak, S is on another key.
 */
const isS = ({ key, code }: KeyboardEvent) => key.toLowerCase() === 's' || (code === 'KeyS' && !/^[a-z]$/i.test(key));

/** Saves with the keys that every program has, while a song is open. They work while something is typed, too. */
export function useSaveKey(save: () => void) {
  const pressed = useEffectEvent((event: KeyboardEvent) => {
    if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
    if (!isS(event)) return;
    // Otherwise the browser offers to save the page itself.
    event.preventDefault();
    // Held down, the keys come again and again, and each would start another download.
    if (!event.repeat) save();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => pressed(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
}
