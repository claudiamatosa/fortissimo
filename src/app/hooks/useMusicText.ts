import { useStoredSwitch } from '@/shared/hooks/useStoredSwitch';

/** Whether Practice shows the music as text in place of the drawn score. The same for every song. */
export const useMusicText = () => useStoredSwitch('music-text', false);
