import { expect, test } from 'vitest';
import { hostOf, readAddress } from './address';

test.each([
  ['https://scores.example.org', 'https://scores.example.org'],
  [' https://Scores.example.org/ ', 'https://scores.example.org'],
  ['scores.example.org', 'https://scores.example.org'],
  ['scores.example.org:8443', 'https://scores.example.org:8443'],
  ['https://example.org/music/', 'https://example.org/music'],
  ['https://scores.example.org/graphql', 'https://scores.example.org'],
  ['localhost:4000', 'http://localhost:4000'],
  ['http://127.0.0.1:4000/graphql/', 'http://127.0.0.1:4000'],
  ['http://[::1]:4000', 'http://[::1]:4000'],
])('reads %s', (typed, address) => {
  expect(readAddress(typed)).toBe(address);
  // Reading it again changes nothing, which the worker and the stored setting rely on.
  expect(readAddress(address)).toBe(address);
});

test.each([
  '',
  'my server',
  'http://scores.example.org',
  'http://localhost.example.org',
  'ftp://scores.example.org',
  'javascript:alert(1)',
  'https://me:secret@scores.example.org',
  'https://scores.example.org/?key=1',
  'https://scores.example.org/#a',
  `https://${'a'.repeat(600)}.org`,
])('refuses "%s"', (typed) => {
  expect(readAddress(typed)).toBeUndefined();
});

test('names a server by its host', () => {
  expect(hostOf('https://scores.example.org:8443/music')).toBe('scores.example.org:8443');
});
