import { reachEditor, reachPractice, saved, showMusicButtons, toArrange, toPractice, toSongs } from './helpers';
import { expect, type Page, test } from './test';

const inFile = (page: Page) => page.getByTestId('file-status');
/** The button with the words, on the bar at the bottom. */
const saveButton = (page: Page) =>
  page.getByRole('button', { name: 'Save file' }).filter({ hasText: 'Save file' }).first();
/** The one with only the icon, after redo. */
const saveIcon = (page: Page) => page.getByRole('button', { name: 'Save file' }).filter({ hasNotText: 'Save file' });
const added = (page: Page) => page.getByRole('status').filter({ hasText: 'Added to your music' });
/** How often the window that asks where to save has opened since the page loaded. */
const asked = (page: Page) => page.evaluate(() => (window as unknown as { chosen: string[] }).chosen);
const set = (page: Page, fileWindow: string) =>
  page.evaluate((value) => void Object.assign(window, { fileWindow: value }), fileWindow);
/** The size of a file that the page has written, and a number that changes when what is in it does. */
const written = (page: Page, name: string) =>
  page.evaluate(async (fileName) => {
    const folder = await navigator.storage.getDirectory();
    const file = await (await folder.getFileHandle(fileName)).getFile();
    const bytes = new Uint8Array(await file.arrayBuffer());
    return { size: file.size, sum: bytes.reduce((sum, byte, i) => (sum + byte * (i + 1)) % 1_000_000_007, 0) };
  }, name);
const change = async (page: Page) => {
  await page.getByRole('application').press('ArrowRight');
  await page.getByRole('application').press('ArrowUp');
};

test.describe('in a browser that writes to files', () => {
  test.use({ fileAccess: 'files' });

  test('asks where to save once, then writes to that file with Ctrl S', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Phones cannot change notes');
    await reachEditor(page);
    await expect(inFile(page)).toHaveText('No file yet');
    await page.keyboard.press('ControlOrMeta+s');
    await expect(inFile(page)).toHaveText('File saved today');
    expect(await asked(page)).toEqual(['northbound.fortissimo']);
    const first = await written(page, 'northbound.fortissimo');
    expect(first.size).toBeGreaterThan(1000);

    await change(page);
    await expect(inFile(page)).toHaveText('Not in the file yet');
    await saved(page);
    await page.keyboard.press('ControlOrMeta+s');
    await expect(inFile(page)).toHaveText('File saved today');
    expect(await asked(page)).toHaveLength(1);
    expect((await written(page, 'northbound.fortissimo')).sum).not.toBe(first.sum);

    // The link to the file is kept with the song.
    await page.reload();
    await expect(inFile(page)).toHaveText('File saved today');
    await change(page);
    await expect(inFile(page)).toHaveText('Not in the file yet');
    await saveButton(page).click();
    await expect(inFile(page)).toHaveText('File saved today');
    expect(await asked(page)).toEqual([]);
  });

  test('saves from the icon after redo, which is greyed out while the file has every change', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Phones cannot change notes, and narrow pages leave the icon out');
    await reachEditor(page);
    await expect(saveIcon(page)).toBeEnabled();
    await saveIcon(page).click();
    await expect(inFile(page)).toHaveText('File saved today');
    await expect(saveIcon(page)).toBeDisabled();
    await change(page);
    await expect(saveIcon(page)).toBeEnabled();
    await saveIcon(page).click();
    await expect(saveIcon(page)).toBeDisabled();
    expect(await asked(page)).toHaveLength(1);
  });

  test('says that a song opened from a file is now in the browser, and writes over that file', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Phones cannot change notes');
    await reachPractice(page);
    await saveButton(page).click();
    await expect(inFile(page)).toHaveText('File saved today');
    await toSongs(page);
    await page.evaluate(() => void Object.assign(window, { toOpen: 'northbound.fortissimo' }));
    await showMusicButtons(page);
    await page.getByText('Open saved music', { exact: true }).first().click();

    await expect(added(page)).toContainText('“Save file” puts them in the file too.');
    await expect(inFile(page)).toHaveText('File saved today');
    await added(page).getByRole('button', { name: 'Got it' }).click();
    await expect(added(page)).toHaveCount(0);

    await toArrange(page);
    await change(page);
    await expect(inFile(page)).toHaveText('Not in the file yet');
    const before = await written(page, 'northbound.fortissimo');
    await saveButton(page).click();
    await expect(inFile(page)).toHaveText('File saved today');
    expect(await asked(page)).toEqual(['northbound.fortissimo']);
    expect((await written(page, 'northbound.fortissimo')).sum).not.toBe(before.sum);
    await toPractice(page);
    await expect(added(page)).toHaveCount(0);
  });

  test('changes nothing when the window for saving is closed', async ({ page }) => {
    await reachPractice(page);
    await set(page, 'closed');
    await saveButton(page).click();
    await expect(inFile(page)).toHaveText('No file yet');
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('leaves the file behind, without a word, when permission to write to it is refused', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'Phones cannot change notes');
    await reachEditor(page);
    await saveButton(page).click();
    await expect(inFile(page)).toHaveText('File saved today');
    const before = await written(page, 'northbound.fortissimo');
    await change(page);
    await set(page, 'refused');
    await saveButton(page).click();
    await saved(page);
    await expect(inFile(page)).toHaveText('Not in the file yet');
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(await written(page, 'northbound.fortissimo')).toEqual(before);
  });

  test('asks where to save again when the file has been moved or deleted', async ({ page }) => {
    await reachPractice(page);
    await saveButton(page).click();
    await expect(inFile(page)).toHaveText('File saved today');
    await page.evaluate(async () => (await navigator.storage.getDirectory()).removeEntry('northbound.fortissimo'));
    await saveButton(page).click();
    await expect.poll(() => asked(page)).toHaveLength(2);
    await expect(inFile(page)).toHaveText('File saved today');
    expect((await written(page, 'northbound.fortissimo')).size).toBeGreaterThan(1000);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('says when the file couldn’t be written, and asks where to save the next time', async ({ page }) => {
    await reachPractice(page);
    await saveButton(page).click();
    await expect(inFile(page)).toHaveText('File saved today');
    await set(page, 'broken');
    await saveButton(page).click();
    const problem = page.getByRole('alert').filter({ hasText: 'I couldn’t save the file' });
    await expect(problem).toContainText('Your changes are still safe in this browser.');
    await set(page, 'open');
    await problem.getByRole('button', { name: 'Save file' }).click();
    await expect(problem).toHaveCount(0);
    await expect(inFile(page)).toHaveText('File saved today');
    expect(await asked(page)).toHaveLength(2);
  });
});

