import {
  button,
  changes,
  chooseMode,
  note,
  openChanges,
  openPanel,
  panel,
  pressDetail,
  pressTool,
  score,
  shows,
} from './editor';
import {
  chooseLevel,
  close,
  download,
  exported,
  openApp,
  openSetting,
  reachEditor,
  reachPractice,
  SAVE_FILE,
  saved,
  toArrange,
  toPractice,
} from './helpers';
import { expect, test } from './test';

test('drags a note to a new pitch, then undoes and redoes it', async ({ page }) => {
  await reachEditor(page);
  await expect(changes(page)).toHaveText('No changes yet');
  // Before measuring, as opening it moves the score.
  await openPanel(page, 'Selected note');
  const from = await note(page, 2);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await shows(page, 'B4');
  await page.mouse.move(from.x, from.y - 8, { steps: 4 });
  await page.mouse.up();
  await shows(page, 'D5');
  await expect(changes(page)).toHaveText('1 change');
  await page.keyboard.press('ControlOrMeta+z');
  await shows(page, 'B4');
  await expect(changes(page)).toHaveText('No changes yet');
  await button(page, 'Redo').click();
  await shows(page, 'D5');
});

test('moves a note in time by dragging it sideways', async ({ page }) => {
  await reachEditor(page);
  const from = await note(page, 1);
  const to = await note(page, 2);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, from.y, { steps: 5 });
  await page.mouse.up();
  await shows(page, 'Bar 1, beat 3');
  await expect(page.getByText('1 note was removed to keep the music in time.')).toBeVisible();
});

test('edits with the keyboard alone', async ({ page }) => {
  await reachEditor(page);
  await score(page).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowUp');
  await shows(page, 'B4');
  await score(page).press('Delete');
  await shows(page, 'Crotchet rest');
  await expect(changes(page)).toHaveText('2 changes');
});

test('adds a note and a rest where they are placed', async ({ page }) => {
  await reachEditor(page);
  const place = await note(page, 2);
  await chooseMode(page, 'Rest');
  await page.mouse.click(place.x, place.y);
  await chooseMode(page, 'Select');
  await shows(page, 'Crotchet restBar 1, beat 3');
  await chooseMode(page, 'Note');
  await pressTool(page, 'Quaver');
  await page.mouse.click(place.x, place.y);
  await page.keyboard.press('Escape');
  await shows(page, 'QuaverBar 1, beat 3');
  await expect(changes(page)).toHaveText('2 changes');
});

test('adds symbols, which reach the score and its exports', async ({ page }) => {
  await reachEditor(page);
  await score(page).press('ArrowRight');
  for (const name of ['Hold', 'Break', 'Up bow', 'f, Loud', 'Getting softer', 'Slur']) await pressTool(page, name);
  await pressDetail(page, 'Back to the note');
  for (let i = 0; i < 2; i++) await pressDetail(page, 'Previous finger');
  await panel(page).getByRole('button', { name: 'Slur', exact: true }).click();
  await expect(changes(page)).toHaveText('8 changes');
  // The library draws no breaks itself, so the app adds them.
  await expect(page.getByTestId('score-view').getByText('//')).toBeVisible();
  await pressDetail(page, 'End later');
  await shows(page, /Slur ends on\s*Bar 1, beat 3/);
  await expect(changes(page)).toHaveText('9 changes');
  const xml = (await exported(page, 'For other music apps MusicXML')).bytes.toString();
  for (const tag of ['fermata', 'caesura', 'up-bow', 'fingering', 'dynamics', 'slur', 'wedge'])
    expect(xml).toContain(`<${tag}`);
  expect((await exported(page, 'To print PDF')).bytes.length).toBeGreaterThan(5000);
});

test('keeps changes after a refresh, with their history', async ({ page }) => {
  await reachEditor(page);
  await score(page).press('ArrowRight');
  await score(page).press('ArrowUp');
  await score(page).press('ArrowUp');
  await saved(page);
  await page.reload();
  await expect(changes(page)).toHaveText('2 changes');
  await button(page, 'Undo').click();
  await expect(changes(page)).toHaveText('1 change');
});

