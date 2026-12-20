import { chooseFile, openApp, reachSheet, turnOnMusicText } from './helpers';
import { expect, type Page, test } from './test';

const barHeading = (page: Page, bar: number) =>
  page.getByRole('heading', { level: 3, name: `Bar ${bar}`, exact: true });

test('reads the music as text, and starts from a note pressed there', async ({ page }) => {
  await reachSheet(page);
  await turnOnMusicText(page);
  await expect(barHeading(page, 1)).toBeVisible();
  await expect(page.locator('.vf-note')).toHaveCount(0);
  await expect(page.getByText(/^D major, 4 crotchets in a bar, \d+ beats a minute$/)).toBeVisible();
  const bar = page.getByRole('region', { name: 'Bar 2', exact: true });
  const first = bar.getByRole('button').first();
  await expect(first).toHaveAccessibleName(/, (open string|\w+ finger) on the [GDAE] string, beat 1$/);
  await first.click();
  await expect(page.getByTestId('measure')).toContainText('Bar 2');
});

test('reads out the whole note on the drawn score', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Touch screens have no arrow keys.');
  await reachSheet(page);
  await page.getByRole('region', { name: /^Score, scrollable/ }).press('ArrowRight');
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: /string/ })).toHaveText(
    /^[A-G][♯♭]?\d, \w.*, (open string|\w+ finger) on the [GDAE] string, Bar 1, beat 2$/,
  );
});

test('keeps Music as text on in another song', async ({ page }) => {
  await reachSheet(page);
  await turnOnMusicText(page);
  await openApp(page);
  await chooseFile(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
  await expect(barHeading(page, 1)).toBeVisible();
});

test('says where playback stopped', async ({ page }) => {
  await reachSheet(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.locator('[aria-live="polite"]').filter({ hasText: /^Stopped at Bar / })).toHaveCount(1);
});
