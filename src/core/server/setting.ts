import { readAddress } from './address';

/** A server that runs fortissimo-api. */
export interface Server {
  address: string;
  /** Servers can be open, and then need none. */
  key?: string;
}

/** What is kept: the last server that worked, and whether scores are made there now. */
export interface ServerSetting {
  on: boolean;
  server?: Server;
}

const SETTING = 'server';
const CHANGED = 'server-changed';
const OFF: ServerSetting = { on: false };

/** For this visit, where the browser keeps nothing. */
let unkept: string | null = null;

const stored = () => {
  try {
    return localStorage.getItem(SETTING);
  } catch {
    // Some browsers refuse when storage is turned off.
    return unkept;
  }
};

function parse(text: string | null): ServerSetting {
  if (!text) return OFF;
  try {
    const { on, address, key } = JSON.parse(text);
    // Checked again, as nothing may be sent to an address that couldn't have been typed.
    if (typeof address !== 'string' || readAddress(address) !== address) return OFF;
    return { on: on === true, server: { address, ...(typeof key === 'string' && key && { key }) } };
  } catch {
    return OFF;
  }
}

let last: { text: string | null; setting: ServerSetting } = { text: null, setting: OFF };

/** The same object until the setting changes, as React needs. */
export function readServerSetting(): ServerSetting {
  const text = stored();
  if (text !== last.text) last = { text, setting: parse(text) };
  return last.setting;
}

/** The server that scores are made on now, or `undefined` when that is this device. */
export function chosenServer(): Server | undefined {
  const { on, server } = readServerSetting();
  return on ? server : undefined;
}

function keep(setting: ServerSetting) {
  const text = JSON.stringify({ on: setting.on, ...setting.server });
  try {
    localStorage.setItem(SETTING, text);
  } catch {
    unkept = text;
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** Makes new scores on this server. Only for one that has been tried with `checkServer`. */
export const makeScoresOn = (server: Server) => keep({ on: true, server });

/** Makes new scores on this device. The address and the key stay in Settings, for going back. */
export function makeScoresHere() {
  const { on, server } = readServerSetting();
  if (on) keep({ on: false, server });
}

/** Another tab can change it too. */
export function onServerChange(changed: () => void) {
  window.addEventListener(CHANGED, changed);
  window.addEventListener('storage', changed);
  return () => {
    window.removeEventListener(CHANGED, changed);
    window.removeEventListener('storage', changed);
  };
}
