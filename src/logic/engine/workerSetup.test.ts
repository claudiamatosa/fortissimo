// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

test('lets libraries read window in a worker', async () => {
  const worker = {};
  vi.stubGlobal('self', worker);
  await import('./workerSetup');
  expect(worker).toHaveProperty('window', undefined);
});

test('leaves a real window alone', async () => {
  const page = { window: 'the page' };
  vi.stubGlobal('self', page);
  await import('./workerSetup');
  expect(page.window).toBe('the page');
});
