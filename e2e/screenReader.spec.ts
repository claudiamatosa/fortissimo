import { reachSheet, turnOnMusicText } from './helpers';
import { type ScreenReader, startScreenReader } from './screenReader';
import { expect, test } from './test';

// The screen reader is loaded into the page by the test, which the security policy of the page would refuse.
test.use({ bypassCSP: true });

/** Moves on until the screen reader says something that matches, as someone listening would. */
async function listenFor(reader: ScreenReader, words: RegExp, steps = 400) {
  for (let i = 0; i < steps; i++) {
    const said = await reader.lastSpoken();
    if (words.test(said)) return said;
    await reader.next();
  }
  throw new Error(`Never heard ${words}`);
}

const NOTE = /^button, [A-G][♯♭]?\d, \w[\w ]*, (open string|\w+ finger) on the [GDAE] string, beat \d+(\.\d+)?$/;

test('reads out the whole note chosen on the drawn score', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Touch screens have no arrow keys.');
  await reachSheet(page);
  const reader = await startScreenReader(page);
  await page.getByRole('region', { name: /^Score, scrollable/ }).focus();
  await reader.press('ArrowRight');
  await expect
    .poll(() => reader.spoken())
    .toContain('polite: F♯5, crotchet, first finger on the E string, Bar 1, beat 2');
});

test('finds the Music as text switch by its name, from the score', async ({ page, isMobile }) => {
  test.skip(isMobile, 'On phones the switch is under More, which the next test covers through the page.');
  await reachSheet(page);
  const reader = await startScreenReader(page);
  await listenFor(
    reader,
    /^image, Full violin score for Ode to Joy\. You can read every note in words with Music as text, under Show\.$/,
  );
  expect(await listenFor(reader, /^switch, Music as text/)).toBe(
    'switch, Music as text, Every note written out in words, bar by bar, in place of the drawn music. It will stay on for every song., not checked',
  );
  await reader.act();
  await expect(page.getByRole('switch', { name: 'Music as text' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('heading', { level: 3, name: 'Bar 1', exact: true })).toBeVisible();
});

test('moves through the music as text by heading, and starts from a note chosen there', async ({ page }) => {
  await reachSheet(page);
  await turnOnMusicText(page);
  const reader = await startScreenReader(page);
  await listenFor(reader, /^heading, Music as text, level 2$/);
  await listenFor(reader, /^D major, 4 crotchets in a bar, 96 beats a minute$/, 3);
  await reader.perform('moveToNextHeadingLevel3');
  expect(await reader.lastSpoken()).toBe('heading, Bar 1, level 3');
  await reader.perform('moveToNextHeadingLevel3');
  expect(await reader.lastSpoken()).toBe('heading, Bar 2, level 3');
  const note = await listenFor(reader, /^button, /, 6);
  expect(note).toMatch(NOTE);
  expect(note).toMatch(/, beat 1$/);
  await reader.clear();
  await reader.act();
  await expect(page.getByTestId('measure')).toContainText('Bar 2');
  // Choosing a note in the text says nothing more: the button already said it.
  expect((await reader.spoken()).filter((said) => said.startsWith('polite:'))).toEqual([]);
});

test('says where playback stopped', async ({ page }) => {
  await reachSheet(page);
  const reader = await startScreenReader(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect
    .poll(async () => (await reader.spoken()).some((said) => /^polite: Stopped at Bar \d+ of 16 · Beat /.test(said)))
    .toBe(true);
});
