import { type InstallState, installState, isStandalone } from './installState';
import { keepSongs } from './persist';

/** Not in the TypeScript library: the event Chrome and Edge send when the app can be installed. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface Installer {
  state: () => InstallState;
  subscribe: (listener: () => void) => () => void;
  /** Opens the browser install sheet. `false` when there is no event to use or the sheet was dismissed. */
  install: () => Promise<boolean>;
}

function listen(target: Window): Installer {
  const listeners = new Set<() => void>();
  let event: BeforeInstallPromptEvent | undefined;
  let installed = isStandalone(target);
  const tell = () => {
    for (const listener of listeners) listener();
  };

  // The event is kept, so that the sheet opens from a button later instead of when the browser sends the event.
  target.addEventListener('beforeinstallprompt', (next) => {
    next.preventDefault();
    event = next as BeforeInstallPromptEvent;
    tell();
  });
  target.addEventListener('appinstalled', () => {
    installed = true;
    event = undefined;
    tell();
    // Browsers that refused to keep songs in a tab often agree for an installed app.
    void keepSongs(target.navigator.storage, undefined, true);
  });

  return {
    state: () =>
      installState({
        standalone: installed,
        hasPrompt: !!event,
        userAgent: target.navigator.userAgent,
        touchPoints: target.navigator.maxTouchPoints,
      }),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    install: async () => {
      const used = event;
      if (!used) return false;
      // An event opens the sheet once, whatever the answer.
      event = undefined;
      tell();
      try {
        await used.prompt();
        return (await used.userChoice).outcome === 'accepted';
      } catch {
        // Refused without a user gesture, or the event was used already.
        return false;
      }
    },
  };
}

const started = new WeakMap<Window, Installer>();

/** Starts listening on the first call for a window, and returns that same installer on later calls. */
export function startInstall(target: Window = window): Installer {
  let installer = started.get(target);
  if (!installer) {
    installer = listen(target);
    started.set(target, installer);
  }
  return installer;
}
