import { expect, test } from 'vitest';
import { WORTH_RETRYING } from './failures';

test('only offers another try when the same song could work', () => {
  expect(WORTH_RETRYING.has('download')).toBe(true);
  expect(WORTH_RETRYING.has('reading-download')).toBe(true);
  expect(WORTH_RETRYING.has('too-large')).toBe(false);
  expect(WORTH_RETRYING.has('no-melody')).toBe(false);
  expect(WORTH_RETRYING.has('unsupported')).toBe(false);
});
