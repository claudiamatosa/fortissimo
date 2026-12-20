import { useSyncExternalStore } from 'react';

const changedEvent = (key: string) => `${key}-changed`;

/**
 * On or off, kept in this browser for every song and every tab, as "on" or "off" under `key`. Where storage is turned
 * off, it stays at `fallback` and changing it does nothing.
 */
export function useStoredSwitch(key: string, fallback: boolean): [boolean, (on: boolean) => void] {
  const read = () => {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : value === 'on';
    } catch {
      // Some browsers refuse when storage is turned off.
      return fallback;
    }
  };
  const subscribe = (changed: () => void) => {
    window.addEventListener(changedEvent(key), changed);
    return () => window.removeEventListener(changedEvent(key), changed);
  };
  const on = useSyncExternalStore(subscribe, read);
  const change = (next: boolean) => {
    try {
      localStorage.setItem(key, next ? 'on' : 'off');
    } catch {
      return;
    }
    window.dispatchEvent(new Event(changedEvent(key)));
  };
  return [on, change];
}
