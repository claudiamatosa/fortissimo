export const WALKTHROUGH_NAMES = ['student', 'teacher', 'composer'] as const;

/** Who a walkthrough is for. Each one has the same stops, and starts with what matters most to that person. */
export type WalkthroughName = (typeof WALKTHROUGH_NAMES)[number];

/** A page that a walkthrough stops on. */
export type Stop = 'practice' | 'songs' | 'add' | 'arrange' | 'compose';

export const WALKTHROUGHS: Record<WalkthroughName, readonly Stop[]> = {
  student: ['practice', 'songs', 'add', 'arrange', 'compose'],
  teacher: ['add', 'arrange', 'practice', 'songs', 'compose'],
  composer: ['compose', 'arrange', 'practice', 'songs', 'add'],
};

/** Phones have no room for these pages, so their stops only describe them. */
export const NEEDS_ROOM: ReadonlySet<Stop> = new Set(['arrange', 'compose']);

/** Where someone is: choosing a walkthrough, before the first stop, at a stop, or after the last. */
export type WalkthroughPlace =
  | { at: 'choice' }
  | { at: 'start' | 'end'; name: WalkthroughName }
  | { at: number; name: WalkthroughName };

/** The walkthrough that an address asks for, as in `?walkthrough=student`. */
export function walkthroughIn(search: string): WalkthroughName | undefined {
  const asked = new URLSearchParams(search).get('walkthrough');
  return WALKTHROUGH_NAMES.find((name) => name === asked);
}

/** The same address without the walkthrough, so that it starts once. */
export function withoutWalkthrough(search: string) {
  const params = new URLSearchParams(search);
  params.delete('walkthrough');
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}

/** One stop on. After the last comes the end. */
export function nextPlace(place: WalkthroughPlace): WalkthroughPlace {
  if (place.at === 'choice' || place.at === 'end') return place;
  if (place.at === 'start') return { at: 0, name: place.name };
  return place.at + 1 < WALKTHROUGHS[place.name].length
    ? { at: place.at + 1, name: place.name }
    : { at: 'end', name: place.name };
}

/** One stop back. Before the first comes the start. */
export function lastPlace(place: WalkthroughPlace): WalkthroughPlace {
  if (typeof place.at !== 'number') return place;
  return place.at > 0 ? { at: place.at - 1, name: place.name } : { at: 'start', name: place.name };
}

/** The stop someone is at, if any. */
export const stopAt = (place: WalkthroughPlace): Stop | undefined =>
  typeof place.at === 'number' ? WALKTHROUGHS[(place as { name: WalkthroughName }).name][place.at] : undefined;
