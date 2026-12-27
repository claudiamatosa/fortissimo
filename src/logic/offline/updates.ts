/** What looking for an update found. `ready` is a newer version than the one that is open, with all of it kept. */
export type UpdateCheck = 'latest' | 'ready' | 'offline' | 'failed';

/** The worker that keeps the app's files, beside the page. */
const WORKER = './sw.js';

/** The apps where a new version has taken over since the page opened, so that the page is older than what is kept. */
const updated = new WeakSet<ServiceWorkerContainer>();

/**
 * Lets the app open without a connection, from the next visit on. Browsers look for a new version each time the app
 * opens, and here also whenever the connection comes back. A new version takes over by itself, and is used the next
 * time the app opens.
 */
export async function startOffline(container: ServiceWorkerContainer | undefined = navigator.serviceWorker) {
  if (!container) return;
  // The first worker of all keeps the version that is open. Any after it has a newer one.
  let hasWorker = Boolean(container.controller);
  container.addEventListener('controllerchange', () => {
    if (hasWorker) updated.add(container);
    hasWorker = true;
  });
  try {
    const registration = await container.register(WORKER, { updateViaCache: 'none' });
    window.addEventListener('online', () => void registration.update().catch(() => {}));
  } catch (error) {
    // The app still works, only not offline, as in a private window of some browsers.
    console.warn('The app can’t be kept for offline use', error);
  }
}

/** Waits until a new version has been kept and has taken over, or couldn't be. */
const takesOver = (worker: ServiceWorker) =>
  new Promise<boolean>((resolve) => {
    const check = () => {
      if (worker.state !== 'activated' && worker.state !== 'redundant') return;
      worker.removeEventListener('statechange', check);
      resolve(worker.state === 'activated');
    };
    worker.addEventListener('statechange', check);
    check();
  });

/** Looks for a new version now. If there is one, it is ready to open once all of it is kept. */
export async function lookForUpdate(
  container: ServiceWorkerContainer | undefined = navigator.serviceWorker,
): Promise<UpdateCheck> {
  if (container && updated.has(container)) return 'ready';
  if (!navigator.onLine) return 'offline';
  const registration = await container?.getRegistration().catch(() => undefined);
  if (!registration) return 'failed';
  try {
    await registration.update();
  } catch {
    return navigator.onLine ? 'failed' : 'offline';
  }
  const coming = registration.installing ?? registration.waiting;
  if (coming) return (await takesOver(coming)) ? 'ready' : 'failed';
  return updated.has(container!) ? 'ready' : 'latest';
}

/** Opens the page again, in the new version that is kept. */
export const openUpdate = () => location.reload();
