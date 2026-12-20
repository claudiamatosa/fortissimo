import { asInstalled, IPHONE, installSheets, offerInstall, reachPractice, toSongs } from './helpers';
import { expect, type Page, test } from './test';

const LATER = '“Save music” on the Your music page will save them as a file, which you can then open in the app.';

const suggestion = (page: Page) => page.getByText('fortissimo works as an app too');
const install = (page: Page) => page.getByRole('button', { name: 'Install fortissimo' });

/** A song is saved, and the list of songs is open. */
async function reachSongs(page: Page) {
  await reachPractice(page);
  await toSongs(page);
  await expect(page.locator('[data-song]')).toHaveCount(1);
}

/** The window of Settings, from the gear. */
async function openSettings(page: Page) {
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('group', { name: 'Settings' });
  await settings.waitFor();
  return settings;
}

test('nothing is offered where the browser has no way to install', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari on a Mac has steps for adding the app to the Dock');
  await reachSongs(page);
  await expect(suggestion(page)).toBeHidden();
  const settings = await openSettings(page);
  await expect(settings.getByRole('heading', { name: 'Install', exact: true })).toBeHidden();
});

test('the suggestion goes once installing is accepted', async ({ page }) => {
  await reachSongs(page);
  await offerInstall(page, 'accepted');
  await expect(suggestion(page)).toBeVisible();
  await install(page).click();
  await expect(suggestion(page)).toBeHidden();
  expect(await installSheets(page)).toBe(1);
});

test('"Not now" stops the suggestion for good, and Settings still offers installing', async ({ page }) => {
  await reachSongs(page);
  await offerInstall(page, 'accepted');
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(suggestion(page)).toBeHidden();

  await page.reload();
  await expect(page.locator('[data-song]')).toHaveCount(1);
  await offerInstall(page, 'accepted');
  const settings = await openSettings(page);
  await expect(settings.getByRole('heading', { name: 'Install', exact: true })).toBeVisible();
  await expect(suggestion(page)).toBeHidden();
  await expect(settings.getByRole('button', { name: 'Install fortissimo' })).toBeVisible();
});

test('a dismissed install sheet takes the button from Settings, with no error', async ({ page }) => {
  await reachSongs(page);
  await offerInstall(page, 'dismissed');
  const settings = await openSettings(page);
  const button = settings.getByRole('button', { name: 'Install fortissimo' });
  await button.click();
  await expect(button).toBeHidden();
  expect(await installSheets(page)).toBe(1);

  // A new offer brings it back.
  await offerInstall(page, 'dismissed');
  await expect(button).toBeVisible();
});

test.describe('on an iPhone', () => {
  test.use({ userAgent: IPHONE });

  test('the steps open in a dialog, which "Done" closes', async ({ page }) => {
    await reachSongs(page);
    await expect(suggestion(page)).toBeVisible();
    await install(page).click();

    const dialog = page.getByRole('dialog', { name: 'Adding fortissimo to your Home Screen' });
    await expect(dialog.getByRole('listitem')).toHaveCount(3);
    await expect(dialog.getByRole('listitem').first()).toHaveText('Tap Share (it might be under in this browser)');
    await expect(dialog.getByRole('img', { name: 'the menu' })).toBeVisible();
    await expect(dialog.getByText('Find and tap “Add to Home Screen” down the list')).toBeVisible();
    await expect(dialog.getByText('That’s it! fortissimo will be an app on your device.')).toBeVisible();
    await expect(dialog.getByText(`Songs you made in this browser won’t be in the app yet. ${LATER}`)).toBeVisible();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toBeHidden();
    await expect(suggestion(page)).toBeVisible();

    const settings = await openSettings(page);
    await expect(settings.getByRole('heading', { name: 'Install', exact: true })).toBeVisible();
    const section = settings
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Install', exact: true }) });
    await expect(section.getByRole('listitem')).toHaveCount(3);
    await expect(settings.getByText('Find and tap “Add to Home Screen” down the list')).toBeVisible();
    await expect(section.getByText(`Songs you made in this browser won’t be in the app yet. ${LATER}`)).toBeVisible();
    await expect(settings.getByRole('button', { name: 'Install fortissimo' })).toBeHidden();
  });
});

test.describe('in Safari on a Mac', () => {
  test('the steps for the Dock open in a dialog, which "Done" closes, and Settings shows them', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'webkit', 'Only Safari adds websites to the Dock');
    await reachSongs(page);
    await expect(suggestion(page)).toBeVisible();
    await install(page).click();

    const dialog = page.getByRole('dialog', { name: 'Adding fortissimo to your Dock' });
    await expect(dialog.getByRole('listitem')).toHaveCount(3);
    await expect(dialog.getByText('Click “Add to Dock”')).toBeVisible();
    await expect(dialog.getByText('That’s it! fortissimo will be an app on your Mac.')).toBeVisible();
    await expect(dialog.getByText(`Songs you made in Safari won’t be in the app yet. ${LATER}`)).toBeVisible();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toBeHidden();
    await expect(suggestion(page)).toBeVisible();

    const settings = await openSettings(page);
    const section = settings
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Install', exact: true }) });
    await expect(section.getByRole('listitem')).toHaveCount(3);
    await expect(section.getByText('Click “Add to Dock”')).toBeVisible();
    await expect(section.getByText(`Songs you made in Safari won’t be in the app yet. ${LATER}`)).toBeVisible();
    await expect(settings.getByRole('button', { name: 'Install fortissimo' })).toBeHidden();
  });
});

test.describe('as the installed app', () => {
  test('Settings shows that it is installed, and the songs page has no suggestion', async ({ page }) => {
    await asInstalled(page);
    await reachSongs(page);
    await offerInstall(page, 'accepted');
    await expect(suggestion(page)).toBeHidden();
    const settings = await openSettings(page);
    await expect(settings.getByText('fortissimo is installed on this device.')).toBeVisible();
    await expect(settings.getByRole('button', { name: 'Install fortissimo' })).toBeHidden();
  });
});
