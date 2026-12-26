import { openPanel, pressTool, score, shows } from './editor';
import { close, exported, newSong, saved, songRows, toPractice, toSongs, withSong } from './helpers';
import { expect, type Page, test } from './test';

const isPhone = () => test.info().project.name === 'phone';
const needsRoom = () => test.skip(isPhone(), 'Composing needs a bigger screen.');
/** Notes of the score as it is exported, such as "E5 480". */
const notes = async (page: Page) => {
  const xml = (await exported(page, 'For other music apps MusicXML')).bytes.toString();
  return [
    ...xml.matchAll(/<step>(.)<\/step>(?:<alter>(-?1)<\/alter>)?<octave>(\d)<\/octave><\/pitch><duration>(\d+)/g),
  ].map(
    ([, step, alter, octave, length]) => `${step}${alter === '1' ? '#' : alter === '-1' ? 'b' : ''}${octave} ${length}`,
  );
};
const measures = async (page: Page) =>
  (await exported(page, 'For other music apps MusicXML')).bytes.toString().split('<measure ').length - 1;

test('writes a tune with only the keyboard, and finds it after a reload', async ({ page }) => {
  needsRoom();
  await newSong(page);
  // Mary had a little lamb.
  await page.keyboard.type('edcdee2e3dd2d3eg2g');
  await saved(page);
  await page.reload();
  await page.locator('.vf-note').first().waitFor();
  expect(await notes(page)).toEqual([
    ...['E5 960', 'D5 960', 'C5 960', 'D5 960', 'E5 960', 'E5 960', 'E5 1920', 'D5 960', 'D5 960', 'D5 1920'],
    ...['E5 960', 'G5 960', 'G5 1920'],
  ]);
  // Four were full, so there is another one to go on in.
  expect(await measures(page)).toBe(5);
});

test('keeps no song until something is written, also after a reload', async ({ page }) => {
  needsRoom();
  await newSong(page);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Compose New song' })).toBeVisible();
  await page.getByRole('link', { name: 'Your music' }).click();
  await expect(page.getByRole('heading', { name: 'Shall we practise?' })).toBeVisible();
});

test('writes with buttons and by pressing the staff', async ({ page }) => {
  needsRoom();
  await newSong(page);
  for (const name of ['Write G', 'Write A', 'Write a rest', 'Back one note', 'Minim', 'Write B'])
    await pressTool(page, name);
  expect(await notes(page)).toEqual(['G4 960', 'A4 960', 'B4 1920']);
  const box = (await page.getByTestId('score-view').locator('svg').boundingBox())!;
  const bar = (await page.locator('.vf-stavenote').last().boundingBox())!;
  await page.mouse.click(bar.x + bar.width / 2, Math.min(bar.y + bar.height / 2, box.y + box.height));
  // Over a bar line, it is written as two tied notes.
  expect((await notes(page)).length).toBeGreaterThan(3);
});

test('changes a note by ear, then goes on', async ({ page }) => {
  needsRoom();
  await newSong(page);
  await page.keyboard.press('f');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('+');
  await page.keyboard.press('Shift+ArrowUp');
  await page.keyboard.press('a');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('b');
  expect(await notes(page)).toEqual(['G#5 960', 'B5 960']);
});

test('keeps every note that is typed without a pause', async ({ page }) => {
  needsRoom();
  await newSong(page);
  const typed = 'cdefgabagfed'.repeat(4).slice(0, 40);
  await page.keyboard.type(`4${typed}`);
  const written = await notes(page);
  expect(written.map((n) => n[0].toLowerCase()).join('')).toBe(typed);
});

test('changes the key, the time signature, the tempo and the measures, and undoes them', async ({ page }) => {
  needsRoom();
  await newSong(page);
  await page.keyboard.type('fgab');
  await page.getByRole('button', { name: 'Key, C major' }).click();
  await page.getByRole('radio', { name: /^D major/ }).click({ force: true });
  await page.getByRole('button', { name: 'Time signature, 4/4' }).click();
  await page.getByRole('radio', { name: '3/4' }).click({ force: true });
  await page.getByRole('button', { name: 'Speed, Andante, 84' }).click();
  await page.getByRole('radio', { name: /^Allegro/ }).click({ force: true });
  await close(page);
  const xml = (await exported(page, 'For other music apps MusicXML')).bytes.toString();
  for (const part of ['<fifths>2</fifths>', '<beats>3</beats>', '<per-minute>132</per-minute>'])
    expect(xml).toContain(part);
  // The notes still sound as they did.
  expect((await notes(page))[0]).toBe('F4 960');
  expect(await measures(page)).toBe(6);
  await pressTool(page, 'Add bar');
  expect(await measures(page)).toBe(7);
  await pressTool(page, 'Remove bar');
  expect(await measures(page)).toBe(6);
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Undo' }).first().click();
  await expect(page.getByRole('button', { name: 'Key, C major' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Time signature, 4/4' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Speed, Andante, 84' })).toBeVisible();
});

test('selects notes after Escape, with strings and fingers', async ({ page }) => {
  needsRoom();
  await newSong(page);
  await page.keyboard.type('gab');
  await page.keyboard.press('Escape');
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowLeft');
  await score(page).press('Escape');
  for (let i = 0; i < 2; i++) await score(page).press('ArrowRight');
  await openPanel(page, 'Selected note');
  await shows(page, /A string\s*open/);
  // Now a letter chooses a string.
  await score(page).press('d');
  await shows(page, /Finger\s*4/);
});

