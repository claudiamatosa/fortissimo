import { asInstalled, installSheets, offerInstall, reachPractice, toSongs } from './helpers';
import { expect, type Page, test } from './test';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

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

test('nothing is offered where the browser has no way to install', async ({ page }) => {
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
    await expect(dialog.getByText('Find and tap “Add to Home Screen” down the list')).toBeVisible();
    await expect(dialog.getByText('That’s it! fortissimo will be an app on your device.')).toBeVisible();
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
    await expect(settings.getByRole('button', { name: 'Install fortissimo' })).toBeHidden();
  });
});

test.describe('as the installed app', () => {
  test('Settings says so, and the songs page has no suggestion', async ({ page }) => {
    await asInstalled(page);
    await reachSongs(page);
    await offerInstall(page, 'accepted');
    await expect(suggestion(page)).toBeHidden();
    const settings = await openSettings(page);
    await expect(settings.getByText('fortissimo is installed on this device.')).toBeVisible();
    await expect(settings.getByRole('button', { name: 'Install fortissimo' })).toBeHidden();
  });
});
