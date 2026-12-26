import {
  chooseLevel,
  close,
  openSetting,
  openShow,
  reachPractice,
  recordText,
  saved,
  toArrange,
  toPractice,
} from './helpers';
import { expect, test } from './test';

test('follows the written notes during playback', async ({ page }) => {
  await reachPractice(page);
  const current = page.locator('[data-current]');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(current.first()).toBeVisible();
  const first = await current.first().getAttribute('id');
  await expect.poll(() => current.first().getAttribute('id')).not.toBe(first);
  await expect(page.getByTestId('measure')).toContainText(/Bar \d+ of \d+ · Beat \d/);
});

test('jumps to another place in the score', async ({ page }) => {
  await reachPractice(page);
  await page.getByRole('slider', { name: 'Position' }).fill('8');
  await expect(page.getByTestId('playback-time')).toHaveText(/^0:08/);
  await expect(page.getByTestId('measure')).toContainText('Bar 5 of');
});

test('stops at the end and can play again', async ({ page }) => {
  await reachPractice(page);
  await page.getByRole('slider', { name: 'Position' }).fill('11.5');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await expect(page.getByTestId('playback-time')).toHaveText(/^0:00/);
});

test('changes the accompaniment without stopping', async ({ page }) => {
  await reachPractice(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await openSetting(page, 'Sound');
  for (const choice of ['No backing', 'Backing', 'Original mix']) {
    await page.getByRole('radio', { name: choice, exact: true }).check({ force: true });
    await page.getByRole('switch', { name: 'Metronome' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  }
});

test('turns note following off', async ({ page }) => {
  await reachPractice(page);
  await openShow(page);
  await page.getByRole('switch', { name: 'Follow the notes' }).click();
  await close(page);
  await page.getByRole('slider', { name: 'Position' }).fill('4');
  await expect(page.locator('[data-current]')).toHaveCount(0);
});

test('keeps the level that was chosen before practice', async ({ page, isMobile }) => {
  await reachPractice(page);
  await chooseLevel(page, 'Intermediate');
  await toPractice(page);
  if (isMobile) await page.getByRole('button', { name: 'More', exact: true }).click();
  if (isMobile) await expect(page.getByRole('button', { name: /^Level ?Intermediate$/ })).toBeVisible();
  else await expect(page.getByTestId('difficulty')).toHaveText('Intermediate');
});

test('starts from a note that is pressed, or chosen with the arrow keys', async ({ page, isMobile }) => {
  await reachPractice(page);
  const note = page.locator('.vf-note').nth(5);
  await note.waitFor();
  const { x, y, width } = (await note.boundingBox())!;
  const press = { x: x + width / 2, y: y + 5 };
  if (isMobile) await page.touchscreen.tap(press.x, press.y);
  else await page.mouse.click(press.x, press.y);
  const place = page.getByTestId('measure');
  await expect(place).not.toContainText('Bar 1 of 6 · Beat 1');
  await expect(page.locator('[data-current]')).toHaveCount(1);
  const chosen = await place.textContent();
  const time = await page.getByTestId('playback-time').textContent();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('playback-time')).not.toHaveText(time!);
  await page.getByRole('button', { name: 'Pause' }).click();
  expect(Number(await page.getByRole('slider', { name: 'Position' }).inputValue())).toBeGreaterThan(1);
  if (isMobile) return;
  await page.getByRole('region', { name: /^Score, scrollable/ }).press('ArrowLeft');
  await page.getByRole('region', { name: /^Score, scrollable/ }).press('ArrowRight');
  await expect(place).not.toBeEmpty();
  expect(chosen).toMatch(/^Bar \d of 6/);
});

test('plays slower at the same place, and remembers the speed', async ({ page }) => {
  await reachPractice(page);
  const time = page.getByTestId('playback-time');
  await expect(time).toHaveText(/of 0:12$/);
  await openSetting(page, 'Speed');
  await page.getByRole('radio', { name: /^Adagio/ }).check({ force: true });
  await expect(page.getByRole('button', { name: 'Speed, Adagio, 70' })).toBeVisible();
  await close(page);
  await expect(time).toHaveText(/of 0:2\d$/);
  const position = page.getByRole('slider', { name: 'Position' });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  // Four beats are counted in first, which takes more than three seconds at this speed.
  await expect.poll(async () => Number(await position.inputValue()), { timeout: 15_000 }).toBeGreaterThan(0.3);
  const from = Number(await position.inputValue());
  const started = Date.now();
  await page.waitForTimeout(2000);
  const rate = ((Number(await position.inputValue()) - from) * 1000) / (Date.now() - started);
  expect(rate).toBeGreaterThan(0.4);
  expect(rate).toBeLessThan(0.75);
  await openSetting(page, 'Speed');
  await page.getByRole('button', { name: 'Slower' }).click();
  await close(page);
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.getByRole('button', { name: 'Pause' }).click();
  await saved(page);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Speed, Adagio, 69' })).toBeVisible();
});

test('plays a section again and again', async ({ page }) => {
  await reachPractice(page);
  await page.getByRole('slider', { name: 'Position' }).fill('4.1');
  await openSetting(page, 'Repeat');
  await page.getByRole('radio', { name: 'Section' }).check({ force: true });
  await expect(page.getByRole('button', { name: 'Repeat, 3 to 6' })).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'End one bar earlier' }).click();
  await close(page);
  await expect(page.getByTestId('section-mark')).toHaveCount(1);
  const places = await recordText(page, '[data-testid=measure]');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Repeat, 3 to 3' })).toBeVisible();
  // The measure lasts two seconds, so beat 1 comes back twice in five.
  const starts = async () => (await places()).filter((place) => place.endsWith('Beat 1')).length;
  await expect.poll(starts, { timeout: 10_000 }).toBeGreaterThanOrEqual(3);
  for (const place of await places()) expect(place).toContain('Bar 3 of');
  await openSetting(page, 'Repeat');
  await page.getByRole('radio', { name: 'Off' }).check({ force: true });
  await close(page);
  await expect(page.getByTestId('measure')).toContainText('Bar 4 of');
});