test('keeps separate changes for each difficulty', async ({ page }) => {
  await reachEditor(page);
  await score(page).press('ArrowRight');
  await score(page).press('Delete');
  await chooseLevel(page, 'Expert');
  await expect(changes(page)).toHaveText('No changes yet');
  await chooseLevel(page, 'Beginner');
  await expect(changes(page)).toHaveText('1 change');
});

test('resets to the generated score, and can undo that', async ({ page }) => {
  await reachEditor(page);
  await score(page).press('ArrowRight');
  await score(page).press('Delete');
  await openChanges(page);
  await button(page, 'Reset score').click();
  await page.keyboard.press('Escape');
  await expect(changes(page)).toHaveText('1 change');
  await openChanges(page);
  await button(page, 'Reset score').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset score' }).click();
  await expect(changes(page)).toHaveText('No changes yet');
  await button(page, 'Undo').click();
  await expect(changes(page)).toHaveText('1 change');
});

test('saves changes in the file', async ({ page }) => {
  await reachEditor(page);
  await score(page).press('ArrowRight');
  await score(page).press('Delete');
  const file = await download(page, SAVE_FILE);
  await saved(page);
  await openApp(page);
  await page
    .getByLabel('Open saved music')
    .setInputFiles({ name: file.name, mimeType: 'application/octet-stream', buffer: file.bytes });
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
  await toArrange(page);
  await expect(changes(page)).toHaveText('1 change');
});

test('plays from the selected note with the original recording', async ({ page }) => {
  await reachEditor(page);
  await score(page).focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
  await openSetting(page, 'Sound');
  await page.getByRole('radio', { name: 'Original mix' }).check({ force: true });
  await close(page);
  await expect(page.getByText('From this note')).toBeVisible();
  await button(page, 'Play').click();
  await expect(button(page, 'Pause')).toBeVisible();
  await expect(page.getByTestId('measure')).toContainText('Bar 2');
  await expect(page.locator('[data-current]').first()).toBeVisible();
  // Playback moves on from the note, which stays selected.
  await expect(page.locator('[data-selected]:not([data-current])')).toHaveCount(1);
});

test('shows a volume only for the sounds that are heard', async ({ page }) => {
  await reachEditor(page);
  const metronome = page.getByRole('slider', { name: 'Metronome volume' });
  await openSetting(page, 'Sound');
  await expect(metronome).toBeVisible();
  await page.getByRole('switch', { name: 'Metronome' }).click();
  await expect(metronome).toHaveCount(0);
  await expect(page.getByRole('slider', { name: 'Violin volume' })).toBeVisible();
});

test('works by touch', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Needs a touch screen');
  await reachPractice(page);
  await page.getByRole('link', { name: 'Arrange' }).tap();
  await page.locator('.vf-note').first().waitFor();
  const { x, y } = await note(page, 2);
  await page.touchscreen.tap(x, y);
  await shows(page, 'B4');
  await panel(page).getByRole('button', { name: 'Higher' }).tap();
  await shows(page, 'C5');
});

test('shows every empty measure, so notes can be added there', async ({ page }) => {
  await reachEditor(page);
  await score(page).focus();
  // Empties bars 5 and 6, which a printed score would join into one long rest.
  for (let i = 0; i < 17; i++) await page.keyboard.press('ArrowRight');
  await shows(page, 'Bar 5, beat 1');
  for (const measure of [5, 6]) {
    await pressTool(page, 'Semibreve');
    await score(page).press('Delete');
    await shows(page, `Semibreve restBar ${measure}, beat 1`);
    await expect(page.locator('[data-selected]')).toHaveCount(1);
    await score(page).press('ArrowRight');
  }
  await score(page).press('ArrowLeft');
  await shows(page, 'Bar 5');
  await expect(page.locator('[data-selected]')).toHaveCount(1);
  await openPanel(page, 'Add');
  // The music is drawn again as the panel opens, so the place is read once it is there.
  let place: { x: number; y: number; width: number } | null = null;
  await expect.poll(async () => (place = await page.locator('[data-selected] .vf-note').boundingBox())).not.toBeNull();
  await chooseMode(page, 'Note');
  await page.mouse.click(place!.x + place!.width / 2, place!.y);
  await chooseMode(page, 'Select');
  await shows(page, 'CrotchetBar 5');
});

