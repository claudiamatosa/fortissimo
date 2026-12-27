import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { e2eSheetReader } from './e2eSheetReader';

const files = [new File(['%PDF-'], 'tune.pdf')];
const run = (scenario: string) => {
  history.replaceState(null, '', `?sheet=${scenario}`);
  return e2eSheetReader.read(files, () => {}, new AbortController().signal);
};
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  history.replaceState(null, '', '/');
});

test('reads a piece, or one that is hard to read', async () => {
  const ok = run('ok');
  await vi.runAllTimersAsync();
  expect(await ok).toMatchObject({ hardToRead: false, musicXml: expect.stringContaining('<score-partwise') });
  const hard = run('hard');
  await vi.runAllTimersAsync();
  expect((await hard).hardToRead).toBe(true);
});

test.each([
  ['no-music', 'no-music'],
  ['unreadable', 'unreadable'],
  ['too-large', 'too-large'],
  ['download', 'reading-download'],
])('can fail with %s', async (scenario, reason) => {
  const failure = expect(run(scenario)).rejects.toMatchObject({ reason });
  await vi.runAllTimersAsync();
  await failure;
});
