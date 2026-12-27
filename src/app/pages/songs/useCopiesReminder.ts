import { useState } from 'react';
import type { SavedSong } from '@/logic/project/library';

const ASKED = 'copies-not-now';
const DAY = 86_400_000;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;

const lastAnswer = () => {
  try {
    return Number(localStorage.getItem(ASKED)) || 0;
  } catch {
    // Some browsers refuse when storage is turned off.
    return 0;
  }
};

/** Songs with no file anywhere else, and whether to remind about them: after a week, and again a month after "Not now". */
export function useCopiesReminder(songs: SavedSong[]) {
  const [answered, setAnswered] = useState(lastAnswer);
  const without = songs.filter(({ copy }) => !copy);
  const now = Date.now();
  const isDue = now - answered > MONTH && without.some(({ addedAt }) => now - addedAt > WEEK);
  const later = () => {
    setAnswered(Date.now());
    try {
      localStorage.setItem(ASKED, String(Date.now()));
    } catch {
      // Then it comes back on the next visit.
    }
  };
  return { without, isDue, later };
}
