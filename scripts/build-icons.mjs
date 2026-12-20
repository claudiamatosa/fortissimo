// Makes the PNG icons that browsers and phones ask for from public/icon.svg: node scripts/build-icons.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const BACKGROUND = '#4a3f54';
const svg = readFileSync('public/icon.svg', 'utf8');
mkdirSync('public/icons', { recursive: true });

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  /** The icon at `size` px, drawn at `share` of the width and centred on the background colour, or alone when `fill` is missing. */
  async function draw(file, size, { share = 1, fill } = {}) {
    await page.setViewportSize({ width: size, height: size });
    const inner = Math.round(size * share);
    await page.setContent(
      `<style>html,body{margin:0;height:100%;background:${fill ?? 'transparent'};display:grid;place-items:center}
      img{width:${inner}px;height:${inner}px;display:block}</style>
      <img alt="" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" />`,
    );
    await page.locator('img').evaluate((img) => img.decode());
    await page.screenshot({ path: `public/icons/${file}`, omitBackground: !fill });
  }
  await draw('icon-192.png', 192);
  await draw('icon-512.png', 512);
  await draw('maskable-512.png', 512, { share: 0.8, fill: BACKGROUND });
  // iPhones add their own rounded corners, and show transparent pixels as black.
  await draw('apple-touch-icon.png', 180, { fill: BACKGROUND });
} finally {
  await browser.close();
}
