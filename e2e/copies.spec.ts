import {
  chooseMusicToSave,
  close,
  download,
  openMusic,
  openSetting,
  reachEditor,
  reachPractice,
  reachTwoSongs,
  SAVE_FILE,
  saveAllMusic,
  saved,
  songRows,
  toPractice,
  toSongs,
  withoutInstallSuggestion,
  withSong,
} from './helpers';
import { expect, type Page, test } from './test';

const status = (page: Page) => page.getByTestId('file-status');
const reminder = (page: Page) => page.getByRole('status').filter({ hasText: 'only in this app' });
const DAY = 86_400_000;

test('reminds to save a copy after a change, and says when it is out of date', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones cannot change notes');
  await reachEditor(page);
  await expect(status(page)).toHaveText('No file yet');
  await page.getByRole('application').press('ArrowRight');
  await page.getByRole('application').press('ArrowUp');
  await toPractice(page);
  await expect(reminder(page)).toBeVisible();
  const started = page.waitForEvent('download');
  await reminder(page).getByRole('button', { name: 'Save file' }).click();
  expect((await started).suggestedFilename()).toBe('northbound.fortissimo');
  await expect(reminder(page)).toHaveCount(0);
  await expect(status(page)).toHaveText('File saved today');

  // Practice settings don't count as changes.
  await openSetting(page, 'Speed');
  await page.getByRole('button', { name: 'Slower' }).click();
  await close(page);
  await expect(status(page)).toHaveText('File saved today');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(status(page)).toHaveText('Not in the file yet');
  await saved(page);
  await page.reload();
  await expect(status(page)).toHaveText('Not in the file yet');
  await expect(reminder(page)).toHaveCount(0);
});

test('asks once for each song', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones cannot change notes');
  await reachEditor(page);
  await page.getByRole('application').press('ArrowRight');
  await page.getByRole('application').press('ArrowUp');
  await toPractice(page);
  await reminder(page).getByRole('button', { name: 'Not now' }).click();
  await expect(reminder(page)).toHaveCount(0);
  await saved(page);
  await page.reload();
  await expect(status(page)).toHaveText('No file yet');
  await expect(reminder(page)).toHaveCount(0);
});

test('reminds on Your music after a week, and saves the music that is ticked', async ({ page }) => {
  await reachPractice(page);
  await saved(page);
  await toSongs(page);
  await songRows(page).first().waitFor();
  await expect(reminder(page)).toHaveCount(0);

  await page.clock.setSystemTime(Date.now() + 8 * DAY);
  await page.reload();
  await expect(reminder(page)).toContainText('1 song is only in this app');
  await reminder(page).getByRole('button', { name: 'Save music' }).click();
  const dialog = page.getByRole('dialog', { name: 'Save music to your computer' });
  await expect(dialog.getByRole('checkbox', { name: /northbound/ })).toBeChecked();
  expect((await download(page, 'Save 1 piece')).name).toBe('northbound.fortissimo');
  await expect(dialog).toHaveCount(0);
  await expect(reminder(page)).toHaveCount(0);

  // A new name isn't in the file.
  await withSong(page, 'northbound', 'Edit details');
  await page.getByLabel('Song name').fill('Southbound');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'More for Southbound' }).click();
  await expect(page.getByText('Changed since the file was saved')).toBeVisible();
});

test('leaves the reminder for a month after "Not now"', async ({ page }) => {
  await reachPractice(page);
  await saved(page);
  await toSongs(page);
  const start = Date.now();
  await page.clock.setSystemTime(start + 8 * DAY);
  await page.reload();
  await reminder(page).getByRole('button', { name: 'Not now' }).click();
  await expect(reminder(page)).toHaveCount(0);
  await page.clock.setSystemTime(start + 30 * DAY);
  await page.reload();
  await songRows(page).first().waitFor();
  await expect(reminder(page)).toHaveCount(0);
  await page.clock.setSystemTime(start + 40 * DAY);
  await page.reload();
  await expect(reminder(page)).toBeVisible();
});

test('counts a song opened from a file as saved', async ({ page }) => {
  await reachPractice(page);
  const file = await download(page, SAVE_FILE);
  await page.goto('/?engine=ok#/add');
  await page
    .getByLabel('Open saved music')
    .setInputFiles({ name: file.name, mimeType: 'application/octet-stream', buffer: file.bytes });
  await expect(status(page)).toHaveText('File saved today');
});

test('opens a song with its play button', async ({ page }) => {
  // The mouse clicks where the button is, whatever is over it.
  await withoutInstallSuggestion(page);
  await reachPractice(page);
  await saved(page);
  await toSongs(page);
  const row = songRows(page).first();
  const play = (await row.locator('svg').first().boundingBox())!;
  await page.mouse.click(play.x + play.width / 2, play.y + play.height / 2);
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
});