test('adds repeats, endings and jumps, which reach the exports', async ({ page }) => {
  await reachEditor(page);
  await score(page).press('ArrowRight');
  await pressTool(page, 'Start repeat');
  await pressTool(page, 'Sign (segno)');
  await expect(page.getByRole('button', { name: 'Adjust backing track' })).toBeHidden();
  const toNextMeasure = async (notes: number) => {
    await score(page).focus();
    for (let i = 0; i < notes; i++) await page.keyboard.press('ArrowRight');
  };
  await toNextMeasure(4);
  await pressTool(page, 'First ending');
  await pressTool(page, 'End repeat');
  await toNextMeasure(4);
  await pressTool(page, 'Second ending');
  await pressTool(page, 'Double bar');
  await pressTool(page, 'D.S., back to the sign');
  await page.getByRole('button', { name: 'D.S. al Fine then play to Fine' }).click();
  await toNextMeasure(5);
  await pressTool(page, 'Fine, the end after going back');
  await pressTool(page, 'Coda');
  for (const words of ['D.S. al Fine', 'Fine']) {
    await expect(page.getByTestId('score-view').getByText(words, { exact: true })).toBeVisible();
  }
  await expect(changes(page)).toHaveText('9 changes');
  await saved(page);
  await page.reload();
  await expect(changes(page)).toHaveText('9 changes');
  await page.locator('.vf-note').first().waitFor();
  const xml = (await exported(page, 'For other music apps MusicXML')).bytes.toString();
  for (const part of ['direction="forward"', 'direction="backward"', '<ending number="2"', '<segno/>', '<coda/>'])
    expect(xml).toContain(part);
  expect((await exported(page, 'To print PDF')).bytes.length).toBeGreaterThan(5000);
});

test('rearranges the backing track to follow a repeat', async ({ page }) => {
  await reachEditor(page);
  await expect(page.getByTestId('playback-time')).toHaveText(/of 0:12$/);
  await score(page).press('ArrowRight');
  await pressTool(page, 'End repeat');
  await button(page, 'Adjust backing track').click();
  // The whole time is shown while nothing is selected.
  await score(page).press('Escape');
  // The first measure is two seconds long and is now heard twice.
  await expect(page.getByTestId('playback-time')).toHaveText(/of 0:14$/);
  await page.getByRole('slider', { name: 'Position' }).fill('3');
  await expect(page.getByTestId('measure')).toContainText('Bar 1 of 6 · Beat 3');

  const seconds = async () => ((await exported(page, 'Backing WAV')).bytes.length - 44) / 4 / 44100;
  expect(await seconds()).toBeCloseTo(14, 0);
  await page.reload();
  await toPractice(page);
  await openSetting(page, 'Sound');
  await page.getByRole('switch', { name: 'Match the score' }).click();
  await expect(page.getByTestId('playback-time')).toHaveText(/of 0:12$/);
});

test('keeps the selection when the window changes size', async ({ page }) => {
  await reachEditor(page);
  await score(page).press('ArrowRight');
  const { width, height } = page.viewportSize()!;
  for (const size of [
    { width, height: height + 500 },
    { width: width - 60, height },
  ]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(300);
    await shows(page, 'CrotchetBar 1, beat 1');
    await expect(page.locator('[data-selected]')).toHaveCount(1);
  }
});

