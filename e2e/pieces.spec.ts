import { readFileSync } from 'node:fs';
import { chooseFile, fixture, openApp, openSetting, saved, songRows, toSongs, withSong } from './helpers';
import { expect, type Page, test } from './test';

/** The row of sheets on the first page. */
const row = (page: Page) => page.getByRole('region', { name: 'Or start with one of these' });
/** The list under the box for files. */
const list = (page: Page) => page.getByRole('region', { name: 'Or start with a piece that’s ready to play' });
const practises = async (page: Page, title: string) => {
  await expect(page.getByRole('heading', { level: 1, name: `Practice ${title}` })).toBeVisible();
  await expect(page.locator('.vf-note').first()).toBeVisible();
};
const firstPage = async (page: Page) => {
  await page.goto('/?engine=ok');
  await expect(page.getByRole('heading', { name: 'Shall we practise?' })).toBeVisible();
};
const sheets = (page: Page) => row(page).getByRole('listitem').getByRole('button');
/** The sheet that the row starts on, and how far it is from the middle of the window, in pixels. */
const middle = async (page: Page) => sheets(page).nth(Math.floor((await sheets(page).count()) / 2));
const fromMiddle = async (page: Page) => {
  const box = (await (await middle(page)).boundingBox())!;
  return Math.abs(box.x + box.width / 2 - page.viewportSize()!.width / 2);
};

const question = (page: Page) => page.getByRole('status').filter({ hasText: 'Would you like to keep this piece?' });
const isAdded = (page: Page) => page.getByRole('status').filter({ hasText: 'You made a change' });
const chooseOde = async (page: Page) => {
  await firstPage(page);
  await row(page)
    .getByRole('button', { name: /Ode to Joy/ })
    .click();
  await practises(page, 'Ode to Joy');
};

test('a piece opens in Practice and isn’t added to the songs unless asked', async ({ page }) => {
  await chooseOde(page);
  // The end of the music can be read above the question.
  const credit = page.getByTestId('piece-credit');
  await expect(credit).toContainText('Typeset for fortissimo from Beethovens Werke');
  await credit.getByRole('link').last().focus();
  await expect
    .poll(async () => {
      const [end, notice] = [await credit.boundingBox(), await question(page).boundingBox()];
      return notice!.y - (end!.y + end!.height);
    })
    .toBeGreaterThan(-1);
  await question(page).getByRole('button', { name: 'Not now' }).click();
  await expect(question(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add to your music' })).toBeVisible();

  // The address still leads to it.
  await page.reload();
  await practises(page, 'Ode to Joy');
  await expect(question(page)).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: 'Your music' }).click();
  await expect(page.getByRole('heading', { name: 'Shall we practise?' })).toBeVisible();
});

test('a piece is added to the songs when asked, and stays there', async ({ page }) => {
  await chooseOde(page);
  await question(page).getByRole('button', { name: 'Add to your music' }).click();
  await expect(question(page)).toHaveCount(0);
  await saved(page);
  await page.reload();
  await practises(page, 'Ode to Joy');
  await expect(page.getByTestId('piece-credit')).toContainText('Public domain');
  await expect(question(page)).toHaveCount(0);
  await toSongs(page);
  await expect(songRows(page)).toHaveCount(1);
  await expect(songRows(page)).toContainText('Ode to Joy');
});

test('a piece is added to the songs by changing its speed, with a notice', async ({ page }) => {
  await chooseOde(page);
  await page.keyboard.press('-');
  await expect(isAdded(page)).toContainText('Added to your music');
  await expect(question(page)).toHaveCount(0);
  await isAdded(page).getByRole('button', { name: 'Got it' }).click();
  await expect(isAdded(page)).toHaveCount(0);
  await saved(page);
  await toSongs(page);
  await expect(songRows(page)).toContainText('Ode to Joy');
});

test('playing a piece doesn’t add it to the songs', async ({ page }) => {
  await chooseOde(page);
  await page.keyboard.press(' ');
  await expect(page.getByTestId('measure')).toContainText('Bar 2', { timeout: 15_000 });
  await page.keyboard.press(' ');
  await expect(question(page)).toBeVisible();
  await expect(isAdded(page)).toHaveCount(0);
});

test('Add a piece offers the pieces that aren’t in Your music, and a deleted one again', async ({ page }) => {
  await openApp(page);
  const twinkle = list(page).getByRole('button', { name: /^Twinkle/ });
  await expect(list(page).getByRole('list')).toHaveCount(3);
  await twinkle.click();
  await practises(page, 'Twinkle, Twinkle, Little Star');
  await openApp(page);
  await twinkle.click();
  await question(page).getByRole('button', { name: 'Add to your music' }).click();
  await saved(page);

  await openApp(page);
  await expect(list(page).getByRole('button', { name: /^Frère Jacques/ })).toBeVisible();
  await expect(twinkle).toHaveCount(0);

  await toSongs(page);
  await withSong(page, 'Twinkle, Twinkle, Little Star', 'Delete');
  await page.getByRole('button', { name: 'Delete song' }).click();
  await expect(page.getByRole('heading', { name: 'Shall we practise?' })).toBeVisible();
  await openApp(page);
  await expect(twinkle).toBeVisible();
});

