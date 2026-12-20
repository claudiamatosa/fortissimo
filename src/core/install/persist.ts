import { isStandalone } from './installState';

const ASKED = 'storage-asked';

/**
 * Asks the browser not to clear the saved songs when space runs short. In a browser tab it is asked once: some
 * browsers show a question each time. The installed app asks every time songs aren't kept yet, as browsers that
 * refuse a tab often agree for an installed app, and answer without a question. Never fails, as songs are saved either
 * way.
 */
export async function keepSongs(
  storage?: StorageManager,
  memory?: Storage,
  installed = typeof window !== 'undefined' && isStandalone(window),
): Promise<void> {
  try {
    // Reading either global can throw, as when a browser blocks site data.
    const manager = storage ?? globalThis.navigator?.storage;
    if (!manager?.persist || (await manager.persisted?.())) return;
    // Written before asking, so that a question left unanswered isn't repeated either. Without a place to write it,
    // the question is asked every time, which is better than never.
    try {
      const place = memory ?? globalThis.localStorage;
      if (place?.getItem(ASKED) && !installed) return;
      place?.setItem(ASKED, '1');
    } catch {}
    await manager.persist();
  } catch {}
}
