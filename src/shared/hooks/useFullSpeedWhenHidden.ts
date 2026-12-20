import { useEffect } from 'react';

/**
 * Keeps long work going at full speed while the tab is hidden. Chrome gives a hidden tab so little of the processor that
 * making a score seemed to stop, except in a tab that plays sound. Silence counts, and shows no speaker on the tab.
 *
 * Only on computers: phones stop hidden pages anyway, and there the sound could pause music in other apps.
 */
export function useFullSpeedWhenHidden(isWorking: boolean) {
  useEffect(() => {
    if (!isWorking || typeof AudioContext === 'undefined' || !matchMedia('(pointer: fine)').matches) return;
    const context = new AudioContext();
    const silence = context.createConstantSource();
    silence.offset.value = 0;
    silence.connect(context.destination);
    silence.start();
    // Refused without a click on the page first. The work still runs, only slower while hidden.
    void context.resume().catch(() => {});
    return () => void context.close().catch(() => {});
  }, [isWorking]);
}
