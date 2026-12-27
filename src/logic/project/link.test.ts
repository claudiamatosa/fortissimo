import { expect, test } from 'vitest';
import { isLink, readLink } from './link';

test('keeps the address of a web page', () => {
  expect(readLink('https://imslp.org/wiki/Minuet_in_G')).toBe('https://imslp.org/wiki/Minuet_in_G');
  expect(readLink('  http://example.org/a?b=1#c ')).toBe('http://example.org/a?b=1#c');
});

test('adds https:// to an address typed without it', () => {
  expect(readLink('imslp.org/wiki/Minuet_in_G')).toBe('https://imslp.org/wiki/Minuet_in_G');
});

test('is empty for nothing at all', () => {
  expect(readLink('   ')).toBe('');
});

test('refuses what isn’t a web page', () => {
  expect(readLink('javascript:alert(1)')).toBeUndefined();
  expect(readLink('data:text/html,hi')).toBeUndefined();
  expect(readLink('file:///etc/passwd')).toBeUndefined();
  expect(readLink('mailto:someone@example.org')).toBeUndefined();
  expect(readLink('Northbound by Noor')).toBeUndefined();
  expect(readLink('https://song')).toBeUndefined();
  expect(readLink('https://name:secret@example.org')).toBeUndefined();
  expect(readLink(`https://example.org/${'a'.repeat(2000)}`)).toBeUndefined();
});

test('trusts only links that could have been typed here', () => {
  expect(isLink('https://imslp.org/wiki/Minuet_in_G')).toBe(true);
  expect(isLink('imslp.org/wiki/Minuet_in_G')).toBe(false);
  expect(isLink('javascript:alert(1)')).toBe(false);
  expect(isLink('')).toBe(false);
  expect(isLink(42)).toBe(false);
});
