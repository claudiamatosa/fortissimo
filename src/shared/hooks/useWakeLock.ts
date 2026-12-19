import { useEffect } from 'react';

/** Keeps the screen of a phone or tablet on, where the browser allows it. */
export function useWakeLock() {
  useEffect(() => {
    if (!navigator.wakeLock) return;
    let isNeeded = true;
    let release = () => {};
    const ask = async () => {
      // Browsers stop it whenever the tab is hidden.
      if (document.visibilityState !== 'visible') return;
      // It can be refused, such as when the battery is low. The score can be read anyway.
      const lock = await navigator.wakeLock.request('screen').catch(() => undefined);
      const letGo = () => void lock?.release().catch(() => {});
      if (!isNeeded) return letGo();
      release();
      release = letGo;
    };
    void ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      isNeeded = false;
      release();
      document.removeEventListener('visibilitychange', ask);
    };
  }, []);
}
