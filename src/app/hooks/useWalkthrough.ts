import { createContext, use } from 'react';
import type { Stop, WalkthroughName } from '@/logic/walkthrough/walkthroughs';

/** Starts a walkthrough, from the card before its first stop. */
export type StartWalkthrough = (name: WalkthroughName) => void;

interface Walkthrough {
  start: StartWalkthrough;
  /** The stop that a walkthrough is at, while there is one. */
  stop?: Stop;
}

export const WalkthroughContext = createContext<Walkthrough | undefined>(undefined);

/** For what starts a walkthrough. Outside a WalkthroughGuide, as in a story, nothing starts. */
export const useWalkthrough = (): StartWalkthrough => use(WalkthroughContext)?.start ?? nothing;

/** For a page that shows something else while a walkthrough is there. */
export const useWalkthroughStop = (): Stop | undefined => use(WalkthroughContext)?.stop;

const nothing = () => {};
