import { expect, test } from 'vitest';
import { hasRoom, MOST_ENDINGS, MOST_IDEAS } from './limits';
import { EMPTY_SCORE } from './newSong';

const endings = (count: number) => ({
  measure: 1,
  chosen: 1,
  list: Array.from({ length: count }, (_, i) => ({ id: i + 1 })),
});
const ideas = (count: number) => Array.from({ length: count }, (_, i) => ({ id: i + 1, kept: { score: EMPTY_SCORE } }));

test('has room for as many endings and ideas as a file can have, and no more', () => {
  expect(hasRoom(null)).toBe(true);
  expect(hasRoom({ endings: endings(MOST_ENDINGS), ideas: ideas(MOST_IDEAS) })).toBe(true);
  expect(hasRoom({ endings: endings(MOST_ENDINGS + 1) })).toBe(false);
  expect(hasRoom({ ideas: ideas(MOST_IDEAS + 1) })).toBe(false);
});
