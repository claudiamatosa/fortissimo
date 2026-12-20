import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

export const fixture = (name: string) => `e2e/fixtures/${name}`;

/** How the stand-in for the audio models should behave. See src/core/engine/e2eEngine.ts. */
export type Scenario = 'ok' | 'slow' | 'unsupported' | 'download' | 'no-melody' | 'no-beat' | 'failed';

/** Loads the app afresh, then goes to where music is added. Only a new address after # would not load it again. */
async function openAt(page: Page, search: string) {
  await page.goto(`/${search}`);
  await page.goto(`/${search}#/add`);
}
export const openApp = (page: Page, scenario: Scenario = 'ok') => openAt(page, `?engine=${scenario}`);
/** Opens the app as a browser without WebGPU would see it. */
export const openWithoutGpu = (page: Page, scenario: Scenario = 'ok') => openAt(page, `?engine=${scenario}&gpu=none`);

/** How the stand-in for homr-web should behave. See src/core/sheet/e2eSheetReader.ts. */
export type SheetScenario =
  | 'ok'
  | 'slow'
  | 'hard'
  | 'no-music'
  | 'unreadable'
  | 'too-large'
  | 'download'
  | 'movements'
  | 'scanned-movements';
export const openForSheet = (page: Page, scenario: SheetScenario = 'ok') => openAt(page, `?sheet=${scenario}`);

export const chooseFile = (page: Page, name = 'northbound.mp3') =>
  page.getByLabel('Choose a file').setInputFiles(fixture(name));

/** A new song, which opens in practice. */
export async function reachPractice(page: Page) {
  await openApp(page);
  await chooseFile(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
  // The music takes a moment to be drawn, and a click at that moment can miss.
  await page.locator('.vf-note').first().waitFor();
}

/** Another page of the open song. Phones have no tabs for them, so the address changes instead. */
async function toPage(page: Page, name: 'practice' | 'edit') {
  // A song that has just been opened takes a moment to have an address.
  await page.waitForURL(/\/(practice|edit|compose)$/);
  if (page.url().endsWith(`/${name}`)) return;
  // The tabs are drawn with the page. Going to the address instead loads the app again, before the song may be saved.
  await page.getByRole('heading', { level: 1 }).waitFor();
  const tab = { practice: 'Practice', edit: 'Arrange' }[name];
  const link = page.getByRole('navigation', { name: 'Modes' }).getByRole('link', { name: tab });
  if (await link.isVisible()) await link.click();
  else await page.goto(page.url().replace(/\/(practice|edit)\b.*$/, `/${name}`));
  await page.waitForURL(new RegExp(`/${name}$`));
  // The page before is there until this one has been loaded.
  await page.getByRole('heading', { level: 1, name: new RegExp(`^${tab} `) }).waitFor();
}
export const toPractice = (page: Page) => toPage(page, 'practice');
export const toArrange = (page: Page) => toPage(page, 'edit');

/** Opens a setting on the playback bar. On phones, the sound and what is shown are under More. */
export async function openSetting(page: Page, name: 'Speed' | 'Repeat' | 'Sound') {
  const button = page.getByRole('button', { name: new RegExp(`^${name}, `) });
  await page.getByRole('slider', { name: 'Position' }).waitFor();
  if (await button.isVisible()) return button.click();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('button', { name: /^Sound/ }).click();
}
/** The switches for what is shown on the music: beside it, behind a tab, or under More on phones. */
export async function openShow(page: Page) {
  const tab = page.getByRole('button', { name: 'Open Playing help' });
  const more = page.getByRole('button', { name: 'More', exact: true });
  await page.getByRole('slider', { name: 'Position' }).waitFor();
  if (await tab.isVisible()) await tab.click();
  else if (await more.isVisible()) await more.click();
}
export const close = (page: Page) => page.keyboard.press('Escape');

/** Turns on Music as text, in Playing help, or under More on phones. */
export async function turnOnMusicText(page: Page) {
  await openShow(page);
  const music = page.getByRole('switch', { name: 'Music as text' });
  await music.click();
  await expect(music).toHaveAttribute('aria-checked', 'true');
  await close(page);
}

/** Changes the level above the music, or under More on phones. */
export async function chooseLevel(page: Page, level: string) {
  const button = page.getByRole('button', { name: /^Level, / });
  const isThere = await button.isVisible();
  if (isThere) await button.click();
  else {
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: /^Level/ }).click();
  }
  // Choosing closes the list above the music, so there is nothing left to check afterwards.
  await page.getByRole('radio', { name: level }).click({ force: true });
  if (isThere) await page.getByRole('button', { name: `Level, ${level}` }).waitFor();
  else await close(page);
}

/** Checks the level above the music, or under More on phones. */
export async function showsLevel(page: Page, level: string) {
  await page.locator('.vf-note').first().waitFor();
  const more = page.getByRole('button', { name: 'More', exact: true });
  if (!(await more.isVisible())) return expect(page.getByRole('button', { name: `Level, ${level}` })).toBeVisible();
  await more.click();
  await expect(page.getByRole('button', { name: new RegExp(`^Level ?${level}$`) })).toBeVisible();
  return close(page);
}

