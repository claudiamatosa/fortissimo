import { strToU8, zipSync } from 'fflate';
import { MODELS } from '../src/logic/engine/models';
import {
  addAnother,
  chooseFile,
  chooseLevel,
  download,
  exported,
  keptRecordings,
  likeness,
  openApp,
  openSetting,
  reachPractice,
  SAVE_FILE,
  saved,
  showsLevel,
  shrunk,
  songRows,
  toPractice,
  toSongs,
  withSong,
} from './helpers';
import { expect, type Page, test } from './test';

const importTitle = 'Add a piece';
const welcomeTitle = 'Shall we practise?';

test('opens the same song after a refresh', async ({ page }) => {
  await reachPractice(page);
  await chooseLevel(page, 'Expert');
  await saved(page);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
  await showsLevel(page, 'Expert');
});

test('keeps every backing track, in the browser and in saved files', async ({ page, browserName }) => {
  const tracks = async (page: Page) => {
    const files = [];
    for (const name of ['Backing WAV', 'Backing and metronome WAV', 'Metronome only WAV'])
      files.push((await exported(page, name)).bytes);
    return files;
  };
  const expectSame = (after: Buffer[]) => {
    for (const [i, bytes] of after.entries()) expect(likeness(bytes, before[i]), `track ${i}`).toBeGreaterThan(0.99);
  };
  await reachPractice(page);
  const before = await tracks(page);
  await shrunk(page, browserName);
  await page.reload();
  expectSame(await tracks(page));
  await toSongs(page);
  await songRows(page).getByRole('link', { name: 'northbound' }).click();

  const file = await download(page, SAVE_FILE);
  const kept = (await keptRecordings(page)).reduce((sum, { bytes }) => sum + bytes, 0);
  expect(file.bytes.length).toBeLessThan(kept + 100_000);
  await page.goto('/?engine=ok');
  // Only the file is left to open it from.
  await withSong(page, 'northbound', 'Delete');
  await page.getByRole('button', { name: 'Delete song' }).click();
  // The list has a button of the same name, which goes away with the last song.
  await page.getByRole('heading', { name: 'Shall we practise?' }).waitFor();
  await page
    .getByLabel(/^Open saved( music)?$/)
    .setInputFiles({ name: file.name, mimeType: 'application/octet-stream', buffer: file.bytes });
  await toPractice(page);
  expectSame(await tracks(page));
  await shrunk(page, browserName);
  await openSetting(page, 'Sound');
  await page.getByRole('radio', { name: 'Original mix' }).check({ force: true });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('playback-time')).not.toHaveText(/^0:00/);
});

