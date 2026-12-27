import { afterEach, expect, test, vi } from 'vitest';
import { lookForUpdate, startOffline } from './updates';

afterEach(() => vi.restoreAllMocks());

/** A worker that is being installed, until the test says how that went. */
class FakeWorker extends EventTarget {
  state = 'installing';
  becomes(state: string) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

function fakeContainer(found: { installing?: object; waiting?: object } = {}, updateFails = false) {
  const registration = {
    update: vi.fn(async () => {
      if (updateFails) throw new TypeError('Failed to fetch');
    }),
    installing: null,
    waiting: null,
    ...found,
  };
  const container = Object.assign(new EventTarget(), {
    controller: null as object | null,
    register: vi.fn(async () => registration),
    getRegistration: vi.fn(async () => registration),
  });
  const takeOver = () => {
    container.controller = {};
    container.dispatchEvent(new Event('controllerchange'));
  };
  return { container: container as unknown as ServiceWorkerContainer, registration, takeOver };
}
const online = (on: boolean) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(on);

test('keeps the app for offline use, and looks for updates when the connection comes back', async () => {
  const { container, registration } = fakeContainer();
  await startOffline(container);
  expect(container.register).toHaveBeenCalledWith('./sw.js', { updateViaCache: 'none' });
  window.dispatchEvent(new Event('online'));
  expect(registration.update).toHaveBeenCalledOnce();
});

test('carries on where the app can’t be kept', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { container } = fakeContainer();
  vi.mocked(container.register).mockRejectedValue(new Error('No service workers here'));
  await startOffline(container);
  await startOffline(undefined);
  expect(warn).toHaveBeenCalledOnce();
});

test('says when this is the latest version', async () => {
  online(true);
  expect(await lookForUpdate(fakeContainer().container)).toBe('latest');
});

test('an update is ready once all of it is kept', async () => {
  online(true);
  const worker = new FakeWorker();
  const found = vi.fn();
  const looking = lookForUpdate(fakeContainer({ installing: worker }).container).then(found);
  worker.becomes('installed');
  await new Promise((resolve) => setTimeout(resolve));
  expect(found).not.toHaveBeenCalled();
  worker.becomes('activated');
  await looking;
  expect(found).toHaveBeenCalledWith('ready');
});

test('an update that can’t be kept isn’t offered', async () => {
  online(true);
  const worker = new FakeWorker();
  const looking = lookForUpdate(fakeContainer({ installing: worker }).container);
  await new Promise((resolve) => setTimeout(resolve));
  worker.becomes('redundant');
  expect(await looking).toBe('failed');
});

test('an update that came while the app was open is ready, even without a connection', async () => {
  online(false);
  const { container, takeOver } = fakeContainer();
  await startOffline(container);
  // The first worker of all keeps the version that is open.
  takeOver();
  expect(await lookForUpdate(container)).toBe('offline');
  takeOver();
  expect(await lookForUpdate(container)).toBe('ready');
});

test('says when there is no connection to check with', async () => {
  online(false);
  const { container, registration } = fakeContainer();
  expect(await lookForUpdate(container)).toBe('offline');
  expect(registration.update).not.toHaveBeenCalled();
});

test('says when checking didn’t work', async () => {
  online(true);
  expect(await lookForUpdate(fakeContainer({}, true).container)).toBe('failed');
  expect(await lookForUpdate(undefined)).toBe('failed');
});