test('saves all the music as one file, and finds it already here when that file is opened', async ({ page }) => {
  await reachTwoSongs(page);
  const file = await saveAllMusic(page);
  expect(file.name).toMatch(/^fortissimo-music-\d{4}-\d\d-\d\d\.fortissimo$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'More for northbound' }).click();
  await expect(page.getByText('File saved today')).toBeVisible();
  await close(page);

  const adding = await openMusic(page, file);
  await expect(adding).toContainText('holds 2 pieces');
  await expect(adding.getByRole('checkbox', { name: 'northbound Already here, and the same' })).toBeDisabled();
  await expect(adding.getByRole('checkbox', { name: 'Ode to Joy Already here, and the same' })).toBeDisabled();
  await expect(adding.getByRole('button', { name: 'Add music' })).toBeDisabled();
  await adding.getByRole('button', { name: 'Cancel' }).click();
  await expect(songRows(page)).toHaveCount(2);
});

test('ticks the music without a copy, saves one piece as its own file, and stops when asked', async ({ page }) => {
  await reachTwoSongs(page);
  const saving = await chooseMusicToSave(page);
  await expect(saving.getByRole('checkbox', { name: 'All 2 pieces' })).toBeChecked();
  await saving.getByRole('checkbox', { name: /northbound/ }).uncheck();
  expect((await download(page, 'Save 1 piece')).name).toBe('ode-to-joy.fortissimo');
  // What has a copy is no longer ticked.
  const again = await chooseMusicToSave(page);
  await expect(again.getByRole('checkbox', { name: /Ode to Joy File saved today/ })).not.toBeChecked();
  await expect(again.getByRole('checkbox', { name: /northbound .*No copy yet/ })).toBeChecked();
  await again.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('adds a piece that isn’t here, and keeps both of one that differs or puts it in the place of mine', async ({
  page,
}) => {
  await reachTwoSongs(page);
  const file = await saveAllMusic(page);
  await withSong(page, 'Ode to Joy', 'Delete');
  await page.getByRole('button', { name: 'Delete song' }).click();
  await expect(songRows(page)).toHaveCount(1);
  await withSong(page, 'northbound', 'Edit details');
  await page.getByLabel('Song name').fill('Southbound');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(songRows(page).first()).toContainText('Southbound');

  const adding = await openMusic(page, file);
  await expect(adding.getByRole('checkbox', { name: 'All 2 pieces to add' })).toBeChecked();
  await expect(adding.getByRole('checkbox', { name: 'Ode to Joy New' })).toBeChecked();
  await expect(adding.getByRole('checkbox', { name: 'northbound Differs from the one here' })).toBeChecked();
  await expect(adding.getByRole('group', { name: 'What to do with northbound' }).getByLabel('Keep both')).toBeChecked();
  await adding.getByRole('button', { name: 'Add 2 pieces' }).click();
  await expect(adding).toHaveCount(0);
  await expect(songRows(page)).toHaveCount(3);
  await expect(page.getByRole('main')).toContainText('northbound (2)');
  await expect(page.getByRole('main')).toContainText('Southbound');

  // The same file again: Ode to Joy is here now, and northbound still differs from Southbound.
  const again = await openMusic(page, file);
  await expect(again.getByRole('checkbox', { name: 'Ode to Joy Already here, and the same' })).toBeDisabled();
  await again.getByRole('group', { name: 'What to do with northbound' }).getByText('Replace mine').click();
  await again.getByRole('button', { name: 'Add 1 piece' }).click();
  await expect(again).toHaveCount(0);
  await expect(songRows(page)).toHaveCount(3);
  await expect(page.getByRole('main')).not.toContainText('Southbound');
});

test('leaves out a piece that is unticked', async ({ page }) => {
  await reachTwoSongs(page);
  const file = await saveAllMusic(page);
  for (const title of ['Ode to Joy', 'northbound']) {
    await withSong(page, title, 'Delete');
    await page.getByRole('button', { name: 'Delete song' }).click();
  }
  await page.getByRole('heading', { name: 'Shall we practise?' }).waitFor();
  await page
    .getByLabel(/^Open saved( music)?$/)
    .setInputFiles({ name: file.name, mimeType: 'application/octet-stream', buffer: file.bytes });
  const adding = page.getByRole('dialog', { name: 'Add music from this file' });
  await adding.getByRole('checkbox', { name: 'northbound New' }).uncheck();
  await adding.getByRole('button', { name: 'Add 1 piece' }).click();
  await expect(songRows(page)).toHaveCount(1);
  await expect(songRows(page).first()).toContainText('Ode to Joy');
});
