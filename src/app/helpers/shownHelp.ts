import type { Help } from '@claudiamatosa/fortissimo-core/score/musicxml';
import type { PracticeSettings } from '@/logic/project/types';

type Shown = Pick<PracticeSettings, 'fingers'>;

/** Which notes are numbered until someone chooses: only those away from their usual string. */
export const USUAL_FINGERS = 'unusual';

/** What is written around the notes on the page, from the switches under Show: finger numbers at most, only where the
 * string isn't the usual one or on every note. Strings and note names aren't on the page. */
export const shownHelp = ({ fingers = USUAL_FINGERS }: Shown = {}): Help => ({ fingers, strings: false });
