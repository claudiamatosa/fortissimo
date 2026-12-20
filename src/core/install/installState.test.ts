import { describe, expect, it } from 'vitest';
import { type InstallFacts, installState } from './installState';

const iPhoneSafari =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const iPhoneChrome =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0.6312.52 Mobile/15E148 Safari/604.1';
const macSafari17 =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
const macSafari16 =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Safari/605.1.15';
const macChrome =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36';
const windowsFirefox = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:124.0) Gecko/20100101 Firefox/124.0';

function facts(overrides: Partial<InstallFacts>): InstallFacts {
  return { standalone: false, hasPrompt: false, userAgent: windowsFirefox, touchPoints: 0, ...overrides };
}

describe('installState', () => {
  it('is installed when the app opens as its own window, whatever else is true', () => {
    expect(installState(facts({ standalone: true, hasPrompt: true, userAgent: iPhoneSafari }))).toBe('installed');
  });

  it('is prompt when the browser offered an install sheet', () => {
    expect(installState(facts({ hasPrompt: true, userAgent: macChrome }))).toBe('prompt');
  });

  it('is ios in Safari on an iPhone', () => {
    expect(installState(facts({ userAgent: iPhoneSafari, touchPoints: 5 }))).toBe('ios');
  });

  it('is ios in Chrome on an iPhone', () => {
    expect(installState(facts({ userAgent: iPhoneChrome, touchPoints: 5 }))).toBe('ios');
  });

  it('is ios on an iPad, which reports a Mac', () => {
    expect(installState(facts({ userAgent: macSafari17, touchPoints: 5 }))).toBe('ios');
  });

  it('is mac in Safari 17 on a Mac', () => {
    expect(installState(facts({ userAgent: macSafari17, touchPoints: 0 }))).toBe('mac');
  });

  it('is unavailable in Safari 16 on a Mac', () => {
    expect(installState(facts({ userAgent: macSafari16 }))).toBe('unavailable');
  });

  it('is unavailable in Chrome on a Mac without an install sheet', () => {
    expect(installState(facts({ userAgent: macChrome, hasPrompt: false }))).toBe('unavailable');
  });

  it('is unavailable in Firefox on Windows', () => {
    expect(installState(facts({ userAgent: windowsFirefox }))).toBe('unavailable');
  });
});