/** Downloads something from Export, such as "To print PDF". */
export async function exported(page: Page, name: string) {
  const row = page.getByRole('button', { name, exact: true });
  if (!(await row.isVisible())) await page.getByRole('button', { name: 'Export', exact: true }).click();
  const isPrint = name === 'To print PDF';
  // Printing asks what to include first.
  if (isPrint) await row.click();
  const file = await download(page, isPrint ? /^Save as PDF$/ : new RegExp(`^${name}$`));
  await close(page);
  return file;
}

/** From a song to adding another one. */
export async function addAnother(page: Page) {
  await page.getByRole('banner').getByRole('link', { name: 'Your music' }).click();
  await page.getByRole('banner').getByRole('link', { name: 'Add a piece' }).click();
}

/** A score that is ready, or sheet music in MusicXML, waits for this before it opens in practice. */
export async function practise(page: Page) {
  await page.getByRole('button', { name: 'Let’s practise!' }).click();
}

/** A new song read from sheet music, with its score drawn. */
export async function reachSheet(page: Page, name = 'ode-to-joy.musicxml', title = 'Ode to Joy') {
  await openApp(page);
  await chooseFile(page, name);
  await expect(page.getByRole('heading', { level: 1, name: `Practice ${title}` })).toBeVisible();
  await page.locator('.vf-note').first().waitFor();
}

/** The editor, on screens big enough for it. */
export async function reachEditor(page: Page) {
  await reachPractice(page);
  await toArrange(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Arrange northbound' })).toBeVisible();
  await page.locator('.vf-note').first().waitFor();
}

/** From any page of a song, or from adding one. */
export async function toSongs(page: Page) {
  await page.getByRole('banner').getByRole('link', { name: 'Your music' }).click();
  await page.getByRole('searchbox', { name: 'Find a song' }).waitFor();
}
/** Each song in the list. */
export const songRows = (page: Page) => page.locator('[data-song]');
/** Opens what can be done with a song in the list, and does one of those things. */
export async function withSong(page: Page, title: string, choice: string) {
  await page.getByRole('button', { name: `More for ${title}` }).click();
  await page
    .getByRole('group', { name: `More for ${title}` })
    .getByText(choice, { exact: true })
    .click();
}

/** The latest changes are in the browser. Phones don't show these words, so they are read and not looked for. */
export const saved = (page: Page, options?: { timeout?: number }) =>
  expect(page.getByTestId('save-status')).toHaveText('Saved in this browser', options);

export async function download(page: Page, button: string | RegExp) {
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: button }).first().click();
  const file = await started;
  return { name: file.suggestedFilename(), bytes: readFileSync(await file.path()) };
}

export const SAVE_FILE = 'Save file';

/** Two songs in the list: northbound, from a recording, and Ode to Joy, from sheet music. */
export async function reachTwoSongs(page: Page) {
  await reachPractice(page);
  await saved(page);
  await addAnother(page);
  await chooseFile(page, 'ode-to-joy.musicxml');
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Ode to Joy' })).toBeVisible();
  await saved(page);
  await toSongs(page);
}

/** Shows "Save music" and "Open saved music" on Your music, which phones keep behind one button. */
export async function showMusicButtons(page: Page) {
  const both = page.getByRole('button', { name: 'Save or open music' });
  if (await both.isVisible()) await both.click();
}

/** Opens the list of music to save, from Your music. */
export async function chooseMusicToSave(page: Page) {
  await showMusicButtons(page);
  await page.getByRole('button', { name: 'Save music' }).click();
  return page.getByRole('dialog', { name: 'Save music to your computer' });
}

/** Saves every song as one file, from Your music. */
export async function saveAllMusic(page: Page) {
  const dialog = await chooseMusicToSave(page);
  await dialog.getByRole('checkbox', { name: /^All \d+ pieces$/ }).check();
  return download(page, /^Save \d+ pieces$/);
}

/** Opens a file from Your music. For one with several pieces, the answer is the list of them. */
export async function openMusic(page: Page, file: { name: string; bytes: Buffer }) {
  await showMusicButtons(page);
  await page
    .getByLabel('Open saved music')
    .setInputFiles({ name: file.name, mimeType: 'application/octet-stream', buffer: file.bytes });
  return page.getByRole('dialog', { name: 'Add music from this file' });
}

/**
 * Records the text of matching elements, or the value of one attribute, whenever the page changes. For things that are
 * on screen for a moment only, which a test on a busy computer can miss. Returns how to read the list, in order.
 */
