/** How the app can be installed here: `prompt` has a browser sheet, `ios` and `mac` have steps in a menu. */
export type InstallState = 'installed' | 'prompt' | 'ios' | 'mac' | 'unavailable';

export interface InstallFacts {
  /** The app is open as its own window. */
  standalone: boolean;
  /** The browser offered an install sheet that hasn't been used. */
  hasPrompt: boolean;
  userAgent: string;
  touchPoints: number;
}

type Standalone = Navigator & { standalone?: boolean };

/** Whether the app is open as its own window: the display mode elsewhere, and `navigator.standalone` on iPhone and iPad. */
export function isStandalone(target: Window): boolean {
  try {
    return (
      !!target.matchMedia?.('(display-mode: standalone)')?.matches ||
      (target.navigator as Standalone)?.standalone === true
    );
  } catch {
    return false;
  }
}

/** The first Safari that can add a website to the Dock. */
const MAC_SAFARI_INSTALL = 17;

/** Browsers inside other apps, whose Share menu has no “Add to Home Screen”. */
const IN_APP = /FBAN|FBAV|Instagram|Line\/|LinkedInApp|Twitter|TikTok|musical_ly|Snapchat|GSA\//;

/** On iPhone and iPad, browsers put `Safari/` in the user agent, and web views inside other apps leave it out. */
function canAddToHomeScreen(userAgent: string) {
  return /Safari\//.test(userAgent) && !IN_APP.test(userAgent);
}

function isMacSafari(userAgent: string) {
  if (!/Macintosh/.test(userAgent) || /Chrome|Chromium|CriOS|Edg|Firefox|FxiOS|OPR/.test(userAgent)) return false;
  return /Version\/\d/.test(userAgent) && /Safari\//.test(userAgent);
}

/** Works out the way to install from what the browser reports, in order of precedence. */
export function installState({ standalone, hasPrompt, userAgent, touchPoints }: InstallFacts): InstallState {
  if (standalone) return 'installed';
  if (hasPrompt) return 'prompt';
  // iPadOS reports a Mac, and differs from one in having a touch screen.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) {
    return canAddToHomeScreen(userAgent) ? 'ios' : 'unavailable';
  }
  if (isMacSafari(userAgent) && Number(/Version\/(\d+)/.exec(userAgent)?.[1]) >= MAC_SAFARI_INSTALL) return 'mac';
  return 'unavailable';
}