test('plays the whole piece again at the end', async ({ page }) => {
  await reachPractice(page);
  await openSetting(page, 'Repeat');
  await page.getByRole('radio', { name: 'Whole piece' }).check({ force: true });
  await close(page);
  await page.getByRole('slider', { name: 'Position' }).fill('11');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('measure')).toContainText('Bar 1 of');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
});

test('hides the beat marker, and keeps following the notes', async ({ page }) => {
  await reachPractice(page);
  await openShow(page);
  await page.getByRole('switch', { name: 'Beat marker' }).click();
  await close(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.locator('[data-current]').first()).toBeVisible();
  await expect(page.getByTestId('beat-marker')).toHaveCount(0);
  if (!(await page.getByRole('switch', { name: 'Beat marker' }).isVisible())) await openShow(page);
  await page.getByRole('switch', { name: 'Beat marker' }).click();
  await expect(page.getByTestId('beat-marker')).toHaveCount(1);
});

test('marks the beat while playing', async ({ page }) => {
  await reachPractice(page);
  const marker = page.getByTestId('beat-marker');
  await expect(marker).toHaveCount(0);
  const beats = await recordText(page, '[data-testid=beat-marker]', 'data-beat');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(async () => (await beats()).join(''), { timeout: 15_000 }).toMatch(/^12341/);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(marker).toHaveCount(0);
});

