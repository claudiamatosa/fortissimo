import { readFileSync } from 'node:fs';
import { note, panel } from './editor';
import { chooseFile, exported, fixture, newSong, openApp, openForSheet, practise, saved, toArrange } from './helpers';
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

test('plays each movement at a speed of its own, which changes without stopping and is kept', async ({ page }) => {
  await openApp(page);
  await chooseFile(page, 'movements.musicxml');
  await expect(page.getByRole('button', { name: 'Speed, Allegro, 132' })).toBeVisible();
  await page.getByRole('slider', { name: 'Position' }).waitFor();
  await page.keyboard.press('PageDown');
  await page.getByRole('button', { name: 'Speed, Andante, 88' }).click();
  await expect(page.getByText('Speed of II. Andante')).toBeVisible();
  await page.getByRole('radio', { name: /Adagio/ }).click();
  await expect(page.getByRole('button', { name: 'Speed, Adagio, 70' })).toBeVisible();
  await page.keyboard.press('Escape');
  // The first movement keeps its speed.
  await page.keyboard.press('PageUp');
  await expect(page.getByRole('button', { name: 'Speed, Allegro, 132' })).toBeVisible();

  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await page.keyboard.press('-');
  await expect(page.getByRole('button', { name: 'Speed, Allegro, 131' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();

  await saved(page);
  await page.reload();
  await page.getByRole('slider', { name: 'Position' }).waitFor();
  await page.keyboard.press('PageDown');
  await expect(page.getByRole('button', { name: 'Speed, Adagio, 70' })).toBeVisible();
});

test('changes the speed of one movement in Compose', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones cannot compose');
  await openApp(page);
  await chooseFile(page, 'movements.musicxml');
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Sonatina' })).toBeVisible();
  await page.getByRole('link', { name: 'Compose' }).click();
  await heading(page, 'II. Andante').getByRole('button').click();
  await page.getByRole('button', { name: 'Speed, Andante, 88' }).click();
  await expect(page.getByText('Speed of II. Andante')).toBeVisible();
  await page.getByRole('radio', { name: /Adagio/ }).click();
  await expect(page.getByRole('button', { name: 'Speed, Adagio, 70' })).toBeVisible();
  await page.keyboard.press('Escape');
  await heading(page, 'I. Allegro').getByRole('button').click();
  await expect(page.getByRole('button', { name: 'Speed, Allegro, 132' })).toBeVisible();
});

/** 236 bars, which last nearly ten minutes at the usual speed and longer as an Adagio. */
const longAdagio = () => {
  const words = (title: string) =>
    `<direction placement="above"><direction-type><words font-size="14">${title}</words></direction-type></direction>`;
  const bars = Array.from({ length: 236 }, (_, i) => {
    const start =
      i === 0
        ? '<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>'
        : '';
    const title = i === 0 ? words('I. Adagio') : i === 200 ? words('II. Allegro') : '';
    const end = i === 199 ? '<barline location="right"><bar-style>light-heavy</bar-style></barline>' : '';
    const note = '<note><pitch><step>A</step><octave>4</octave></pitch><duration>4</duration><type>whole</type></note>';
    return `<measure number="${i + 1}">${start}${title}${note}${end}</measure>`;
  });
  return {
    name: 'long.musicxml',
    mimeType: 'application/xml',
    buffer: Buffer.from(
      `<score-partwise version="4.0"><work><work-title>Long</work-title></work><part-list><score-part id="P1"><part-name>Violin</part-name></score-part></part-list><part id="P1">${bars.join('')}</part></score-partwise>`,
    ),
  };
};

test('keeps the speeds of a piece that slow movements make longer than ten minutes, also in a file', async ({
  page,
}) => {
  await openApp(page);
  await page.getByLabel('Choose a file').setInputFiles(longAdagio());
  await expect(page.getByRole('button', { name: 'Speed, Adagio, 70' })).toBeVisible();
  const { bytes } = await exported(page, 'Save file .fortissimo');
  await openApp(page);
  await page
    .getByLabel('Choose a file')
    .setInputFiles({ name: 'long.fortissimo', mimeType: 'application/octet-stream', buffer: bytes });
  await expect(page.getByRole('button', { name: 'Speed, Adagio, 70' })).toBeVisible();
  await page.getByRole('slider', { name: 'Position' }).waitFor();
  await page.keyboard.press('PageDown');
  await expect(page.getByRole('button', { name: 'Speed, Allegro, 132' })).toBeVisible();
});

test('gives a movement of a song that is written here a speed of its own', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones cannot compose');
  await newSong(page);
  await page.keyboard.type('fgabfgab');
  await page.keyboard.press('Escape');
  const { x, y } = await note(page, 4);
  await page.mouse.click(x, y);
  await panel(page).getByRole('button', { name: 'Start a movement here' }).click();
  await page.getByRole('button', { name: 'Speed, Andante, 84' }).click();
  await page.getByRole('radio', { name: /^Allegro/ }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Speed, Allegro, 132' })).toBeVisible();
  const xml = (await exported(page, 'For other music apps MusicXML')).bytes.toString();
  expect(xml.match(/<per-minute>\d+/g)).toEqual(['<per-minute>84', '<per-minute>132']);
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

/** How far the highest thing drawn under each heading is from the words of the heading, in pixels. */
const spaceUnderHeadings = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const drawn = [...document.querySelectorAll('[data-testid="score-view"] svg :is(path, text, rect)')].map((e) =>
      e.getBoundingClientRect(),
    );
    return [...document.querySelectorAll('h2[data-movement]')].map((heading) => {
      const range = document.createRange();
      range.selectNodeContents(heading);
      const words = range.getBoundingClientRect();
      const middle = words.top + words.height / 2;
      const under = drawn.filter((d) => d.width && d.right > words.left && d.left < words.right && d.bottom > middle);
      return Math.min(...under.map((d) => d.top)) - words.bottom;
    });
  });

/** The movements of the fixture an octave higher, with a first title that wraps on phones. */
const highMovements = () => ({
  name: 'movements.musicxml',
  mimeType: 'application/xml',
  buffer: Buffer.from(
    readFileSync(fixture('movements.musicxml'), 'utf8')
      .replaceAll(/<octave>[45]<\/octave>/g, '<octave>6</octave>')
      .replace('I. Allegro', 'I. Allegro moderato ma non troppo e cantabile'),
  ),
});

test('keeps headings clear of high notes, also where they wrap', async ({ page }) => {
  await openApp(page);
  await page.getByLabel('Choose a file').setInputFiles(highMovements());
  await expect(heading(page, 'II. Andante')).toBeVisible();
  for (const space of await spaceUnderHeadings(page)) expect(space).toBeGreaterThan(4);
});

test('keeps headings clear of high notes in Arrange at every size', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones cannot change notes');
  await openApp(page);
  await page.getByLabel('Choose a file').setInputFiles(highMovements());
  await expect(heading(page, 'II. Andante')).toBeVisible();
  await toArrange(page);
  for (const size of ['75%', '100%', '175%']) {
    await page.getByRole('button', { name: /^Size, / }).click();
    await page.getByRole('radio', { name: size, exact: true }).click();
    await expect(page.getByRole('button', { name: `Size, ${size}` })).toBeVisible();
    await expect.poll(async () => Math.min(...(await spaceUnderHeadings(page))), { message: size }).toBeGreaterThan(4);
  }
});

test('prints the titles of movements, and none of the words that hold space under them', async ({ page }) => {
  await openApp(page);
  await chooseFile(page, 'movements.musicxml');
  await expect(heading(page, 'II. Andante')).toBeVisible();
  const text = (await exported(page, 'To print PDF')).bytes.toString('latin1');
  expect(text).toContain('(II. Andante)');
  expect(text).not.toContain('fortissimo-space');
});
