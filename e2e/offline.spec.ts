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

async function checkForUpdates(page: Page) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Check for updates' }).click();
}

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

test('says this is the latest version, and when there is no connection to check with', async ({ page, context }) => {
  await openOnce(page);
  await checkForUpdates(page);
  await expect(page.getByRole('status').filter({ hasText: 'This is the latest version.' })).toBeVisible();
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Check for updates' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'I can check once you’re online.' })).toBeVisible();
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
