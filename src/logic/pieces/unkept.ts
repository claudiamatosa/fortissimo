import type { PracticeSettings, Project } from '@/logic/project/types';
import { pieceOf } from './catalogue';

/**
 * A ready-made piece opens without being added to the songs. It is added when the person says so, or as soon as they
 * change something. The song has the same address each time, so that a refresh opens the piece again.
 */
const PREFIX = 'piece-';

export const songIdOf = (piece: string) => `${PREFIX}${piece}`;

export const pieceOfSong = (id: string) => (id.startsWith(PREFIX) ? pieceOf(id.slice(PREFIX.length)) : undefined);

/** A song like any other. */
export const kept = ({ unkept: _, ...song }: Project): Project => song;

/** What changes by itself while a song plays, and what is only opened or closed on the page. */
const NOT_CHANGES = new Set<keyof PracticeSettings>([
  'position',
  'measure',
  'finished',
  'fingerboard',
  'pencil',
  'violin',
  'onlyOpen',
]);

const isChanged = (before: Project, after: Project) =>
  before.edits !== after.edits ||
  before.takes !== after.takes ||
  before.title !== after.title ||
  before.composer !== after.composer ||
  before.link !== after.link ||
  (Object.keys({ ...before.settings, ...after.settings }) as (keyof PracticeSettings)[]).some(
    (setting) => !NOT_CHANGES.has(setting) && before.settings[setting] !== after.settings[setting],
  );

/** `after`, added to the songs if it is a piece that wasn't among them and something in it is different. */
export const keptOnceChanged = (before?: Project, after?: Project) =>
  before && after?.unkept && before.id === after.id && isChanged(before, after) ? kept(after) : after;
