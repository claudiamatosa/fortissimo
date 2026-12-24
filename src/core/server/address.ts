const LONGEST_ADDRESS = 500;

const isThisDevice = (host: string) =>
  host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1' || host === '[::1]';

/**
 * The address of a server as typed or pasted, without the last slash, or `undefined` for anything else. It has to be
 * https, as the music and the key would be readable on the way otherwise. Only a server on this device can do without.
 */
export function readAddress(typed: string): string | undefined {
  const text = typed.trim();
  if (!text || text.length > LONGEST_ADDRESS || /\s/.test(text)) return undefined;
  const hasScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(text);
  try {
    let url = new URL(hasScheme ? text : `https://${text}`);
    if (!hasScheme && isThisDevice(url.hostname)) url = new URL(`http://${text}`);
    const isSafe = url.protocol === 'https:' || (url.protocol === 'http:' && isThisDevice(url.hostname));
    if (!isSafe || url.username || url.password || url.search || url.hash) return undefined;
    // Pasted from the guides of fortissimo-api, which end the address with the path of the API.
    const path = url.pathname.replace(/\/+$/, '').replace(/\/graphql$/, '');
    return url.origin + path;
  } catch {
    return undefined;
  }
}

/** The part of an address that people know a server by. */
export const hostOf = (address: string) => new URL(address).host;
