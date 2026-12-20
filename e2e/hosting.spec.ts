import { chooseFile, openApp, reachPractice, songRows } from './helpers';
import { expect, test } from './test';

test('works in a folder, as on GitHub Pages', async ({ page, baseURL }) => {
  await page.route('**/some/folder/**', async (route) =>
    route.fulfill({ response: await route.fetch({ url: route.request().url().replace('/some/folder/', '/') }) }),
  );
  await page.goto(`${baseURL}/some/folder/?engine=ok#/add`);
  await chooseFile(page);
  await expect(page.getByRole('heading', { level: 1, name: /^Practice / })).toBeVisible();
  await expect(page.getByTestId('score-view').locator('svg').first()).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('score-view').locator('svg').first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('starts the real audio worker without a graphics card, once the person chooses to wait', async ({ page }) => {
  await page.context().addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
  const models: string[] = [];
  await page.context().route('**/huggingface.co/**', (route) => {
    models.push(route.request().url());
    return route.abort();
  });
  await page.goto('/?engine=real#/add');
  await chooseFile(page);
  // Nothing starts, and nothing is downloaded, before the person decides.
  await expect(page.getByRole('dialog', { name: 'Making the score here will be slow' })).toBeVisible();
  expect(models).toEqual([]);
  await page.getByRole('button', { name: 'Make it anyway' }).click();
  // The worker then goes on without WebGPU, as far as the download, which this test blocks.
  await expect(page.getByRole('alert')).toContainText('The audio tools didn’t download');
  expect(models.length).toBeGreaterThan(0);
});

test('ends the real reading workers when cancelled during the model download', async ({ page }) => {
  // The download never answers, so only cancelling can end it.
  const asked: string[] = [];
  await page.context().route('**/huggingface.co/**', (route) => void asked.push(route.request().url()));
  await page.goto('/?sheet=real#/add');
  await chooseFile(page, 'two-pages.pdf');
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  expect(page.workers().length).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect.poll(() => page.workers().length).toBe(0);
  await page.context().unrouteAll({ behavior: 'ignoreErrors' });
});

test.describe('when a new version has replaced the files of an open tab', () => {
  test.use({ expectedErrors: /Failed to load resource|dynamically imported module/ });

  test('offers to start again instead of showing an empty score', async ({ page }) => {
    await page.route('**/opensheetmusicdisplay*.js', (route) => route.fulfill({ status: 404 }));
    await openApp(page);
    await chooseFile(page);
    await expect(page.getByRole('alert')).toContainText('Something went wrong');
    await page.unroute('**/opensheetmusicdisplay*.js');
    await page.getByRole('link', { name: 'Start again' }).click();
    // The song was saved before the score failed to draw.
    await songRows(page).getByRole('link', { name: 'northbound' }).click();
    await expect(page.getByTestId('score-view').locator('svg').first()).toBeVisible();
  });

  test('tries again when the connection drops for a moment', async ({ page }) => {
    await page.route('**/opensheetmusicdisplay*.js', (route) => route.abort(), { times: 1 });
    await openApp(page);
    await chooseFile(page);
    await expect(page.getByTestId('score-view').locator('svg').first()).toBeVisible();
  });

  test('says when a PDF cannot be made, and lets someone try again', async ({ page }) => {
    await reachPractice(page);
    await page.route('**/jspdf*.js', (route) => route.fulfill({ status: 404 }));
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    await page.getByRole('button', { name: 'To print PDF' }).click();
    await page.getByRole('button', { name: 'Save as PDF' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save as PDF' })).toBeEnabled();
  });
});

test('serves every icon and screenshot the manifest and the page ask for', async ({ page, request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  const sources: string[] = [...manifest.icons, ...manifest.screenshots].map(({ src }: { src: string }) => src);
  expect(sources.length).toBeGreaterThan(4);
  for (const src of sources) {
    const response = await request.get(`/${src}`);
    expect(response.status(), src).toBe(200);
    expect(response.headers()['content-type'], src).toMatch(/^image\//);
  }
  await page.goto('/');
  const href = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  expect((await request.get(href ?? '')).status()).toBe(200);
});