export async function recordText(page: Page, selector: string, attribute?: string) {
  await page.evaluate(
    ([selector, attribute]) => {
      const seen: string[] = [];
      Object.assign(window, { seen });
      new MutationObserver(() => {
        for (const element of document.querySelectorAll(selector!)) {
          const text = (attribute ? element.getAttribute(attribute) : element.textContent) ?? '';
          if (seen.at(-1) !== text) seen.push(text);
        }
      }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
    },
    [selector, attribute],
  );
  return () => page.evaluate(() => (window as unknown as { seen: string[] }).seen);
}

/** How the recordings of every song are kept in the browser: 'wav' or 'opus', and their size. */
export const keptRecordings = (page: Page) =>
  page.evaluate(async () => {
    const store = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('counterpart', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    type Kept = {
      original?: ArrayBuffer;
      backing?: ArrayBuffer;
      opus?: { original?: ArrayBuffer; backing?: ArrayBuffer };
    };
    const all = await new Promise<Kept[]>((resolve) => {
      const request = store.transaction('audio').objectStore('audio').getAll();
      request.onsuccess = () => resolve(request.result);
    });
    store.close();
    return all.flatMap((song) =>
      (['original', 'backing'] as const).flatMap((kind) => [
        ...(song[kind] ? [{ kind, format: 'wav', bytes: song[kind].byteLength }] : []),
        ...(song.opus?.[kind] ? [{ kind, format: 'opus', bytes: song.opus[kind].byteLength }] : []),
      ]),
    );
  });

/** Whether songs stay WAV in this browser: WebKit on a Mac weakens the bass, but WebKit on Linux, as on GitHub, doesn't. */
/** Safari keeps a recording as WAV where its encoder would change the sound, as it can weaken the bass. */
export const mayKeepWav = (browserName: string) => browserName === 'webkit' && process.platform === 'darwin';

/**
 * Waits until the recordings of the only song are compressed. Safari compresses only where the sound stays the same,
 * so there either is fine, once it has had the time.
 */
export async function shrunk(page: Page, browserName: string, timeout = 20_000) {
  const kinds = async () => (await keptRecordings(page)).map((r) => r.kind);
  if (mayKeepWav(browserName)) {
    await page.waitForTimeout(5000);
    expect(await kinds()).toEqual(['original', 'backing']);
    return;
  }
  await expect
    .poll(async () => (await keptRecordings(page)).map((r) => `${r.kind} ${r.format}`), { timeout })
    .toEqual(['original opus', 'backing opus']);
}

/** How alike two 16-bit stereo WAV files are with no shift in time: 1 when they are the same. */
export function likeness(a: Buffer, b: Buffer) {
  if (Math.abs(a.length - b.length) > 8) return 0;
  let [aa, bb, ab] = [0, 0, 0];
  for (let i = 44; i + 1 < Math.min(a.length, b.length); i += 2) {
    const [x, y] = [a.readInt16LE(i), b.readInt16LE(i)];
    aa += x * x;
    bb += y * y;
    ab += x * y;
  }
  return ab / Math.sqrt(aa * bb);
}

/** An empty page to compose on, from the first visit. */
export async function newSong(page: Page) {
  await page.goto('/?engine=ok');
  await page.getByRole('button', { name: 'Compose', exact: true }).first().click();
  await expect(page.getByRole('application')).toBeFocused();
  await page.getByTestId('score-view').locator('svg').first().waitFor();
}

/** Safari on an iPhone, which has steps for adding the app to the Home Screen. */
export const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

/**
 * Leaves out the suggestion to install, as after "Not now", for tests that click on the list where the notice could
 * be. Call it before opening the app.
 */
export async function withoutInstallSuggestion(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('install-not-now', '1');
    } catch {
      // Pages with no storage of their own, such as about:blank.
    }
  });
}

/**
 * Makes the browser offer to install the app, as Chrome and Edge do: sends a `beforeinstallprompt` event whose sheet
 * ends in the given answer, followed by `appinstalled` when it is accepted. The app must be open already.
 * `installSheets` counts how often the sheet was opened.
 */
export async function offerInstall(page: Page, outcome: 'accepted' | 'dismissed') {
  await page.evaluate((outcome) => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    const state = window as unknown as { installSheets?: number };
    state.installSheets = 0;
    Object.assign(event, {
      prompt: async () => {
        state.installSheets = (state.installSheets ?? 0) + 1;
        if (outcome === 'accepted') setTimeout(() => window.dispatchEvent(new Event('appinstalled')));
      },
      userChoice: Promise.resolve({ outcome }),
    });
    window.dispatchEvent(event);
  }, outcome);
}

/** How many times the install sheet offered with `offerInstall` was opened. */
export const installSheets = (page: Page) =>
  page.evaluate(() => (window as unknown as { installSheets?: number }).installSheets ?? 0);

/** Makes every page of the context open as the installed app does, in a window of its own. Call it before opening the app. */
export async function asInstalled(page: Page) {
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window);
    // A list of matches has only getters, so the answer is a copy in which `matches` is true.
    window.matchMedia = (query: string) => {
      const list = matchMedia(query);
      if (!query.includes('display-mode: standalone')) return list;
      return {
        media: query,
        matches: true,
        onchange: null,
        addEventListener: list.addEventListener.bind(list),
        removeEventListener: list.removeEventListener.bind(list),
        addListener: list.addListener.bind(list),
        removeListener: list.removeListener.bind(list),
        dispatchEvent: list.dispatchEvent.bind(list),
      };
    };
  });
}
