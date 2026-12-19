import { note, panel } from './editor';
import { chooseFile, openApp, openForSheet, practise, toArrange } from './helpers';
import { expect, test } from './test';

const heading = (page: import('@playwright/test').Page, name: string) =>
  page.getByRole('heading', { level: 2, name, exact: true });

test('shows each movement of a MusicXML file under its heading, the second on a new line', async ({ page }) => {
  await openApp(page);
  await chooseFile(page, 'movements.musicxml');
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Sonatina' })).toBeVisible();
  await expect(heading(page, 'I. Allegro')).toBeVisible();
  await expect(heading(page, 'II. Andante')).toBeVisible();
  const first = (await heading(page, 'I. Allegro').boundingBox())!.y;
  const second = (await heading(page, 'II. Andante').boundingBox())!.y;
  expect(second).toBeGreaterThan(first + 40);
});

test('shows the headings in Arrange too', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones cannot change notes');
  await openApp(page);
  await chooseFile(page, 'movements.musicxml');
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Sonatina' })).toBeVisible();
  await toArrange(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Arrange Sonatina' })).toBeVisible();
  await expect(heading(page, 'I. Allegro')).toBeVisible();
  await expect(heading(page, 'II. Andante')).toBeVisible();
});

test('renames, starts and joins movements in Arrange', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones cannot change notes');
  await openApp(page);
  await chooseFile(page, 'movements.musicxml');
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Sonatina' })).toBeVisible();
  await toArrange(page);
  await heading(page, 'II. Andante').getByRole('button').click();
  const name = panel(page).getByRole('textbox', { name: 'Name' });
  await expect(name).toBeFocused();
  await expect(name).toHaveValue('II. Andante');
  await name.fill('II. Adagio');
  await name.press('Enter');
  await expect(heading(page, 'II. Adagio')).toBeVisible();

  const { x, y } = await note(page, 4);
  await page.mouse.click(x, y);
  await panel(page).getByRole('button', { name: 'Start a movement here' }).click();
  await panel(page).getByRole('textbox', { name: 'Name' }).fill('Intermezzo');
  await panel(page).getByRole('textbox', { name: 'Name' }).press('Enter');
  await expect(heading(page, 'Intermezzo')).toBeVisible();

  await panel(page).getByRole('button', { name: 'Join to the one before' }).click();
  await expect(heading(page, 'Intermezzo')).toHaveCount(0);
  await expect(heading(page, 'II. Adagio')).toBeVisible();
});

test('goes to another movement from the playback bar, More on phones, and Page Up and Page Down', async ({
  page,
  isMobile,
}) => {
  await openApp(page);
  await chooseFile(page, 'movements.musicxml');
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Sonatina' })).toBeVisible();
  await page.getByRole('slider', { name: 'Position' }).waitFor();
  if (isMobile) {
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: /^Movement/ }).click();
  } else await page.getByRole('button', { name: /^Movement, I\. Allegro/ }).click();
  await page.getByRole('radio', { name: /II\. Andante/ }).click();
  await expect(page.getByText(/^Bar 5 of 8/)).toBeVisible();
  await expect(heading(page, 'II. Andante')).toBeInViewport();
  await page.keyboard.press('PageUp');
  await expect(page.getByText(/^Bar 1 of 8/)).toBeVisible();
  await page.keyboard.press('PageDown');
  await expect(page.getByText(/^Bar 5 of 8/)).toBeVisible();
});

test('selects the first note of the next movement with Page Down in Arrange', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones cannot change notes');
  await openApp(page);
  await chooseFile(page, 'movements.musicxml');
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Sonatina' })).toBeVisible();
  await toArrange(page);
  await expect(heading(page, 'II. Andante')).toBeVisible();
  await page.keyboard.press('PageDown');
  await expect(panel(page).getByRole('textbox', { name: 'Name' })).toHaveValue('II. Andante');
  await expect(page.getByRole('button', { name: /^Movement, II\. Andante/ })).toBeVisible();
});

test('changes the key of one movement in Compose', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones cannot compose');
  await openApp(page);
  await chooseFile(page, 'movements.musicxml');
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Sonatina' })).toBeVisible();
  await page.getByRole('link', { name: 'Compose' }).click();
  await heading(page, 'II. Andante').getByRole('button').click();
  await page.getByRole('button', { name: 'Key, G major' }).click();
  await expect(page.getByText('Key of II. Andante')).toBeVisible();
  await page.getByRole('radio', { name: /^D major/ }).click();
  await expect(page.getByRole('button', { name: 'Key, D major' })).toBeVisible();
  // The first movement keeps its key.
  await heading(page, 'I. Allegro').getByRole('button').click();
  await expect(page.getByRole('button', { name: 'Key, D minor' })).toBeVisible();
});

test('has no movement menu for a piece without movements', async ({ page }) => {
  await openApp(page);
  await chooseFile(page, 'ode-to-joy.musicxml');
  await page.getByRole('slider', { name: 'Position' }).waitFor();
  await expect(page.getByRole('button', { name: /^Movement/ })).toHaveCount(0);
});

test.describe('from a PDF', () => {
  test.use({ practisesWhenReady: false });

  test('reads the movements, and fills in the name and composer printed above the music', async ({ page }) => {
    await openForSheet(page, 'movements');
    await chooseFile(page, 'two-pages.pdf');
    await expect(page.getByLabel('Song name')).toHaveValue('Sonatina');
    await expect(page.getByLabel('By')).toHaveValue('Anon.');
    await practise(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Practice Sonatina' })).toBeVisible();
    await expect(heading(page, 'I. Allegro')).toBeVisible();
    await expect(heading(page, 'II. Andante')).toBeVisible();
  });

  test('keeps a name typed while the PDF is read', async ({ page }) => {
    await openForSheet(page, 'movements');
    await chooseFile(page, 'two-pages.pdf');
    const name = page.getByLabel('Song name');
    await name.fill('My sonatina');
    await expect(page.getByLabel('By')).toHaveValue('Anon.');
    await expect(name).toHaveValue('My sonatina');
    await practise(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Practice My sonatina' })).toBeVisible();
  });
});

test.describe('from pictures', () => {
  test.use({ practisesWhenReady: false });

  test('reads the headings, the name and the composer above the music with text recognition', async ({ page }) => {
    await openForSheet(page, 'scanned-movements');
    await chooseFile(page, 'page-1.png');
    await expect(page.getByLabel('Song name')).toHaveValue('Sonatina', { timeout: 30_000 });
    await expect(page.getByLabel('By')).toHaveValue('Anon.');
    await practise(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Practice Sonatina' })).toBeVisible();
    await expect(heading(page, 'Allegro')).toBeVisible();
    await expect(heading(page, 'Andante')).toBeVisible();
  });
});