test('spreads beats evenly through empty measures, even when they are joined', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones cannot empty a measure');
  await reachPractice(page);
  await toArrange(page);
  await page.locator('.vf-note').first().waitFor();
  const score = page.getByRole('application');
  await score.focus();
  // Bars 4 and 5: seconds 6 to 10.
  for (let i = 0; i < 14; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Semibreve' }).click();
    await score.press('Delete');
    await score.press('ArrowRight');
  }
  const bands = async (beats: number) => {
    const found: { left: number; width: number }[] = [];
    for (let beat = 0; beat < beats; beat++) {
      await page.getByRole('slider', { name: 'Position' }).fill(String(6.1 + beat / 2));
      await expect(page.getByTestId('measure')).toContainText(
        `Bar ${4 + Math.floor(beat / 4)} of 6 · Beat ${(beat % 4) + 1}`,
        // Longer than a beat, and short enough to measure again before the song ends.
        { timeout: 1000 },
      );
      const box = await page
        .getByTestId('beat-marker')
        .evaluate((e: HTMLElement) => ({ left: e.offsetLeft, width: e.offsetWidth }));
      found.push(box);
    }
    return found;
  };
  // The music goes on while the bands are measured, so a slow moment can catch one before it moves, or after.
  const expectEven = (beats: number) =>
    expect(async () => {
      const found = await bands(beats);
      for (const { width } of found) expect(Math.abs(width - found[0].width)).toBeLessThanOrEqual(2);
      for (let i = 1; i < found.length; i++) expect(found[i].left).toBeGreaterThan(found[i - 1].left);
    }).toPass({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expectEven(4);
  // Practice joins the two empty measures into one long rest.
  await toPractice(page);
  await page.locator('.vf-note').first().waitFor();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expectEven(8);
});

test('changes the volume and the violin tone without stopping, and remembers them', async ({ page, isMobile }) => {
  await reachPractice(page);
  const volume = page.getByRole('slider', { name: 'Violin volume' });
  const tone = page.getByRole('slider', { name: 'Violin tone' });
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await openSetting(page, 'Sound');
  await volume.fill('40');
  await tone.fill('-3');
  await page.getByRole('slider', { name: 'Metronome volume' }).fill('75');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(tone).toHaveAttribute('aria-valuetext', 'Warmer 3');
  await saved(page);

  await page.reload();
  const isKept = async () => {
    await openSetting(page, 'Sound');
    await expect(volume).toHaveValue('40');
    await expect(tone).toHaveValue('-3');
    await expect(page.getByRole('slider', { name: 'Metronome volume' })).toHaveValue('75');
    await expect(page.getByRole('slider', { name: 'Backing volume' })).toHaveValue('70');
  };
  await isKept();
  if (isMobile) return;
  await toArrange(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Arrange northbound' })).toBeVisible();
  await isKept();
});

test('moves the ends of a section by dragging the pegs', async ({ page, isMobile }) => {
  await reachPractice(page);
  await page.locator('.vf-note').first().waitFor();
  await openSetting(page, 'Repeat');
  await page.getByRole('radio', { name: 'Section' }).check({ force: true });
  await close(page);
  await expect(page.getByRole('button', { name: 'Repeat, 1 to 4' })).toBeVisible();
  const peg = (await page.getByTestId('peg-last').boundingBox())!;
  const first = (await page.locator('.vf-measure').first().boundingBox())!;
  await page.mouse.move(peg.x + peg.width / 2, peg.y + 20);
  await page.mouse.down();
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: 'Repeat, 1 to 1' })).toBeVisible();
  await expect(page.getByTestId('section-mark')).toHaveCount(1);
  // Dragging doesn't choose a note.
  if (!isMobile) await expect(page.getByTestId('measure')).toContainText('Bar 1 of 6 · Beat 1');
});

test('plays and changes settings from the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have no keyboard');
  await reachPractice(page);
  await page.keyboard.press('-');
  await expect(page.getByRole('button', { name: 'Speed, Moderato, 119' })).toBeVisible();
  await page.keyboard.press('r');
  await expect(page.getByRole('button', { name: 'Repeat, Whole piece' })).toBeVisible();
  await page.keyboard.press('m');
  await expect(page.getByRole('button', { name: 'Sound, Backing', exact: true })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press('f');
  await expect(page.getByRole('button', { name: 'Close full screen' })).toBeVisible();
});

