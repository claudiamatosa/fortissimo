import { describe, expect, it, vi } from 'vitest';
import { startInstall } from './installer';

const MAC_SAFARI_16 =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Safari/605.1.15';
const MAC_SAFARI_17 =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';

function fakeWindow({
  standaloneQuery = false,
  standalone,
  userAgent = MAC_SAFARI_16,
  maxTouchPoints = 0,
}: {
  standaloneQuery?: boolean;
  standalone?: boolean;
  userAgent?: string;
  maxTouchPoints?: number;
} = {}) {
  const target = new EventTarget();
  Object.assign(target, {
    matchMedia: (query: string) => ({ matches: query === '(display-mode: standalone)' && standaloneQuery }),
    navigator: { userAgent, maxTouchPoints, standalone },
  });
  return target as unknown as Window;
}

function promptEvent(outcome: 'accepted' | 'dismissed') {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  const prompt = vi.fn(async () => {});
  Object.assign(event, { prompt, userChoice: Promise.resolve({ outcome }) });
  return { event, prompt };
}

describe('startInstall', () => {
  it('keeps the event', () => {
    const target = fakeWindow();
    const installer = startInstall(target);
    const listener = vi.fn();
    installer.subscribe(listener);
    const { event } = promptEvent('accepted');
    target.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(installer.state()).toBe('prompt');
    expect(listener).toHaveBeenCalled();
  });

  it('opens the sheet', async () => {
    const target = fakeWindow();
    const installer = startInstall(target);
    const { event, prompt } = promptEvent('accepted');
    target.dispatchEvent(event);
    await expect(installer.install()).resolves.toBe(true);
    expect(prompt).toHaveBeenCalledTimes(1);
  });

  it('can’t use an event twice', async () => {
    const target = fakeWindow();
    const installer = startInstall(target);
    const first = promptEvent('dismissed');
    target.dispatchEvent(first.event);
    await expect(installer.install()).resolves.toBe(false);
    expect(installer.state()).not.toBe('prompt');
    await expect(installer.install()).resolves.toBe(false);
    expect(first.prompt).toHaveBeenCalledTimes(1);
    target.dispatchEvent(promptEvent('dismissed').event);
    expect(installer.state()).toBe('prompt');
  });

  it('reads the device from the navigator of the window', () => {
    expect(startInstall(fakeWindow({ userAgent: MAC_SAFARI_17 })).state()).toBe('mac');
    expect(startInstall(fakeWindow({ userAgent: MAC_SAFARI_17, maxTouchPoints: 5 })).state()).toBe('ios');
  });

  it('is installed once the browser sends appinstalled', () => {
    const target = fakeWindow();
    const installer = startInstall(target);
    target.dispatchEvent(new Event('appinstalled'));
    expect(installer.state()).toBe('installed');
  });

  it('asks again for songs to be kept once installed', async () => {
    const target = fakeWindow();
    const persist = vi.fn(async () => true);
    Object.assign(target.navigator, { storage: { persisted: async () => false, persist } });
    localStorage.setItem('storage-asked', '1');
    try {
      startInstall(target);
      target.dispatchEvent(new Event('appinstalled'));
      await vi.waitFor(() => expect(persist).toHaveBeenCalledOnce());
    } finally {
      localStorage.removeItem('storage-asked');
    }
  });

  it('starts installed in a standalone display mode', () => {
    expect(startInstall(fakeWindow({ standaloneQuery: true })).state()).toBe('installed');
  });

  it('starts installed when navigator.standalone is true', () => {
    expect(startInstall(fakeWindow({ standalone: true })).state()).toBe('installed');
  });

  it('resolves false when prompt rejects', async () => {
    const target = fakeWindow();
    const installer = startInstall(target);
    const { event, prompt } = promptEvent('accepted');
    prompt.mockRejectedValue(new Error('InvalidStateError'));
    target.dispatchEvent(event);
    await expect(installer.install()).resolves.toBe(false);
  });

  it('resolves false when userChoice rejects', async () => {
    const target = fakeWindow();
    const installer = startInstall(target);
    const { event } = promptEvent('accepted');
    const rejected = Promise.reject(new Error('failed'));
    rejected.catch(() => {});
    Object.assign(event, { userChoice: rejected });
    target.dispatchEvent(event);
    await expect(installer.install()).resolves.toBe(false);
  });

  it('starts in a window without matchMedia', () => {
    const target = fakeWindow();
    Object.assign(target, { matchMedia: undefined });
    expect(startInstall(target).state()).not.toBe('installed');
  });

  it('stops telling', () => {
    const target = fakeWindow();
    const installer = startInstall(target);
    const listener = vi.fn();
    const stop = installer.subscribe(listener);
    stop();
    target.dispatchEvent(promptEvent('accepted').event);
    expect(listener).not.toHaveBeenCalled();
  });

  it('returns the same installer for the same window', () => {
    const target = fakeWindow();
    expect(startInstall(target)).toBe(startInstall(target));
  });
});