test.describe('on a phone or tablet with a share sheet', () => {
  test.use({ fileAccess: 'share' });

  test('opens the share sheet with the song as one file', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'A mouse gets a download');
    await reachPractice(page);
    await saveButton(page).click();
    await expect(inFile(page)).toHaveText('File saved today');
    expect(await page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual([
      'northbound.fortissimo',
    ]);
  });

  test('downloads with a mouse, which has nowhere to save in a share sheet', async ({ page, isMobile }) => {
    test.skip(isMobile, 'A phone shares');
    await reachPractice(page);
    const started = page.waitForEvent('download');
    await saveButton(page).click();
    expect((await started).suggestedFilename()).toBe('northbound.fortissimo');
    await expect(inFile(page)).toHaveText('File saved today');
  });
});

test('says on a phone that a song opened from a file stays in the browser, where files can’t be written', async ({
  page,
}) => {
  await reachPractice(page);
  const started = page.waitForEvent('download');
  await saveButton(page).click();
  const file = await started;
  await page.goto('/?engine=ok#/add');
  await page.getByLabel('Open saved music').setInputFiles(await file.path());
  await expect(added(page)).toContainText('The file stays as it was until you save a new one.');
  await expect(inFile(page)).toHaveText('File saved today');
});

test('downloads the file once while the keys for saving are held down', async ({ page }) => {
  await reachPractice(page);
  const downloads: string[] = [];
  page.on('download', (file) => downloads.push(file.suggestedFilename()));
  await page.keyboard.down('ControlOrMeta');
  // A key that is already down comes again as a repeat, as it does while it is held.
  for (let times = 0; times < 4; times++) await page.keyboard.down('s');
  await page.keyboard.up('s');
  await page.keyboard.up('ControlOrMeta');
  await expect(inFile(page)).toHaveText('File saved today');
  await expect.poll(() => downloads).toEqual(['northbound.fortissimo']);
  await page.waitForTimeout(500);
  expect(downloads).toHaveLength(1);
});

test('leaves the icon for saving out of the bar at the top on a narrow page, where the bar at the bottom has the button', async ({
  page,
}) => {
  test.skip((page.viewportSize()?.width ?? 0) > 833, 'A wide page shows the icon');
  await reachPractice(page);
  await expect(saveButton(page)).toBeVisible();
  await expect(saveIcon(page)).toBeHidden();
});