test('is a song like any other, to practise, print and list', async ({ page }) => {
  needsRoom();
  await newSong(page);
  await page.keyboard.type('cdefg');
  expect((await exported(page, 'To print PDF')).name).toBe('new-song-beginner.pdf');
  await toPractice(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('measure')).toContainText(/Bar [12] of 4/);
  await toSongs(page);
  await expect(songRows(page)).toHaveCount(1);
  await expect(songRows(page)).toContainText('Composed here');
  await withSong(page, 'New song', 'Compose');
  await expect(page.getByRole('heading', { level: 1, name: 'Compose New song' })).toBeVisible();
});

test('opens again from a file, with the measures it has', async ({ page }) => {
  needsRoom();
  await newSong(page);
  await page.keyboard.type('1cdefg');
  const file = await exported(page, 'Save file .fortissimo');
  await page.goto('/?engine=ok');
  await page.getByRole('banner').getByRole('link', { name: 'Add a piece' }).click();
  // Your music has a button of the same name, so the Add a piece page has to be there first.
  await expect(page.getByRole('heading', { level: 1, name: 'Add a piece' })).toBeVisible();
  await page
    .getByLabel('Open saved music')
    .first()
    .setInputFiles({ name: file.name, mimeType: '', buffer: file.bytes });
  await expect(page.getByRole('heading', { level: 1, name: 'Practice New song' })).toBeVisible();
  await page.locator('.vf-note').first().waitFor();
  expect(await measures(page)).toBe(6);
});

test('starts from the first visit and from Add a piece, except on phones', async ({ page }) => {
  await page.goto('/?engine=ok');
  await page.getByRole('heading', { level: 1 }).waitFor();
  const button = page.getByRole('button', { name: 'Compose a song' });
  if (isPhone()) {
    await expect(button).toHaveCount(0);
    // Opening saved music is the second button, and a sentence says where music can be written.
    await expect(page.getByText('Arranging and composing can be done on computers and tablets.')).toBeVisible();
    const add = await page.getByRole('main').getByRole('link', { name: 'Add a piece' }).boundingBox();
    const open = await page.locator('label', { hasText: 'Open saved music' }).boundingBox();
    expect(open!.height).toBe(add!.height);
    expect(open!.x).toBeGreaterThan(add!.x);
    await page.goto('/?engine=ok#/add');
    await expect(page.getByRole('button', { name: 'Compose a song' })).toBeHidden();
    return;
  }
  // On computers and tablets, opening saved music is a third button in the same row.
  const add = await page.getByRole('main').getByRole('link', { name: 'Add a piece' }).boundingBox();
  const open = await page.locator('label', { hasText: 'Open saved music' }).boundingBox();
  expect(open!.height).toBe(add!.height);
  expect(open!.y).toBeCloseTo(add!.y, 0);
  await button.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compose New song' })).toBeVisible();
  await page.goto('/?engine=ok#/add');
  await page.getByRole('button', { name: 'Compose a song' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compose New song' })).toBeVisible();
});

/** Ode to Joy, imported from sheet music, open in Compose. */
async function composeImported(page: Page) {
  await page.goto('/?engine=ok#/add');
  await page.getByLabel('Choose a file').setInputFiles('e2e/fixtures/ode-to-joy.musicxml');
  // Waiting here lets the score that is ready open, as the test setup presses "Let’s practise!".
  await expect(page).toHaveURL(/practice$/);
  await page.getByRole('link', { name: 'Compose' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Compose Ode to Joy' })).toBeVisible();
}

test('changes the key and adds a second violin to an imported song, and keeps both', async ({ page }) => {
  needsRoom();
  await composeImported(page);
  const before = await measures(page);
  await page.getByRole('button', { name: /^Key, / }).click();
  await page.getByRole('radio', { name: /^G major/ }).click({ force: true });
  await page.getByRole('button', { name: 'Add a second violin' }).click();
  await saved(page);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Key, G major' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove the second violin' })).toBeVisible();
  const xml = (await exported(page, 'For other music apps MusicXML')).bytes.toString();
  expect(xml).toContain('<fifths>1</fifths>');
  expect(xml.split('<part id=').length - 1).toBe(2);
  // The same measures in each violin.
  expect(await measures(page)).toBe(2 * before);
});

test('starts with C, except on phones', async ({ page }) => {
  await page.goto('/?engine=ok');
  await page.getByRole('heading', { level: 1 }).waitFor();
  await expect(page.getByRole('button', { name: 'Compose', exact: true })).toHaveCount(isPhone() ? 0 : 1);
  await page.keyboard.press('c');
  if (isPhone()) await expect(page.getByRole('heading', { name: 'Shall we practise?' })).toBeVisible();
  else await expect(page.getByRole('heading', { level: 1, name: 'Compose New song' })).toBeVisible();
});

test('composes imported songs too, keeping their measures, time signature and tempo', async ({ page }) => {
  needsRoom();
  await composeImported(page);
  // The backing is tied to the beats, so only the key can change.
  await expect(page.getByRole('button', { name: /^Key/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Time signature/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add bar' })).toHaveCount(0);
  await page.getByRole('radio', { name: 'Ideas' }).click();
  await expect(page.getByRole('button', { name: 'Try another ending' })).toHaveCount(0);
  await page.getByRole('button', { name: /^Speed/ }).click();
  await expect(page.getByRole('radio', { name: /^Original/ })).toBeAttached();
});
