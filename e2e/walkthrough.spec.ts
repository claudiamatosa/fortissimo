import { openApp, reachSheet, saved, songRows } from './helpers';
import { expect, type Page, test } from './test';

const card = (page: Page, title: string) => page.getByRole('dialog', { name: title });
const press = (page: Page, name: string) => page.getByRole('dialog').getByRole('button', { name, exact: true }).click();

/** Whether the ring is around a part of the page, and the card clear of it. */
async function pointsAt(page: Page, part: string) {
  const ring = (await page.getByTestId('walkthrough-ring').boundingBox())!;
  const about = (await page.locator(`[data-walkthrough="${part}"]`).boundingBox())!;
  const text = (await page.getByRole('dialog').getByRole('heading').boundingBox())!;
  const isAround =
    ring.x <= about.x + 3 &&
    ring.y <= about.y + 3 &&
    ring.x + ring.width >= about.x + about.width - 3 &&
    ring.y + ring.height >= about.y + about.height - 3;
  const { width, height } = page.viewportSize()!;
  const isInSight = text.x >= 0 && text.y >= 0 && text.x + text.width <= width && text.y + text.height <= height;
  return isAround && isInSight;
}

test('an address starts the walkthrough for students, on an example that is never kept', async ({ page, isMobile }) => {
  await page.goto('/?walkthrough=student');
  await expect(card(page, 'For students')).toHaveAccessibleDescription(
    'To help you get started, I’ll show you an example song, starting with Practice.',
  );
  // The walkthrough starts once, and not again with a refresh.
  await expect(page).not.toHaveURL(/walkthrough=/);
  await press(page, 'Start');

  await expect(card(page, 'Playing along')).toContainText('Practice · 1 of 5');
  await expect(page).toHaveURL(/#\/songs\/example\/practice$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Ode to Joy' })).toBeAttached();
  await expect.poll(() => pointsAt(page, 'playback')).toBe(true);
  // Nothing says that the example is kept, because it isn't.
  await expect(page.getByTestId('save-status')).toHaveCount(0);
  await press(page, 'Next');

  await expect(card(page, 'Your music')).toContainText('Your music · 2 of 5');
  await expect(page).toHaveURL(/#\/$/);
  // Pieces fill the page, as there are no songs yet.
  await expect(songRows(page).filter({ hasText: 'Long, Long Ago' })).toHaveCount(1);
  await press(page, 'Next');

  await expect(card(page, 'Adding new music')).toContainText('nothing is uploaded anywhere');
  await expect(page).toHaveURL(/#\/add$/);
  await expect.poll(() => pointsAt(page, 'add')).toBe(true);
  await press(page, 'Next');

  await expect(card(page, 'Changing the notes')).toContainText('Arrange · 4 of 5');
  await expect(page).toHaveURL(/#\/songs\/example\/edit$/);
  if (isMobile) await expect(card(page, 'Changing the notes')).toContainText('This page needs a bigger screen.');
  else await expect.poll(() => pointsAt(page, 'add-panel')).toBe(true);
  await press(page, 'Next');

  await expect(card(page, 'Transcribing')).toContainText('Compose · 5 of 5');
  await expect(page).toHaveURL(/#\/songs\/example\/compose$/);
  if (isMobile) await expect(card(page, 'Transcribing')).toContainText('This page needs a bigger screen.');
  else await expect.poll(() => pointsAt(page, 'record')).toBe(true);
  await press(page, 'Finish');

  await expect(card(page, 'That’s it!')).toContainText('behind the question mark at the bottom of any page');
  await press(page, 'Done');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // The example was only for the walkthrough: there is still no song here.
  await expect(page.getByRole('heading', { name: 'Shall we practise?' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Shall we practise?' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the question mark on any page opens the walkthroughs, each starting with what matters most', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Walkthrough', exact: true }).click();
  const sheet = page.getByRole('group', { name: 'Walkthrough', exact: true });
  await expect(sheet.getByRole('button')).toHaveText([
    /For students.*Starts with Practice/,
    /For teachers.*Starts with adding music and arranging it/,
    /For composers.*Starts with Compose/,
  ]);
  await sheet.getByRole('button', { name: /For teachers/ }).click();
  await expect(card(page, 'For teachers')).toBeVisible();
  await press(page, 'Start');
  await expect(card(page, 'Adding new music')).toContainText('Add a piece · 1 of 5');
  await press(page, 'Back');
  await expect(card(page, 'For teachers')).toBeVisible();
  await press(page, 'Not now');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/#\/add$/);
});

test('Escape ends a walkthrough and leaves the example, and another can be chosen at the end', async ({ page }) => {
  await page.goto('/#/?walkthrough=composer');
  await expect(card(page, 'For composers')).toBeVisible();
  await expect(page).not.toHaveURL(/walkthrough=/);
  await press(page, 'Start');
  await expect(card(page, 'Transcribing')).toContainText('Compose · 1 of 5');
  // The page behind can't be used while the card is there.
  await expect(page.locator('main')).toHaveJSProperty('inert', false);
  expect(await page.evaluate(() => document.querySelector('dialog')!.matches(':modal'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/#\/$/);

  await page.goto('/?walkthrough=student');
  await press(page, 'Start');
  for (const name of ['Next', 'Next', 'Next', 'Next', 'Finish']) await press(page, name);
  await press(page, 'Other walkthroughs');
  await card(page, 'Walkthrough')
    .getByRole('button', { name: /For composers/ })
    .click();
  await expect(card(page, 'For composers')).toBeVisible();
});

test('a card stays where it appears when its part has to be scrolled into view', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones show the card in another place');
  // Low enough for the box for files to reach below the window.
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/?walkthrough=teacher');
  await press(page, 'Start');
  const next = await card(page, 'Adding new music').getByRole('button', { name: 'Next', exact: true }).elementHandle();
  // Looked at in every frame for half a second: a press during a jump is lost.
  const places = await next!.evaluate(async (button) => {
    const tops = new Set<number>();
    for (const start = performance.now(); performance.now() - start < 500; ) {
      tops.add(Math.round(button.getBoundingClientRect().top));
      await new Promise(requestAnimationFrame);
    }
    return [...tops];
  });
  expect(places).toHaveLength(1);
});

test('starts the walkthrough for students from the first page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'See how it works' }).click();
  await expect(card(page, 'For students')).toHaveAccessibleDescription(
    'To help you get started, I’ll show you an example song, starting with Practice.',
  );
});

test('shows the songs that are there, and leaves none behind', async ({ page }) => {
  await reachSheet(page, 'movements.musicxml', 'Sonatina');
  await saved(page);
  await page.goto('/?walkthrough=student');
  await press(page, 'Start');
  await press(page, 'Next');
  await expect(card(page, 'Your music')).toBeVisible();
  await expect(songRows(page)).toHaveCount(1);
  await expect(songRows(page)).toContainText('Sonatina');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.reload();
  await expect(songRows(page)).toHaveCount(1);
});

test('leaves no pieces behind when it ends at Your music', async ({ page }) => {
  await page.goto('/?walkthrough=student');
  await press(page, 'Start');
  await press(page, 'Next');
  await expect(card(page, 'Your music')).toBeVisible();
  await expect(songRows(page).first()).toBeAttached();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Shall we practise?' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Shall we practise?' })).toBeVisible();
});
