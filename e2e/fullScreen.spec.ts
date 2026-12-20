import { close, openShow, reachPractice, saved } from './helpers';
import { expect, type Page, test } from './test';

const openButton = (page: Page) => page.getByRole('button', { name: 'Full screen', exact: true });
const closeButton = (page: Page) => page.getByRole('button', { name: 'Close full screen' });
const name = (page: Page) => page.getByRole('heading', { level: 1, name: 'northbound', exact: true });
const position = async (page: Page) => Number(await page.getByRole('slider', { name: 'Position' }).inputValue());

const reachFullScreen = async (page: Page) => {
  await reachPractice(page);
  await openButton(page).click();
  await expect(name(page)).toBeVisible();
  await page.locator('.vf-note').first().waitFor();
};

test('goes on playing while the score opens on the full screen and closes', async ({ page }) => {
  await reachPractice(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(() => position(page)).toBeGreaterThan(0.3);
  const before = await position(page);
  await openButton(page).click();
  await expect(name(page)).toBeFocused();
  await expect(page.locator('[data-current]').first()).toBeVisible();
  expect(await position(page)).toBeGreaterThanOrEqual(before);
  await closeButton(page).click();
  await expect(openButton(page)).toBeFocused();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  // The slider moves in steps, so it can show the same number for a moment.
  await expect.poll(() => position(page)).toBeGreaterThan(before);
});

test('fills the window with the score, between the two bars', async ({ page }) => {
  await reachFullScreen(page);
  const boxes = await page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    const [bar, score, playback] = ['header', '[data-score-viewport]', 'section[aria-label=Playback]'].map(box);
    return {
      top: bar.top,
      gaps: [score.top - bar.bottom, playback.top - score.bottom, innerHeight - playback.bottom].map(Math.round),
      width: score.width - innerWidth,
      scrolls: document.documentElement.scrollHeight > innerHeight + 1,
    };
  });
  expect(boxes).toEqual({ top: 0, gaps: [0, 0, 0], width: 0, scrolls: false });
  await expect(page.getByRole('navigation')).toHaveCount(0);
});

test('closes with Escape and with Back, and stays on the practice page', async ({ page }) => {
  await reachPractice(page);
  const hasWholeScreen = await page.evaluate(() => document.fullscreenEnabled);
  const title = page.getByRole('heading', { level: 1, name: 'Practice northbound' });
  for (const close of [() => page.keyboard.press('Escape'), () => page.goBack()]) {
    await openButton(page).click();
    await expect(name(page)).toBeVisible();
    if (hasWholeScreen) await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
    await close();
    await expect(title).toBeVisible();
    // The browser takes a moment to leave it.
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
  }
});

test('starts from a chosen note, and keeps the place after closing', async ({ page, isMobile }) => {
  await reachFullScreen(page);
  const note = (await page.locator('.vf-note').nth(5).boundingBox())!;
  const at = { x: note.x + note.width / 2, y: note.y + 5 };
  if (isMobile) await page.touchscreen.tap(at.x, at.y);
  else await page.mouse.click(at.x, at.y);
  await expect.poll(() => position(page)).toBeGreaterThan(0);
  const chosen = await position(page);
  await closeButton(page).click();
  await expect.poll(() => position(page)).toBe(chosen);
});

test('stays open after a reload, and can still be closed', async ({ page }) => {
  await reachFullScreen(page);
  await expect(page).toHaveURL(/view=full/);
  // The song has to be saved before it can be opened again.
  await closeButton(page).click();
  await saved(page);
  await openButton(page).click();
  await page.reload();
  await expect(name(page)).toBeVisible();
  await closeButton(page).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
});

test('draws larger notes than on the page, except on phones', async ({ page, isMobile }) => {
  await reachPractice(page);
  const height = async () => {
    await page.locator('.vf-note').first().waitFor();
    return (await page.locator('.vf-stave').first().boundingBox())!.height;
  };
  const before = await height();
  await openButton(page).click();
  await expect(name(page)).toBeVisible();
  const ratio = (await height()) / before;
  if (isMobile) expect(ratio).toBeCloseTo(1, 1);
  else expect(ratio).toBeGreaterThan(1.1);
});

test('works where the browser has no full screen, as on iPhones', async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(Element.prototype, 'requestFullscreen'));
  await reachFullScreen(page);
  await closeButton(page).click();
  await expect(openButton(page)).toBeFocused();
});

test('keeps still while a line of music is played on a phone on its side', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 340 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await reachFullScreen(page);
  const tops = async () =>
    page.evaluate(() => {
      const area = document.querySelector('[data-score-viewport]')!;
      const note = document.querySelector('[data-current]')!.getBoundingClientRect();
      const frame = area.getBoundingClientRect();
      return { scrolled: area.scrollTop, isShown: note.top >= frame.top && note.bottom <= frame.bottom };
    });
  const seen = new Set<number>();
  const score = page.getByRole('region', { name: /^Score, scrollable/ });
  for (let i = 0; i < 20; i++) {
    await score.press('ArrowRight');
    const { scrolled, isShown } = await tops();
    expect(isShown).toBe(true);
    seen.add(Math.round(scrolled));
  }
  // Six measures take two or three lines.
  expect(seen.size).toBeLessThanOrEqual(3);
});

test('keeps the place in the score without following the notes', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 480 });
  await reachPractice(page);
  await openShow(page);
  await page.getByRole('switch', { name: 'Follow the notes' }).click();
  await close(page);
  await page.getByRole('slider', { name: 'Position' }).fill('10.5');
  await openButton(page).click();
  await page.locator('.vf-note').last().waitFor();
  await expect(page.locator('.vf-note').last()).toBeInViewport();
});

test('lines the close button up with the end of the playback bar', async ({ page }) => {
  await reachFullScreen(page);
  const rightOf = async (box: Promise<{ x: number; width: number } | null>) => {
    const { x, width } = (await box)!;
    return Math.round(x + width);
  };
  const slider = page.getByRole('slider', { name: 'Position' });
  // On every device, as a window in full screen can't change its size.
  expect(await rightOf(closeButton(page).boundingBox())).toBe(await rightOf(slider.boundingBox()));
});

test('keeps the music as wide as a printed page on a very wide screen, in the middle', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'Only a computer has a screen this wide.');
  await page.setViewportSize({ width: 2200, height: 1000 });
  await reachPractice(page);
  // Playing help is collapsed, so the sheet has more room than it takes.
  await page.getByRole('button', { name: 'Collapse Playing help' }).click();
  const sheet = page.getByRole('region', { name: 'Full score', exact: true });
  const sides = async () => {
    const paper = (await sheet.boundingBox())!;
    const room = (await sheet.locator('xpath=..').boundingBox())!;
    return { width: paper.width, left: paper.x - room.x, right: room.x + room.width - paper.x - paper.width };
  };
  const { width, left, right } = await sides();
  expect(width).toBe(1200);
  expect(left).toBeGreaterThan(100);
  expect(Math.abs(left - right)).toBeLessThan(1.5);
  // On the full screen the paper has all of it, and the lines of music stay in the middle.
  await openButton(page).click();
  await expect(closeButton(page)).toBeVisible();
  await page.locator('.vf-note').first().waitFor();
  await expect.poll(async () => (await page.locator('[data-score-viewport]').boundingBox())?.width).toBe(2200);
  const view = page.getByTestId('score-view');
  await expect.poll(async () => (await view.boundingBox())?.width).toBeLessThanOrEqual(1512);
  const music = (await view.boundingBox())!;
  expect(Math.abs(music.x - (2200 - music.x - music.width))).toBeLessThan(16);
});
