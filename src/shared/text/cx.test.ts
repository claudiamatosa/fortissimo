import { expect, test } from 'vitest';
import { cx } from './cx';

test('joins the class names that apply', () => {
  expect(cx('row', false, undefined, 'primary')).toBe('row primary');
  expect(cx(undefined, false)).toBeUndefined();
});
