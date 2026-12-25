import { expect, it } from 'vitest';
import { instrumentOf } from './instruments';

it.each([
  [{ name: 'Viola' }, 'strings'],
  [{ name: 'Violoncello' }, 'strings'],
  [{ name: 'Kontrabass' }, 'strings'],
  [{ name: 'Violini II' }, 'strings'],
  [{ name: 'Bassoon' }, 'winds'],
  [{ name: 'Bass Clarinet' }, 'winds'],
  [{ name: 'Horn in F' }, 'winds'],
  [{ name: 'Bass Drum' }, undefined],
  [{ name: 'Cembalo' }, undefined],
  [{ name: 'Piano' }, undefined],
  [{ name: 'Harp' }, undefined],
  [{ name: '' }, undefined],
  [{ name: 'Part 2', sound: 'strings.cello' }, 'strings'],
  [{ name: 'Part 2', sound: 'wind.flutes.flute' }, 'winds'],
  [{ name: 'Part 2', sound: 'brass.trumpet' }, 'winds'],
  // The sound says more than the name, and a harp or a guitar is plucked.
  [{ name: 'Strings', sound: 'pluck.harp' }, undefined],
  [{ name: 'Part 2', sound: 'keyboard.piano', program: 43 }, undefined],
  [{ name: 'Part 2', program: 43 }, 'strings'],
  [{ name: 'Part 2', program: 74 }, 'winds'],
  [{ name: 'Part 2', program: 47 }, undefined],
  // Many programs leave the piano as the MIDI sound of every part.
  [{ name: 'Viola', program: 1 }, 'strings'],
] as const)('%o', (part, kind) => expect(instrumentOf(part)).toBe(kind));
