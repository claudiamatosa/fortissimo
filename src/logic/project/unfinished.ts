/**
 * A note that a score is being made. Phones close a page that takes too much memory and open it again without a word,
 * so a note that is still there when the page opens means that happened. It lasts as long as the tab.
 */
const KEY = 'making-a-score';

/** Storage can be blocked, and then nothing is explained. */
const quietly = <T>(use: () => T) => {
  try {
    return use();
  } catch {
    return undefined;
  }
};

export const wasClosedMidway = () => quietly(() => sessionStorage.getItem(KEY) !== null) ?? false;

/** Leaves the note until the returned function is called, or the page is left or reloaded by the person. */
export function noteUnfinished(): () => void {
  const clear = () => void quietly(() => sessionStorage.removeItem(KEY));
  quietly(() => sessionStorage.setItem(KEY, 'yes'));
  window.addEventListener('pagehide', clear);
  return () => {
    window.removeEventListener('pagehide', clear);
    clear();
  };
}

/** Removes a note left by a page that was closed, once it is explained. */
export const forgetUnfinished = () => void quietly(() => sessionStorage.removeItem(KEY));
