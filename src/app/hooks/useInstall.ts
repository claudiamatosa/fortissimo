import { useSyncExternalStore } from 'react';
import { startInstall } from '@/logic/install/installer';
import type { InstallState } from '@/logic/install/installState';

/** Whether and how the app can be installed on this device, and how to open the browser install sheet. */
export function useInstall(): { state: InstallState; install: () => Promise<boolean> } {
  const installer = startInstall();
  const state = useSyncExternalStore(installer.subscribe, installer.state);
  return { state, install: installer.install };
}