const BEEP_AT = 3 * 44_100;
/** A file that isn't compressed yet: ten seconds of WAV, quiet except for a beep after three seconds. */
function wavFile() {
  const seconds = 10;
  const wav = Buffer.alloc(44 + seconds * 44_100 * 4);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(44_100, 24);
  wav.writeUInt32LE(44_100 * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  for (let i = BEEP_AT; i < BEEP_AT + 8820; i++) {
    const value = Math.round(12_000 * Math.sin((2 * Math.PI * 880 * i) / 44_100));
    wav.writeInt16LE(value, 44 + i * 4);
    // Quieter on the right, as a real recording differs between its sides.
    wav.writeInt16LE(Math.round(value / 2), 46 + i * 4);
  }
  const details = {
    version: 5,
    title: 'Beep',
    fileName: 'beep.mp3',
    duration: seconds,
    melody: Array.from({ length: 18 }, (_, i) => ({ start: i / 2, end: i / 2 + 0.45, midi: 69 })),
    grid: { beats: Array.from({ length: 20 }, (_, i) => i / 2), beatsPerBar: 4, bpm: 120 },
    settings: { difficulty: 'Beginner', accompaniment: 'backing', position: 0 },
  };
  const files = { 'project.json': strToU8(JSON.stringify(details)), 'original.wav': wav, 'backing.wav': wav };
  return Buffer.from(zipSync(files, { level: 1 }));
}

test('makes a song in WAV smaller when it is opened, with the sound at the same time', async ({
  page,
  browserName,
}) => {
  await openApp(page);
  // Without an encoder, the song is kept as WAV.
  await page.evaluate(() => Reflect.deleteProperty(window, 'AudioEncoder'));
  await page
    .getByLabel('Open saved music')
    .setInputFiles({ name: 'beep.fortissimo', mimeType: 'application/octet-stream', buffer: wavFile() });
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Beep' })).toBeVisible();
  await saved(page);
  const before = await keptRecordings(page);
  expect(before.map((r) => r.format)).toEqual(['wav', 'wav']);

  await page.reload();
  await shrunk(page, browserName);
  // Each one compressed is much smaller. Safari may keep one as it is.
  for (const [i, { bytes, format }] of (await keptRecordings(page)).entries())
    if (format === 'opus') expect(bytes).toBeLessThan(before[i].bytes / 5);
  await page.reload();
  await toPractice(page);
  const { bytes } = await exported(page, 'Backing WAV');
  let first = 44;
  while (Math.abs(bytes.readInt16LE(first)) < 3000) first += 4;
  // Within a thousandth of a second.
  expect(Math.abs((first - 44) / 4 - BEEP_AT)).toBeLessThan(44);
});

test('renames a song, also in the name of the file', async ({ page }) => {
  await reachPractice(page);
  await saved(page);
  await toSongs(page);
  await withSong(page, 'northbound', 'Edit details');
  await page.getByLabel('Song name').fill('Slow version');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await songRows(page).getByRole('link', { name: 'Slow version' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Slow version' })).toBeVisible();
  expect((await download(page, SAVE_FILE)).name).toBe('slow-version.fortissimo');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Slow version' })).toBeVisible();
});

const LONG_NAME = 'Twenty-Four Progressive Lessons for the Violin, Opus 35, from the first to the last';

/** Gives the northbound song a name too long for one line in the list. */
const nameLong = async (page: Page) => {
  await reachPractice(page);
  await saved(page);
  await toSongs(page);
  await withSong(page, 'northbound', 'Edit details');
  await page.getByLabel('Song name').fill(LONG_NAME);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  // In the list, not on the sheets of recent songs above it.
  const link = page.getByRole('rowheader', { name: LONG_NAME }).getByRole('link');
  await expect(link).toBeVisible();
  return link;
};

test('keeps a long song name on one line, cut short, with all of it for screen readers', async ({ page }) => {
  const link = await nameLong(page);
  const words = await link.getByText(LONG_NAME, { exact: true }).evaluate((text) => ({
    lines: text.getBoundingClientRect().height,
    cut: text.scrollWidth > text.clientWidth,
  }));
  expect(words.lines).toBeLessThan(30);
  expect(words.cut).toBe(true);
});

test('shows all of a long song name on hover and on keyboard focus', async ({ page, isMobile, browserName }) => {
  test.skip(isMobile, 'Phones have no pointer to hover with');
  const link = await nameLong(page);
  const whole = page.getByTestId('whole-title');
  await link.hover();
  await expect(whole).toHaveText(LONG_NAME);
  await expect(whole).toBeInViewport();
  await page.mouse.move(0, 0);
  await expect(whole).toBeHidden();
  // Back from the menu of the song. Safari skips links unless Option is held.
  await page.getByRole('button', { name: `More for ${LONG_NAME}` }).focus();
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab');
  await expect(link).toBeFocused();
  await expect(whole).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(whole).toBeHidden();
  // And all of it in the song page, on hover.
  await link.click();
  const heading = page.getByRole('heading', { level: 1, name: `Practice ${LONG_NAME}` });
  await heading.getByText(LONG_NAME).first().hover();
  await expect(page.getByTestId('whole-text')).toHaveText(LONG_NAME);
});

test('shows all of a long song name on a tap, and opens the song on the next', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Only touch screens tap');
  const link = await nameLong(page);
  const name = link.getByText(LONG_NAME, { exact: true }).first();
  await name.tap();
  await expect(page.getByTestId('whole-title')).toHaveText(LONG_NAME);
  await page.locator('body').tap({ position: { x: 5, y: 5 } });
  await expect(page.getByTestId('whole-title')).toBeHidden();
  await name.tap();
  await name.tap();
  const heading = page.getByRole('heading', { level: 1, name: `Practice ${LONG_NAME}` });
  await expect(heading).toBeVisible();
  // The song page cuts it short too, and shows all of it on a tap.
  await heading.getByText(LONG_NAME).first().tap();
  await expect(page.getByTestId('whole-text')).toHaveText(LONG_NAME);
  await expect(page.getByTestId('whole-text')).toBeInViewport();
});

test('keeps a long song name on one line in every mode, with all of it a press away', async ({ page, isMobile }) => {
  const link = await nameLong(page);
  await link.press('Enter');
  // The heading of the sheet too, where there is room for it.
  const isOneLine = async () => {
    for (const heading of await page.getByRole('heading', { name: LONG_NAME }).all()) {
      const words = heading.getByText(LONG_NAME, { exact: true });
      expect((await words.boundingBox())!.height).toBeLessThan(45);
      await expect(heading.getByRole('button', { name: LONG_NAME })).toBeVisible();
    }
  };
  const whole = page.getByTestId('whole-text');
  for (const mode of isMobile ? ['Practice'] : ['Practice', 'Arrange', 'Compose']) {
    if (mode !== 'Practice') await page.getByRole('link', { name: mode, exact: true }).click();
    const heading = page.getByRole('heading', { level: 1, name: `${mode} ${LONG_NAME}` });
    await expect(heading).toBeVisible();
    await isOneLine();
    await heading.getByRole('button').press('Enter');
    await expect(whole).toHaveText(LONG_NAME);
    await expect(whole).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(whole).toBeHidden();
  }
});

test('shows all of a short song name on a narrow phone, with no button', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/#/songs/piece-ode-to-joy/practice');
  const heading = page.getByRole('heading', { level: 1, name: 'Practice Ode to Joy' });
  await expect(heading).toBeVisible();
  await expect(heading.getByRole('button')).toHaveCount(0);
});

test('remembers the place in a practice', async ({ page }) => {
  await reachPractice(page);
  await page.getByRole('slider', { name: 'Position' }).fill('6');
  await saved(page);
  await page.reload();
  await expect(page.getByTestId('playback-time')).toHaveText(/^0:06/);
});

test('opens, renames and deletes earlier songs', async ({ page }) => {
  await reachPractice(page);
  await addAnother(page);
  await chooseFile(page, 'tone.wav');
  await expect(page.getByRole('heading', { level: 1, name: /^Practice / })).toBeVisible();
  await toSongs(page);
  const songs = songRows(page);
  await expect(songs).toHaveCount(2);
  await expect(songs.first()).toContainText('tone');

  await withSong(page, 'northbound', 'Edit details');
  await page.getByLabel('Song name').fill('Slow version');
  await page.keyboard.press('Enter');
  await songs.getByRole('link', { name: 'Slow version' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Slow version' })).toBeVisible();

  // The one that was open last comes first.
  await toSongs(page);
  await expect(songs.first()).toContainText('Slow version');
  await withSong(page, 'Slow version', 'Delete');
  await page.getByRole('button', { name: 'Keep song' }).click();
  await expect(songs).toHaveCount(2);
  await withSong(page, 'Slow version', 'Delete');
  await page.getByRole('button', { name: 'Delete song' }).click();
  await expect(songs).toHaveCount(1);
  await expect(page.locator('#content')).toBeFocused();
  await page.reload();
  await expect(songs).toHaveCount(1);
  await withSong(page, 'tone', 'Delete');
  await page.getByRole('button', { name: 'Delete song' }).click();
  await expect(page.getByRole('heading', { level: 1, name: welcomeTitle })).toBeVisible();
});

test('continues a recent song from the first page', async ({ page }) => {
  await reachPractice(page);
  await saved(page);
  await page.goto('/?engine=ok');
  await page.getByRole('region', { name: 'Recent songs' }).getByRole('link', { name: 'northbound' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
});

test('swipes through the recent songs, or steps through them with the arrows', async ({ page }) => {
  await reachPractice(page);
  await addAnother(page);
  await chooseFile(page, 'tone.wav');
  await expect(page.getByRole('heading', { level: 1, name: 'Practice tone' })).toBeVisible();
  await toSongs(page);
  const recent = page.getByRole('region', { name: 'Recent songs' });
  const middle = recent.locator('a[aria-current] strong');
  const left = recent.getByRole('button', { name: 'Song to the left' });
  const right = recent.getByRole('button', { name: 'Song to the right' });
  // The latest is in the middle, and the one before it to the right.
  const latest = await middle.textContent();
  await expect(left).toBeDisabled();
  await right.click();
  await expect(middle).not.toHaveText(latest!);
  await expect(right).toBeDisabled();
  await left.focus();
  await page.keyboard.press('Enter');
  await expect(middle).toHaveText(latest!);

  // A swipe to the left brings in the sheet on the right, and opens nothing.
  const box = (await recent.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2 + 60, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 60, y, { steps: 5 });
  await page.mouse.up();
  await expect(middle).not.toHaveText(latest!);
  await expect(page.getByRole('searchbox', { name: 'Find a song' })).toBeVisible();
  // Pressing the sheet in the middle still opens it.
  const title = await middle.textContent();
  await middle.click();
  await expect(page.getByRole('heading', { level: 1, name: `Practice ${title}` })).toBeVisible();
});

test('finds, filters and sorts songs, and says where practice stopped', async ({ page, isMobile }) => {
  await reachPractice(page);
  await page.getByRole('slider', { name: 'Position' }).fill('6');
  await saved(page);
  await openApp(page);
  await chooseFile(page, 'ode-to-joy.musicxml');
  await expect(page.getByRole('heading', { level: 1, name: /^Practice / })).toBeVisible();
  await saved(page);
  await toSongs(page);
  const songs = songRows(page);
  await expect(songs).toContainText([/Ode to Joy/, /northbound.*Today, bar 4/]);

  await page.getByRole('searchbox', { name: 'Find a song' }).fill('north');
  await expect(songs).toHaveCount(1);
  // Safari on a Mac also shows the suggestion to install, which is a status too.
  await expect(page.getByRole('status').filter({ hasText: / songs$/ })).toHaveText('1 of 2 songs');
  await page.getByRole('searchbox', { name: 'Find a song' }).fill('');
  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByRole('checkbox', { name: 'Sheet music' }).check();
  await expect(songs).toContainText([/Ode to Joy/]);
  await page.getByRole('button', { name: 'Clear' }).click();
  // Phones have no headings to press.
  if (isMobile) await page.getByRole('radio', { name: 'Song' }).check({ force: true });
  else {
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Song', exact: true }).click();
  }
  await expect(songs).toContainText([/northbound/, /Ode to Joy/]);
});

test('saves a copy from the list, and adds music from the keyboard', async ({ page, isMobile }) => {
  await reachPractice(page);
  await saved(page);
  await toSongs(page);
  const started = page.waitForEvent('download');
  await withSong(page, 'northbound', 'Save a copy');
  expect((await started).suggestedFilename()).toBe('northbound.fortissimo');
  if (isMobile) return;
  await page.keyboard.press('/');
  await expect(page.getByRole('searchbox', { name: 'Find a song' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('a');
  await expect(page.getByRole('heading', { level: 1, name: importTitle })).toBeVisible();
});

test('explains when a linked song is not in this browser', async ({ page }) => {
  await page.goto('/?engine=ok#/songs/missing/practice');
  await expect(page.getByRole('alert')).toContainText('That song isn’t in this app');
  await expect(page).toHaveURL(/#\/$/);
});

test.describe('with a full disk', { tag: '@chrome' }, () => {
  test.use({ expectedErrors: /^QuotaExceededError: Full/ });

  test('says when there is no room, and saves once there is', async ({ page }) => {
    await reachPractice(page);
    await saved(page);
    await addAnother(page);
    await page.evaluate(() => {
      const { put } = IDBObjectStore.prototype;
      Object.assign(window, { makeRoom: () => Object.assign(IDBObjectStore.prototype, { put }) });
      IDBObjectStore.prototype.put = () => {
        throw new DOMException('Full', 'QuotaExceededError');
      };
    });
    await chooseFile(page, 'tone.wav');
    await expect(page.getByRole('alert')).toContainText('no space left');
    await expect(page.getByTestId('save-status')).toContainText('Not saved');
    await page.getByRole('link', { name: 'Choose songs to delete' }).click();
    await page.evaluate(() => (window as unknown as { makeRoom: () => void }).makeRoom());
    await withSong(page, 'northbound', 'Delete');
    await page.getByRole('button', { name: 'Delete song' }).click();
    await expect(songRows(page)).toContainText(['tone']);
  });
});

test.describe('with storage turned off', { tag: '@chrome' }, () => {
  test.use({ expectedErrors: /^SecurityError: Blocked/ });

  test('still works when the browser keeps nothing', async ({ page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException('Blocked', 'SecurityError');
      };
    });
    await openApp(page);
    await expect(page.getByRole('heading', { level: 1, name: importTitle })).toBeVisible();
    await chooseFile(page);
    await expect(page.getByRole('heading', { level: 1, name: /^Practice / })).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('Songs can’t be kept in this app');
  });
});

test('keeps the name when renaming is cancelled or left empty', async ({ page }) => {
  await reachPractice(page);
  await saved(page);
  await toSongs(page);
  const name = page.getByLabel('Song name');
  const menu = page.getByRole('button', { name: 'More for northbound' });
  for (const cancel of [
    () => page.keyboard.press('Escape'),
    () => page.getByRole('button', { name: 'Cancel' }).click(),
  ]) {
    await withSong(page, 'northbound', 'Edit details');
    await expect(name).toBeFocused();
    await name.fill('Another');
    await cancel();
    await expect(menu).toBeFocused();
  }
  await withSong(page, 'northbound', 'Edit details');
  await name.fill('   ');
  await page.keyboard.press('Enter');
  await expect(songRows(page).getByRole('link', { name: 'northbound' })).toBeVisible();
});

test('says when each song was open last', async ({ page }) => {
  await reachPractice(page);
  await saved(page);
  const DAY = 86_400_000;
  for (const [days, words] of [
    [0, /Today/],
    [1, /Yesterday/],
    [40, /[A-Z][a-z]+ \d+/],
  ] as const) {
    await page.clock.setFixedTime(Date.now() + days * DAY);
    await page.goto('/?engine=ok#/');
    await page.reload();
    await expect(songRows(page).last()).toContainText(words);
  }
});

test('removes the downloaded audio tools', async ({ page }) => {
  await openApp(page);
  await page.evaluate(async (url) => {
    const cache = await caches.open('counterpart-models-v1');
    await cache.put(url, new Response('model'));
  }, MODELS.beats.url);
  await page.goto('/?engine=ok#/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByText('Music tools use 83 MB')).toBeVisible();
  await page.getByRole('button', { name: 'Remove music tools' }).click();
  await expect(page.getByText(/Music tools use/)).toBeHidden();
  expect(await page.evaluate(() => caches.has('counterpart-models-v1'))).toBe(false);
});

test('shows two songs without mixing them up', async ({ page }) => {
  await reachPractice(page);
  await chooseLevel(page, 'Expert');
  await saved(page);
  const first = page.url();
  await addAnother(page);
  await chooseFile(page, 'tone.wav');
  await expect(page.getByRole('heading', { level: 1, name: 'tone' })).toBeVisible();
  await showsLevel(page, 'Beginner');
  await saved(page);
  await page.goto(first);
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
  await showsLevel(page, 'Expert');
});

test.describe('with a song that could not be saved', { tag: '@chrome' }, () => {
  test.use({ expectedErrors: /^SecurityError: Blocked/ });

  test('asks before replacing it, and can save it to the computer', async ({ page }) => {
    await page.addInitScript(() => {
      IDBFactory.prototype.open = () => {
        throw new DOMException('Blocked', 'SecurityError');
      };
    });
    await openApp(page);
    await chooseFile(page);
    const alert = page.getByRole('alert');
    await expect(alert).toContainText('Songs can’t be kept in this app');

    // Another song would take the place of this one.
    await addAnother(page);
    const question = page.getByRole('dialog', { name: 'Leave this song?' });
    await chooseFile(page, 'tone.wav');
    await question.getByRole('button', { name: 'Stay' }).click();
    await expect(page.getByRole('heading', { level: 1, name: importTitle })).toBeVisible();
    await chooseFile(page, 'tone.wav');
    const started = page.waitForEvent('download');
    await question.getByRole('button', { name: 'Save file' }).click();
    expect((await started).suggestedFilename()).toBe('northbound.fortissimo');
    await expect(page.getByRole('heading', { level: 1, name: 'tone' })).toBeVisible();
  });
});

test('goes straight to a mode from the menu for a song', async ({ page }) => {
  await reachPractice(page);
  await toSongs(page);
  await withSong(page, 'northbound', 'Arrange');
  await expect(page.getByRole('heading', { level: 1, name: 'Arrange northbound' })).toBeVisible();
  await toSongs(page);
  await withSong(page, 'northbound', 'Practice');
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
});

test('changes who a song is by, and finds it by that', async ({ page, isMobile }) => {
  await reachPractice(page);
  await saved(page);
  await toSongs(page);
  await withSong(page, 'northbound', 'Edit details');
  await page.getByLabel('By', { exact: true }).fill('Noor Haddad');
  await page.keyboard.press('Enter');
  const find = () => page.getByRole('searchbox', { name: 'Find a song' }).fill('haddad');
  await find();
  await expect(songRows(page)).toHaveCount(1);
  await page.reload();
  // Phones have no room for it in the list.
  if (!isMobile) await expect(songRows(page)).toContainText('Noor Haddad');
  await find();
  await expect(songRows(page)).toHaveCount(1);
  await withSong(page, 'northbound', 'Edit details');
  await expect(page.getByLabel('By', { exact: true })).toHaveValue('Noor Haddad');
});

test('edits a song in its row, with nothing else moving', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The composer is only shown on phones while it is edited');
  await reachPractice(page);
  await saved(page);
  await toSongs(page);
  const row = songRows(page);
  const placeOf = async (text: string) => (await row.getByText(text).boundingBox())!;
  const before = { height: (await row.boundingBox())!.height, speed: await placeOf('Allegro, 120') };
  await withSong(page, 'northbound', 'Edit details');
  await expect(page.getByLabel('Song name')).toBeFocused();
  expect(Math.abs((await row.boundingBox())!.height - before.height)).toBeLessThanOrEqual(1);
  expect(await placeOf('Allegro, 120')).toEqual(before.speed);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByLabel('Song name')).toHaveCount(0);
});

test('follows the device for colours, until someone chooses, and keeps the choice', async ({ page }) => {
  // The colour around the music: the bars at the top and bottom are the same in Light and Dark.
  const background = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--background-app'));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await page.getByRole('heading', { level: 1 }).waitFor();
  const dark = await background();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(background).not.toBe(dark);
  const light = await background();
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByRole('radio', { name: 'Dark' }).check({ force: true });
  await expect.poll(background).toBe(dark);
  await page.reload();
  await page.getByRole('heading', { level: 1 }).waitFor();
  expect(await background()).toBe(dark);
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByRole('radio', { name: 'Default' }).check({ force: true });
  await expect.poll(background).toBe(light);
});
