import { useState } from 'react';
import { useInstall } from '@/app/hooks/useInstall';
import type { InstallState } from '@/logic/install/installState';
import type { SavedSong } from '@/logic/project/library';

const ASKED = 'install-not-now';

const wasDeclined = () => {
  try {
    return localStorage.getItem(ASKED) !== null;
  } catch {
    // Some browsers refuse when storage is turned off.
    return false;
  }
};

/** Whether to suggest installing: once there is a song to keep, where installing is possible, until "Not now". `state` replaces the detected one, to draw each case in stories. */
export function useInstallSuggestion(songs: SavedSong[], shown?: InstallState) {
  const detected = useInstall().state;
  const state = shown ?? detected;
  const [declined, setDeclined] = useState(wasDeclined);
  const notNow = () => {
    setDeclined(true);
    try {
      localStorage.setItem(ASKED, String(Date.now()));
    } catch {
      // Then it comes back on the next visit.
    }
  };
  return { isDue: songs.length > 0 && !declined && (state === 'prompt' || state === 'ios' || state === 'mac'), notNow };
}
