const ASKED = 'storage-asked';

/**
 * Asks the browser not to clear the saved songs when space runs short. Asked once: after a refusal, asking again does
 * nothing, and some browsers show a question each time. Never fails, as songs are saved either way.
 */
export async function keepSongs(
  storage: StorageManager | undefined = globalThis.navigator?.storage,
  memory: Storage | undefined = globalThis.localStorage,
): Promise<void> {
  try {
    if (!storage?.persist || (await storage.persisted?.())) return;
    // Written before asking, so that a question left unanswered isn't repeated either. Without a place to write it,
    // the question is asked every time, which is better than never.
    try {
      if (memory?.getItem(ASKED)) return;
      memory?.setItem(ASKED, '1');
    } catch {}
    await storage.persist();
  } catch {}
}