test('shows one panel at a time where there is no room for two', async ({ page }) => {
  await reachEditor(page);
  const isOpen = async () => [
    await page.getByRole('button', { name: 'Collapse Add' }).isVisible(),
    await page.getByRole('button', { name: 'Collapse Selected note' }).isVisible(),
  ];
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPanel(page, 'Selected note');
  await openPanel(page, 'Add');
  await expect.poll(isOpen).toEqual([true, true]);
  await page.setViewportSize({ width: 834, height: 1112 });
  // Where there is room for one, Add closes first, as the window narrows.
  await expect.poll(isOpen).toEqual([false, true]);
  await openPanel(page, 'Selected note');
  await openPanel(page, 'Add');
  await expect.poll(isOpen).toEqual([true, false]);
  await openPanel(page, 'Selected note');
  await expect.poll(isOpen).toEqual([false, true]);
  await page.getByRole('button', { name: 'Collapse Selected note' }).click();
  await expect.poll(isOpen).toEqual([false, false]);
});

test('lists what each change did, and goes to one of them', async ({ page }) => {
  await reachEditor(page);
  await score(page).press('ArrowRight');
  await score(page).press('ArrowUp');
  for (let i = 0; i < 5; i++) await score(page).press('ArrowRight');
  await pressTool(page, 'f, Loud');
  await score(page).press('Delete');
  await openChanges(page);
  const lines = page.getByRole('listitem').filter({ has: page.getByRole('button', { name: /^Show/ }) });
  await expect(lines).toHaveText([/^G4 became a rest, bar 2/, /^Loud added, bar 2/, /^G4 became A4, bar 1/]);
  await page.getByRole('button', { name: 'Show: G4 became A4, bar 1' }).click();
  await shows(page, 'ACrotchetBar 1, beat 1');
  // The list is still right after the song is opened again.
  await saved(page);
  await page.reload();
  await openChanges(page);
  await expect(lines).toHaveCount(3);
});

test('makes a triplet, and writes notes over the rests', async ({ page }) => {
  await reachEditor(page);
  await score(page).press('ArrowRight');
  await pressTool(page, 'Triplet: 3 in the time of 2');
  await expect(page.locator('.vf-tuplet, .vf-tupletbracket').first()).toBeAttached();
  await shows(page, 'in a triplet');
  for (let i = 0; i < 2; i++) {
    await score(page).press('ArrowRight');
    await shows(page, 'Quaver rest');
    await chooseMode(page, 'Note');
    await score(page).press('Enter');
    await score(page).press('Escape');
  }
  await shows(page, 'Quaver');
  await expect(changes(page)).toHaveText('3 changes');
  expect((await exported(page, 'For other music apps MusicXML')).bytes.toString()).toContain('<tuplet');
});

test('has speed and repeat while editing too', async ({ page }) => {
  await reachEditor(page);
  await openSetting(page, 'Speed');
  await page.getByRole('button', { name: 'Slower' }).click();
  await close(page);
  await openSetting(page, 'Repeat');
  await page.getByRole('radio', { name: 'Section' }).check({ force: true });
  await close(page);
  await expect(page.getByTestId('section-mark').first()).toBeAttached();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Repeat, 1 to 4' })).toBeVisible();
  await expect(page.locator('[data-current]').first()).toBeVisible();
  // The speed belongs to the song, so Practice has it as well.
  await toPractice(page);
  await expect(page.getByRole('button', { name: 'Speed, Moderato, 119' })).toBeVisible();
});

test('switches finger numbers off from the end of the Selected note panel, as in practice', async ({ page }) => {
  await reachEditor(page);
  await openPanel(page, 'Selected note');
  const panel = page.getByRole('complementary', { name: 'Selected note' });
  await expect(panel.getByRole('heading', { level: 3, name: 'Show' })).toBeVisible();
  await expect(panel.getByRole('switch', { name: 'Follow the notes' })).toHaveCount(0);
  const numbers = page
    .getByTestId('score-view')
    .locator('text')
    .filter({ hasText: /^[0-4]$/ });
  await panel.getByRole('radio', { name: 'On every note' }).check({ force: true });
  await expect.poll(() => numbers.count()).toBeGreaterThan(5);
  await panel.getByRole('switch', { name: 'Finger numbers' }).click();
  await expect.poll(() => numbers.count()).toBeLessThan(5);
});
