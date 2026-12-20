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

/** The first Safari that can add a website to the Dock. */
const MAC_SAFARI_INSTALL = 17;

function isMacSafari(userAgent: string) {
  if (!/Macintosh/.test(userAgent) || /Chrome|Chromium|CriOS|Edg|Firefox|FxiOS|OPR/.test(userAgent)) return false;
  return /Version\/\d/.test(userAgent) && /Safari\//.test(userAgent);
}

/** Works out the way to install from what the browser reports, in order of precedence. */
export function installState({ standalone, hasPrompt, userAgent, touchPoints }: InstallFacts): InstallState {
  if (standalone) return 'installed';
  if (hasPrompt) return 'prompt';
  // iPadOS reports a Mac, and is told apart by its touch screen.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) return 'ios';
  if (isMacSafari(userAgent) && Number(/Version\/(\d+)/.exec(userAgent)?.[1]) >= MAC_SAFARI_INSTALL) return 'mac';
  return 'unavailable';
}
