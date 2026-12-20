import { useEffect, useRef } from 'react';
import { useStoredSwitch } from '@/shared/hooks/useStoredSwitch';

/**
 * Whether shortcuts of one key work, and how to change it. Someone who speaks to the computer, or often presses keys by
 * accident, has to be able to switch them off.
 */
export const useShortcutSetting = () => useStoredSwitch('shortcuts', true);

const PRESSED = 'button, a, label, summary, input, [role=application]';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest('input:not([type=range], [type=radio]), textarea, select') !== null;

type Shortcuts = Record<string, () => void>;

/**
 * Apart from the hook, as a function made in there would keep everything the page had when it was first drawn, such as
 * the recordings of a song that has since been closed or deleted.
 */
function listen(latest: { current: Shortcuts }) {
  const pressed = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
    if (isTyping(event.target) || document.querySelector('dialog[open]')) return;
    // Space presses what has the keyboard, when that can be pressed.
    if (event.key === ' ' && event.target instanceof Element && event.target.closest(PRESSED)) return;
    const run = latest.current[event.key.toLowerCase()];
    if (!run) return;
    event.preventDefault();
    run();
  };
  document.addEventListener('keydown', pressed);
  return () => document.removeEventListener('keydown', pressed);
}

/** Runs something when one key is pressed anywhere on the page. Keys are in small letters. */
export function useShortcuts(shortcuts: Shortcuts) {
  const [on] = useShortcutSetting();
  const latest = useRef(shortcuts);
  useEffect(() => {
    latest.current = shortcuts;
  });
  useEffect(() => (on ? listen(latest) : undefined), [on]);
}
