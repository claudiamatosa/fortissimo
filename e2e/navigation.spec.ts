import { chooseFile, openApp, reachPractice, songRows, toSongs } from './helpers';
import { expect, test } from './test';

const importTitle = 'Add a piece';

test('gives every page its own address', async ({ page }) => {
  await openApp(page);
  await chooseFile(page);
  await expect(page).toHaveURL(/#\/songs\/[\w-]+\/practice$/);
});

test('opens Settings from the gear at the bottom of every page', async ({ page }) => {
  const gear = page.getByRole('button', { name: 'Settings', exact: true });
  const sheet = page.getByRole('group', { name: 'Settings', exact: true });
  const opens = async () => {
    await gear.click();
    await expect(sheet.getByRole('heading', { name: 'Colours' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
  };
  await openApp(page);
  await expect(page.getByRole('heading', { level: 1, name: importTitle })).toBeVisible();
  await opens();
  await chooseFile(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
  await opens();
  await toSongs(page);
  await gear.click();
  await expect(sheet.getByRole('heading', { name: /^1 song uses/ })).toBeVisible();
});

test('links to the code on GitHub after the gear on every page, in a new tab', async ({ page }) => {
  const code = page.getByRole('link', { name: 'Code on GitHub (opens in a new tab)' });
  const checks = async () => {
    await expect(code).toBeVisible();
    await expect(code).toHaveAttribute('href', 'https://github.com/claudiamatosa/fortissimo');
    await expect(code).toHaveAttribute('target', '_blank');
    const gear = await page.getByRole('button', { name: 'Settings', exact: true }).boundingBox();
    const mark = await code.boundingBox();
    expect(mark?.x).toBeGreaterThan((gear?.x ?? 0) + (gear?.width ?? 0) - 1);
  };
  await openApp(page);
  await checks();
  await chooseFile(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
  await checks();
  await toSongs(page);
  await checks();
});

test('leaves the GitHub mark out on the narrowest phones, where the link is in Settings', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openApp(page);
  await expect(page.getByRole('link', { name: 'Code on GitHub (opens in a new tab)' })).toBeHidden();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('link', { name: /The code for fortissimo is on GitHub/ })).toBeVisible();
});

test('opens the menus at the bottom in the middle of the screen on phones, where they fit', async ({ page }) => {
  await openApp(page);
  const width = page.viewportSize()!.width;
  for (const name of ['Settings', 'Walkthrough']) {
    await page.getByRole('button', { name, exact: true }).click();
    const box = (await page.getByRole('group', { name, exact: true }).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    // In the middle, give or take the few pixels it moves to join the gear.
    if (width <= 700) expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThanOrEqual(8);
    await page.keyboard.press('Escape');
  }
});

test('moves between pages with the browser’s back and forward buttons', async ({ page }) => {
  await reachPractice(page);
  // Processing is finished, so Back skips it.
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: importTitle })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
});

test('opens practice from an address of before, where new songs were shown', async ({ page }) => {
  await reachPractice(page);
  await page.goto(page.url().replace(/practice$/, 'ready'));
  await expect(page).toHaveURL(/practice$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
});

test('stops processing when leaving with the back button', async ({ page }) => {
  await openApp(page, 'slow');
  await chooseFile(page);
  await expect(page).toHaveURL(/#\/processing$/);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: importTitle })).toBeVisible();
  await page.waitForTimeout(3500);
  await expect(page.getByRole('heading', { level: 1, name: importTitle })).toBeVisible();
  // There is nothing left to go forward to.
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1, name: importTitle })).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveCount(0);
});

test('opens a page that has something to show', async ({ page }) => {
  await page.goto('/?engine=ok#/processing');
  await expect(page.getByRole('heading', { level: 1, name: importTitle })).toBeVisible();
  await page.goto('/?engine=ok#/nowhere');
  await expect(page.getByRole('heading', { level: 1, name: 'Shall we practise?' })).toBeVisible();
  await expect(page).toHaveURL(/#\/$/);
});

test.describe('with a broken page', { tag: '@chrome' }, () => {
  test.use({ expectedErrors: /ResizeObserver is not defined/ });

  test('offers a way back if a page crashes', async ({ page }) => {
    // Breaks drawing the score, which needs the browser’s size observer.
    await reachPractice(page);
    await page.evaluate(() => Reflect.deleteProperty(window, 'ResizeObserver'));
    // Going to the songs and back draws it again, on phones too.
    await toSongs(page);
    await songRows(page).getByRole('link', { name: 'northbound' }).click();
    await expect(page.getByRole('alert')).toContainText('Something went wrong');
    await page.getByRole('link', { name: 'Start again' }).click();
    await expect(songRows(page)).toHaveCount(1);
  });
});

test('skips to the content from the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have no keyboard');
  await reachPractice(page);
  await page.locator('a[href="#content"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await expect(page).toHaveURL(/practice$/);
});

test('moves between the modes of a song', async ({ page, isMobile }) => {
  await reachPractice(page);
  // Phones have the other mode under More.
  if (isMobile) await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('link', { name: 'Arrange' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Arrange northbound' })).toBeVisible();
});

test('reaches the songs from every page', async ({ page }) => {
  const link = page.getByRole('banner').getByRole('link', { name: 'Your music' });
  await reachPractice(page);
  const practice = page.url();
  for (const address of [practice, practice.replace('practice', 'edit'), '/?engine=ok#/add']) {
    await page.goto(address);
    await expect(link).toBeInViewport();
    await link.click();
    await expect(songRows(page)).toHaveCount(1);
  }
  await songRows(page).getByRole('link', { name: 'northbound' }).click();
  await page.getByRole('banner').getByRole('link', { name: 'Your music' }).click();
  await expect(songRows(page)).toHaveCount(1);
});

test('shows notes filling in turn while a song opens, on the background of the app', async ({ page }) => {
  await reachPractice(page);
  await page.waitForTimeout(500);
  // The browser storage answers late, so the page stays on its way to the song for a while.
  await page.addInitScript(() => {
    const own = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'onsuccess')!;
    Object.defineProperty(IDBRequest.prototype, 'onsuccess', {
      get() {
        return own.get!.call(this);
      },
      set(done) {
        own.set!.call(this, done && ((event: Event) => setTimeout(() => done.call(this, event), 1500)));
      },
    });
  });
  await page.reload();
  const opening = page.getByRole('status').filter({ hasText: 'Opening your song…' });
  await expect(opening).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(5);
  const background = await page.locator('main').evaluate((main) => getComputedStyle(main).backgroundColor);
  expect(background).not.toBe('rgba(0, 0, 0, 0)');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible({ timeout: 20_000 });
});

test.describe('in Light', () => {
  test.use({ colorScheme: 'light' });

  test('keeps the top and bottom bars in the Dark colours, and a dialog opened from one in the colours of the page', async ({
    page,
  }) => {
    await openApp(page);
    const background = (name: 'banner' | 'contentinfo' | 'main' | 'dialog') =>
      page
        .getByRole(name)
        .first()
        .evaluate((element) => getComputedStyle(element).getPropertyValue('--surface-panel'));
    const dark = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--palette-velvet-700'),
    );
    const light = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--palette-paper'),
    );
    expect(await background('banner')).toBe(dark);
    expect(await background('contentinfo')).toBe(dark);
    expect(await background('main')).toBe(light);
    const all = page.getByRole('button', { name: 'All shortcuts' });
    if (await all.isVisible()) {
      await all.click();
      expect(await background('dialog')).toBe(light);
    }
  });
});