test('the words of each piece are beside its play sign, and the levels are in the middle', async ({ page }) => {
  await openApp(page);
  await expect(list(page).getByRole('list')).toHaveCount(3);
  // Not found by role: measuring what was found that way crashes the Firefox of Playwright.
  const { middle, levels } = await page.locator('section:has(> div ul strong)').evaluate((section) => {
    const { left, right } = section.getBoundingClientRect();
    /** Where the letters start, rather than the box around them. */
    const start = (element: Element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getBoundingClientRect().left;
    };
    return {
      middle: (left + right) / 2,
      levels: [...section.querySelectorAll('ul')].map((level) => ({
        middle: (level.getBoundingClientRect().left + level.getBoundingClientRect().right) / 2,
        heading: start(level.previousElementSibling!),
        signs: [...level.querySelectorAll('button > span:first-child')].map((e) => e.getBoundingClientRect().right),
        words: [...level.querySelectorAll('strong')].map(start),
      })),
    };
  });
  expect(levels).toHaveLength(3);
  for (const { heading, signs, words } of levels) {
    expect(words.length).toBeGreaterThan(0);
    // The same small gap in every row, however short the title is.
    for (const [i, word] of words.entries()) {
      expect(Math.abs(word - signs[i] - 12)).toBeLessThan(1.5);
      expect(Math.abs(word - heading)).toBeLessThan(1.5);
    }
    expect(Math.max(...signs) - Math.min(...signs)).toBeLessThan(1);
  }
  // The middle one of three beside each other, and on phones all of them.
  expect(Math.abs(levels[1].middle - middle)).toBeLessThan(1.5);
});

test.describe('without a connection', () => {
  test.use({ expectedErrors: /Failed to (load resource|fetch)/ });

  test('a piece that doesn’t load can be tried again @chrome', async ({ page }) => {
    await firstPage(page);
    await page.route(/ode-to-joy.*\.mxl/, (route) => route.abort());
    await row(page)
      .getByRole('button', { name: /Ode to Joy/ })
      .click();
    const notice = page.getByRole('alert').filter({ hasText: 'I couldn’t open this piece' });
    await expect(notice).toContainText('“Ode to Joy” didn’t load.');
    await page.unroute(/ode-to-joy.*\.mxl/);
    await notice.getByRole('button', { name: 'Try again' }).click();
    await practises(page, 'Ode to Joy');
  });
});

test('the row starts in the middle and moves with the arrows and the keyboard', async ({ page }) => {
  await firstPage(page);
  await expect.poll(() => fromMiddle(page)).toBeLessThan(3);

  const start = await fromMiddle(page);
  await row(page).getByRole('button', { name: 'Later pieces' }).click();
  await expect.poll(() => fromMiddle(page)).toBeGreaterThan(start + 150);
  await row(page).getByRole('button', { name: 'Earlier pieces' }).click();
  await expect.poll(() => fromMiddle(page)).toBeLessThan(3);

  // Each sheet comes into sight when the keyboard reaches it, down to the last one.
  for (const sheet of [sheets(page).first(), sheets(page).last()]) {
    await sheet.focus();
    await expect(sheet).toBeInViewport({ ratio: 0.5 });
    const box = (await sheet.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(-1);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  }
  await expect(row(page).getByRole('button', { name: 'Later pieces' })).toBeDisabled();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: /^Practice / })).toBeVisible();
});

test('a drag with the mouse moves the row, and doesn’t open a sheet', async ({ page, isMobile }) => {
  test.skip(isMobile, 'For a mouse');
  await firstPage(page);
  await expect.poll(() => fromMiddle(page)).toBeLessThan(3);
  const sheet = (await (await middle(page)).boundingBox())!;
  const [x, y] = [sheet.x + sheet.width / 2, sheet.y + 60];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 120, y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => fromMiddle(page)).toBeGreaterThan(150);
  await expect(page.getByRole('heading', { name: 'Shall we practise?' })).toBeVisible();
});

test('a finger moves the row on phones @chrome', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'For touch');
  await firstPage(page);
  await expect.poll(() => fromMiddle(page)).toBeLessThan(3);
  const sheet = (await (await middle(page)).boundingBox())!;
  const session = await page.context().newCDPSession(page);
  await session.send('Input.synthesizeScrollGesture', {
    x: sheet.x + sheet.width / 2,
    y: sheet.y + 40,
    xDistance: -200,
    gestureSourceType: 'touch',
  });
  await expect.poll(() => fromMiddle(page)).toBeGreaterThan(100);
  await expect(page.getByRole('heading', { name: 'Shall we practise?' })).toBeVisible();
});

test('imported music with string parts has a backing to play along with', async ({ page }) => {
  const xml = readFileSync(fixture('ode-to-joy.musicxml'), 'utf8').replace(
    '<part-name>Piano</part-name>',
    '<part-name>Cello</part-name>',
  );
  expect(xml).toContain('Cello');
  await openApp(page);
  const file = { name: 'strings.musicxml', mimeType: 'text/xml', buffer: Buffer.from(xml) };
  await page.getByLabel('Choose a file').setInputFiles(file);
  await practises(page, 'Ode to Joy');
  await openSetting(page, 'Sound');
  await expect(page.getByRole('radio', { name: 'Backing', exact: true })).toBeVisible();
});

test('a song of one’s own has no credit', async ({ page }) => {
  await openApp(page);
  await chooseFile(page, 'violin-only.musicxml');
  await practises(page, 'Ode to Joy');
  await expect(page.getByTestId('piece-credit')).toHaveCount(0);
});
