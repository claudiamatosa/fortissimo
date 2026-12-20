import { saved, toArrange, toPractice } from './helpers';
import { expect, test } from './test';

// Uses the real models on a real song. Set SONG to the path of an audio file with clear singing.
test('makes a score with the real audio models @real', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  page.on('console', (message) => message.type() === 'error' && console.log(message.text()));
  await page.goto('/?engine=real#/add');
  await page.getByLabel('Choose a file').setInputFiles(process.env.SONG!);
  // Whichever comes first, so a failure is reported at once.
  await expect(page.getByRole('heading', { level: 1, name: /^Practice / }).or(page.getByRole('alert'))).toBeVisible({
    timeout: 14 * 60_000,
  });
  await expect(page.getByRole('alert')).toHaveCount(0);
  // The models' memory goes with their worker.
  expect(page.workers()).toHaveLength(0);
  await expect(
    page
      .getByRole('img', { name: /^Score, measures/ })
      .locator('svg')
      .first(),
  ).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('ready.png'), fullPage: true });
  await toPractice(page);
  await page.getByRole('slider', { name: 'Position' }).fill('60');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.locator('[data-current]').first()).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: test.info().outputPath('practice.png') });
  await toArrange(page);
  await page.locator('.vf-note').first().waitFor();
  const score = page.getByRole('application');
  while (!(await page.getByText('Selected note').isVisible())) await score.press('ArrowRight');
  await score.press('ArrowUp');
  await saved(page);
  await page.reload();
  await expect(page.getByTestId('changes')).toHaveText('1 change');
  await page.locator('.vf-note').first().waitFor();
  await page.screenshot({ path: test.info().outputPath('edit.png') });
});

// Without WebGPU, as on Brave or Firefox on Linux: after the warning, the same models run on the processor.
test('makes a score without WebGPU, after the warning @real @slow', async ({ page }) => {
  test.setTimeout(90 * 60_000);
  page.on('console', (message) => message.type() === 'error' && console.log(message.text()));
  await page.goto('/?engine=real#/add');
  await page.getByLabel('Choose a file').setInputFiles(process.env.SONG!);
  await expect(page.getByRole('dialog', { name: 'Making the score here will be slow' })).toBeVisible();
  await page.getByRole('button', { name: 'Make it anyway' }).click();
  await expect(page.getByText('This may take a while. Not as long as tuning a viola, but a while.')).toBeVisible({
    timeout: 10 * 60_000,
  });
  await expect(page.getByRole('heading', { level: 1, name: /^Practice / }).or(page.getByRole('alert'))).toBeVisible({
    timeout: 85 * 60_000,
  });
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(page.workers()).toHaveLength(0);
});

// homr-web with its real models, reading a PDF of two pages.
test('reads a PDF with the real reading models @real', async ({ page }) => {
  test.setTimeout(20 * 60_000);
  page.on('console', (message) => message.type() === 'error' && console.log(message.text()));
  await page.goto('/?sheet=real#/add');
  await page.getByLabel('Choose a file').setInputFiles('e2e/fixtures/two-pages.pdf');
  await expect(page.getByText('Check the violin part against the page').or(page.getByRole('alert'))).toBeVisible({
    timeout: 18 * 60_000,
  });
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(page.workers()).toHaveLength(0);
});
