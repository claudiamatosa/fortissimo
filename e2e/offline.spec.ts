import { chooseFile, openApp, openForSheet, practise } from './helpers';
import { expect, type Page, test } from './test';

// The other tests keep the service worker out of the way, so that what they fake reaches the page.
test.use({ serviceWorkers: 'allow' });

/** Opens the app and waits until its files are kept. */
async function openOnce(page: Page) {
  await page.goto('/?engine=ok');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    // The page that registered the worker is in its care from now on.
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve));
  });
}

const openSettings = (page: Page) => page.getByRole('button', { name: 'Settings', exact: true }).click();
const update = (page: Page) => page.getByRole('button', { name: 'Update', exact: true });

test('opens without a connection once it has been opened, and makes a score', async ({ page, context }) => {
  await openOnce(page);
  await context.setOffline(true);
  await openApp(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Add a piece' })).toBeVisible();
  await chooseFile(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
  await expect(page.locator('.vf-note').first()).toBeVisible();
});

test('opens a piece that is ready to play without a connection', async ({ page, context }) => {
  await openOnce(page);
  await context.setOffline(true);
  await page.getByRole('button', { name: /Ode to Joy/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Ode to Joy' })).toBeVisible();
  await expect(page.locator('.vf-note').first()).toBeVisible();
});

test('Settings shows right away that this is the latest version', async ({ page }) => {
  await openOnce(page);
  await openSettings(page);
  await expect(page.getByRole('status').filter({ hasText: 'This is the latest version.' })).toBeVisible();
  await expect(update(page)).toHaveCount(0);
});

test('Settings looks for updates once there is a connection', async ({ page, context }) => {
  await openOnce(page);
  await context.setOffline(true);
  await openSettings(page);
  await expect(page.getByRole('status').filter({ hasText: 'I can check once you’re online.' })).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByRole('status').filter({ hasText: 'This is the latest version.' })).toBeVisible();
});

test('Settings has an Update button when a new version came while the app was open', async ({ page }) => {
  await openOnce(page);
  // Another address for the worker makes it a new one, as a new version of the app does.
  await page.evaluate(async () => {
    const changed = new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve));
    await navigator.serviceWorker.register('./sw.js?new');
    await changed;
    document.body.dataset.version = 'old';
  });
  await openSettings(page);
  await expect(page.getByRole('status').filter({ hasText: 'A new version is ready.' })).toBeVisible();
  await update(page).click();
  await expect(page.locator('body[data-version=old]')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test.describe('pictures', () => {
  test.use({ practisesWhenReady: false });

  test('reads their headings without a connection, with the text recognition kept from before', async ({
    page,
    context,
  }) => {
    await openOnce(page);
    const readPictures = async () => {
      await openForSheet(page, 'scanned-movements');
      await chooseFile(page, 'page-1.png');
      await expect(page.getByLabel('Song name')).toHaveValue('Sonatina', { timeout: 30_000 });
    };
    await readPictures();
    await context.setOffline(true);
    await readPictures();
    await practise(page);
    await expect(page.getByRole('heading', { level: 2, name: 'Andante', exact: true })).toBeVisible();
  });
});
