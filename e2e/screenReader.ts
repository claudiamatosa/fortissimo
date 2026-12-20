import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

/** The Virtual Screen Reader, built for browsers as one file. It's loaded into the page from here, never fetched. */
const CODE = readFileSync('node_modules/@guidepup/virtual-screen-reader/lib/esm/index.browser.js', 'utf8');

type Command = 'moveToNextHeading' | 'moveToNextHeadingLevel3' | 'moveToNextRegion' | 'moveToNextLandmark';

declare global {
  interface Window {
    // biome-ignore lint/suspicious/noExplicitAny: the screen reader's own types are for its module, which isn't imported here.
    virtual: any;
  }
}

/**
 * A screen reader made for tests, in the page: what it says is what a person using one would hear. The tests that use it
 * turn off the page's security policy, which otherwise refuses code from outside the app.
 */
export async function startScreenReader(page: Page) {
  await page.evaluate(async (code) => {
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    const { virtual } = await import(/* @vite-ignore */ url);
    window.virtual = virtual;
    await virtual.start({ container: document.body });
  }, CODE);
  const reader = {
    next: () => page.evaluate(() => window.virtual.next()),
    perform: (command: Command) => page.evaluate((c) => window.virtual.perform(window.virtual.commands[c]), command),
    act: () => page.evaluate(() => window.virtual.act()),
    press: (key: string) => page.evaluate((k) => window.virtual.press(k), key),
    lastSpoken: () => page.evaluate(() => window.virtual.lastSpokenPhrase() as Promise<string>),
    spoken: () => page.evaluate(() => window.virtual.spokenPhraseLog() as Promise<string[]>),
    clear: () => page.evaluate(() => window.virtual.clearSpokenPhraseLog()),
    stop: () => page.evaluate(() => window.virtual.stop()),
  };
  return reader;
}

export type ScreenReader = Awaited<ReturnType<typeof startScreenReader>>;
