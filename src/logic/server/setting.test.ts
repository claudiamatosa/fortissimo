import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { chosenServer, makeScoresHere, makeScoresOn, onServerChange, readServerSetting } from './setting';

const server = { address: 'https://scores.example.org', key: 'example-key' };
beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

test('makes scores on this device until a server is chosen', () => {
  expect(chosenServer()).toBeUndefined();
  makeScoresOn(server);
  expect(chosenServer()).toEqual(server);
});

test('keeps the address and the key for going back', () => {
  makeScoresOn(server);
  makeScoresHere();
  expect(chosenServer()).toBeUndefined();
  expect(readServerSetting()).toEqual({ on: false, server });
});

test('gives the same object until something changes', () => {
  makeScoresOn(server);
  expect(readServerSetting()).toBe(readServerSetting());
});

test.each([
  'nonsense',
  'null',
  '{"on":true}',
  '{"on":true,"address":"http://scores.example.org"}',
  '{"on":true,"address":"https://scores.example.org/"}',
])('leaves out a stored setting that could not have been made here: %s', (stored) => {
  localStorage.setItem('server', stored);
  expect(readServerSetting()).toEqual({ on: false });
});

test('tells when it changes, here or in another tab', () => {
  const changed = vi.fn();
  const stop = onServerChange(changed);
  makeScoresOn(server);
  expect(changed).toHaveBeenCalledTimes(1);
  window.dispatchEvent(new Event('storage'));
  expect(changed).toHaveBeenCalledTimes(2);
  stop();
  makeScoresHere();
  expect(changed).toHaveBeenCalledTimes(2);
});

test('works for this visit where the browser keeps nothing', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  makeScoresOn(server);
  expect(chosenServer()).toEqual(server);
  makeScoresHere();
  expect(chosenServer()).toBeUndefined();
});

test('goes back to this device even when there is no room to keep that', () => {
  makeScoresOn(server);
  const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  makeScoresHere();
  expect(chosenServer()).toBeUndefined();
  // Nor does the next visit find the server that was turned off.
  expect(localStorage.getItem('server')).toBeNull();
  full.mockRestore();
  makeScoresOn(server);
  expect(chosenServer()).toEqual(server);
  expect(localStorage.getItem('server')).toContain(server.address);
});
