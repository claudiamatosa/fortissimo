// Takes the screenshots shown when installing, from the build for end to end tests: npm run build:e2e first.
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from '@playwright/test';

const DIST = '.tmp/dist-e2e';
const ORIGIN = 'http://localhost:4180';
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
};
if (!existsSync(DIST)) throw new Error(`${DIST} is missing: run npm run build:e2e first`);
mkdirSync('public/screenshots', { recursive: true });

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  for (const [file, width, height] of [
    ['wide.png', 1280, 720],
    ['narrow.png', 390, 844],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height },
      colorScheme: 'dark',
      serviceWorkers: 'block',
      deviceScaleFactor: 1,
    });
    // The build is answered from its folder, so that no port is needed.
    await context.route(`${ORIGIN}/**`, (route) => {
      const { pathname } = new URL(route.request().url());
      const path = join(DIST, normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, ''));
      const found = existsSync(path) && statSync(path).isFile() ? path : join(DIST, 'index.html');
      return route.fulfill({
        body: readFileSync(found),
        contentType: TYPES[extname(found)] ?? 'application/octet-stream',
      });
    });
    const page = await context.newPage();
    await page.goto(`${ORIGIN}/?engine=ok#/add`);
    await page.getByLabel('Choose a file').setInputFiles('e2e/fixtures/northbound.mp3');
    // A new score waits here, so that the details can be finished.
    await page.getByRole('button', { name: 'Let’s practise!' }).click();
    await page.getByRole('heading', { level: 1, name: 'Practice northbound' }).waitFor();
    // Not shown on phones, but there all the same.
    await page.getByTestId('save-status').filter({ hasText: 'Saved in this browser' }).waitFor({ state: 'attached' });
    await page.getByRole('banner').getByRole('link', { name: 'Your music' }).click();
    await page.getByRole('searchbox', { name: 'Find a song' }).waitFor();
    await page.locator('[data-song]').first().waitFor();
    await page.screenshot({ path: `public/screenshots/${file}` });
    await context.close();
  }
} finally {
  await browser.close();
}