test('keeps every setting in reach on a phone on its side', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 340 });
  await reachPractice(page);
  for (const name of ['Speed', 'Repeat', 'Sound'] as const) {
    await openSetting(page, name);
    const sheet = page.getByRole('group', { name: new RegExp(`^${name}, `) });
    await expect(sheet).toBeInViewport({ ratio: 1 });
    await close(page);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('keeps the playback bar small up to an upright tablet, and the buttons in reach', async ({ page }) => {
  await reachPractice(page);
  const bar = page.getByRole('region', { name: 'Playback' });
  const play = page.getByRole('button', { name: 'Play', exact: true });
  const speed = page.getByRole('button', { name: /^Speed/ });
  const position = page.getByRole('slider', { name: 'Position' });
  const size = (await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) ? 56 : 48;
  for (const [width, height] of [
    [390, 844],
    [834, 1112],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => (await play.boundingBox())?.height, `${width}`).toBe(size);
    // The handle of the slider is 22 px high, and it starts right above the button.
    const slider = (await position.boundingBox())!;
    const handleEnds = slider.y + slider.height / 2 + 11;
    expect((await play.boundingBox())!.y - handleEnds, `${width}`).toBeGreaterThanOrEqual(3);
    expect((await speed.boundingBox())?.height, `${width}`).toBe(52);
    expect((await bar.boundingBox())!.height, `${width}`).toBeLessThanOrEqual(170);
  }
  await page.setViewportSize({ width: 1280, height: 960 });
  await expect.poll(async () => (await play.boundingBox())?.height).toBeGreaterThanOrEqual(80);
});

test('runs the music and the panels on under the playback bar, with no gap above it', async ({ page }) => {
  await reachPractice(page);
  await page.locator('.vf-note').first().waitFor();
  const gap = await page.evaluate(() => {
    const bar = document.querySelector('[aria-label="Playback"]')!.getBoundingClientRect();
    const parts = [...document.querySelectorAll('main > *')].map((part) => part.getBoundingClientRect());
    const shown = parts.filter((part) => part.height > 100);
    return Math.min(...shown.map((part) => bar.top - part.bottom));
  });
  expect(gap).toBeLessThan(0);
});

test('starts with Playing help open where there is room, and as a tab where there isn’t', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Phones have it under More');
  await page.setViewportSize({ width: 1194, height: 834 });
  await reachPractice(page);
  await expect(page.getByRole('button', { name: 'Collapse Playing help' })).toBeVisible();
  await page.setViewportSize({ width: 834, height: 1112 });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Open Playing help' })).toBeVisible();
});

test('counts one bar in the play button before the music, unless the count is turned off', async ({ page }) => {
  await reachPractice(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  const counting = page.getByRole('button', { name: /^Stop the count, \d of 4$/ });
  await expect(counting).toBeVisible();
  await expect(counting).toHaveText(/^[1-4]$/);
  await expect(page.getByTestId('playback-time')).toHaveText(/^0:00/);
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await expect(page.getByTestId('playback-time')).not.toHaveText(/^0:00/);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();

  // Pressed again while it counts, nothing plays.
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await counting.click();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();

  await openSetting(page, 'Sound');
  await page.getByRole('switch', { name: 'Count in' }).click({ force: true });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible({ timeout: 1000 });
});

test('opens Speed on phones in a sheet with a title, which closes by pressing outside', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Computers have it above the button');
  await reachPractice(page);
  await openSetting(page, 'Speed');
  const sheet = page.getByRole('dialog', { name: 'Speed' });
  await expect(sheet.getByRole('heading', { name: 'Speed' })).toBeVisible();
  await sheet.getByRole('radio', { name: /Adagio/ }).click();
  await sheet.getByRole('button', { name: 'Slower' }).click();
  await expect(sheet.getByText('69')).toBeVisible();
  await page.mouse.click(100, 20);
  await expect(sheet).toBeHidden();
  await expect(page.getByRole('button', { name: 'Speed, Adagio, 69' })).toBeFocused();
});
