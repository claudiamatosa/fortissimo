import { test as base } from '@playwright/test';

export { expect, type Page } from '@playwright/test';

/** Failures that the page explains to the person. Tests check the explanation. */
const EXPLAINED = /^EngineError: /;

/**
 * How a browser can save a file. Chrome on a computer writes to files, which opens windows that tests can't answer, so
 * tests get a browser that can only download unless they ask for another:
 * - `files` writes to files in the private file system of the browser, as if they were chosen in those windows. The
 *   page can close the window with `window.fileWindow = 'closed'`, refuse permission to write with `'refused'`, and
 *   break writing with `'broken'`.
 * - `share` has a share sheet that takes any file, and lists what it was given in `window.shared`.
 */
export type FileAccess = 'download' | 'files' | 'share';

const FILE_ACCESS: Record<FileAccess, () => void> = {
  download: () => {
    for (const name of ['showSaveFilePicker', 'showOpenFilePicker'])
      Object.defineProperty(window, name, { value: undefined, configurable: true });
    for (const name of ['share', 'canShare'])
      Object.defineProperty(navigator, name, { value: undefined, configurable: true });
  },
  files: () => {
    const state = window as unknown as { fileWindow?: string; chosen: string[]; toOpen?: string };
    state.chosen = [];
    const folder = () => navigator.storage.getDirectory();
    const closed = () => state.fileWindow === 'closed';
    const define = (name: string, value: unknown) => Object.defineProperty(window, name, { value, configurable: true });
    define('showSaveFilePicker', async ({ suggestedName }: { suggestedName: string }) => {
      if (closed()) throw new DOMException('closed', 'AbortError');
      state.chosen.push(suggestedName);
      return (await folder()).getFileHandle(suggestedName, { create: true });
    });
    define('showOpenFilePicker', async () => {
      if (closed() || !state.toOpen) throw new DOMException('closed', 'AbortError');
      return [await (await folder()).getFileHandle(state.toOpen)];
    });
    const ask = (FileSystemFileHandle.prototype as unknown as { requestPermission: (...options: unknown[]) => unknown })
      .requestPermission;
    Object.defineProperty(FileSystemFileHandle.prototype, 'requestPermission', {
      value(this: FileSystemFileHandle, ...options: unknown[]) {
        return state.fileWindow === 'refused' ? Promise.resolve('denied') : ask.apply(this, options);
      },
      configurable: true,
    });
    const write = FileSystemFileHandle.prototype.createWritable;
    FileSystemFileHandle.prototype.createWritable = function (...options) {
      if (state.fileWindow === 'broken')
        return Promise.reject(new DOMException('locked', 'NoModificationAllowedError'));
      return write.apply(this, options);
    };
  },
  share: () => {
    const state = window as unknown as { shared: string[] };
    state.shared = [];
    for (const name of ['showSaveFilePicker', 'showOpenFilePicker'])
      Object.defineProperty(window, name, { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', {
      value: async ({ files }: { files: File[] }) => void state.shared.push(...files.map((file) => file.name)),
      configurable: true,
    });
  },
};

/** Playwright's test, which also fails if the page reports an error nobody expected, even when it looks fine. */
export const test = base.extend<{
  fileAccess: FileAccess;
  setFileAccess: undefined;
  expectedErrors: RegExp | undefined;
  watchErrors: undefined;
  practisesWhenReady: boolean;
  practiseWhenReady: undefined;
}>({
  expectedErrors: [undefined, { option: true }],
  fileAccess: ['download', { option: true }],
  setFileAccess: [
    async ({ context, fileAccess }, use) => {
      await context.addInitScript(FILE_ACCESS[fileAccess]);
      await use(undefined);
    },
    { auto: true },
  ],
  // A new score waits for "Let’s practise!", so that its details can be finished. Most tests are about what comes
  // after, so it is pressed for them whenever it appears. Tests of the waiting turn this off.
  practisesWhenReady: [true, { option: true }],
  practiseWhenReady: [
    async ({ page, practisesWhenReady }, use) => {
      if (practisesWhenReady)
        await page.addLocatorHandler(page.getByRole('button', { name: 'Let’s practise!' }), (button) => button.click());
      await use(undefined);
    },
    { auto: true },
  ],
  watchErrors: [
    async ({ context, expectedErrors }, use) => {
      const errors: string[] = [];
      context.on('weberror', (error) => errors.push(String(error.error())));
      // Includes anything the security policy blocks.
      context.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await use(undefined);
      base.expect(errors.filter((text) => !EXPLAINED.test(text) && !expectedErrors?.test(text))).toEqual([]);
    },
    { auto: true },
  ],
});
