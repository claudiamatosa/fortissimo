import { useSyncExternalStore } from 'react';
import { hostOf } from '@/logic/server/address';
import { onServerChange, readServerSetting, type ServerSetting } from '@/logic/server/setting';

/** Whether scores are made on a server, and the last one that worked. */
export const useServerSetting = (): ServerSetting => useSyncExternalStore(onServerChange, readServerSetting);

/** The host of the server that new scores are made on, or `undefined` when that is this device. */
export function useServerHost() {
  const { on, server } = useServerSetting();
  return on && server ? hostOf(server.address) : undefined;
}
