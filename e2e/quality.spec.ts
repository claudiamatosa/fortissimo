import AxeBuilder from '@axe-core/playwright';
import { chooseMode, openChanges, pressTool, shows } from './editor';
import {
  chooseFile,
  download,
  IPHONE,
  newSong,
  offerInstall,
  openApp,
  openForSheet,
  openMusic,
  openSetting,
  openShow,
  openWithoutGpu,
  reachEditor,
  reachPractice,
  reachSheet,
  reachTwoSongs,
  SAVE_FILE,
  saveAllMusic,
  toArrange,
  toPractice,
  toSongs,
  turnOnMusicText,
  withSong,
} from './helpers';
import { singInto } from './microphone';
import { startServer } from './server';
import { expect, type Page, test } from './test';

/** Off by default in axe, even when asked for WCAG's highest level. */
const STRICTEST = { 'color-contrast-enhanced': { enabled: true }, 'identical-links-same-purpose': { enabled: true } };

const chooseFirstNote = async (page: Page) => {
  await reachEditor(page);
  await page.getByRole('application').press('ArrowRight');
};

const screens: Record<string, (page: Page) => Promise<unknown>> = {
  import: async (page) => {
    await openApp(page);
    await page.getByRole('heading', { level: 1 }).waitFor();
  },
  processing: async (page) => {
    await openApp(page, 'slow');
    await chooseFile(page);
    await page.getByRole('progressbar').waitFor();
  },
  'slow browser': async (page) => {
    await openWithoutGpu(page);
    await chooseFile(page);
    await page.getByRole('button', { name: 'Make it anyway' }).waitFor();
  },
  'reading sheet music': async (page) => {
    await openForSheet(page, 'slow');
    await chooseFile(page, 'two-pages.pdf');
    await page.getByRole('progressbar').waitFor();
  },
  'hard to read': async (page) => {
    await openForSheet(page, 'hard');
    await chooseFile(page, 'two-pages.pdf');
    await page.getByRole('button', { name: 'Read it anyway' }).waitFor();
  },
  'no music found': async (page) => {
    await openForSheet(page, 'no-music');
    await chooseFile(page, 'two-pages.pdf');
    await page.getByRole('alert').waitFor();
  },
  error: async (page) => {
    await openApp(page, 'no-melody');
    await chooseFile(page);
    await page.getByRole('alert').waitFor();
  },
  'details of sheet music': async (page) => {
    // Waits here, rather than going on to Practice as the other screens do.
    await page.removeLocatorHandler(page.getByRole('button', { name: 'Let’s practise!' }));
    await openApp(page);
    await chooseFile(page, 'ode-to-joy.musicxml');
    await page.getByText('Ready when you are').waitFor();
  },
  'score ready to practise': async (page) => {
    await page.removeLocatorHandler(page.getByRole('button', { name: 'Let’s practise!' }));
    await openApp(page);
    await chooseFile(page);
    await page.getByText('Ready when you are').waitFor();
  },
  'sheet music': (page) => reachSheet(page),
  'no piano part': (page) => reachSheet(page, 'violin-only.musicxml'),
  movements: async (page) => {
    await reachSheet(page, 'movements.musicxml', 'Sonatina');
    await page.getByRole('heading', { level: 2, name: 'II. Andante' }).waitFor();
  },
  'movement menu': async (page) => {
    await screens.movements(page);
    const menu = page.getByRole('button', { name: /^Movement, / });
    if (await menu.isVisible()) return menu.click();
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: /^Movement/ }).click();
    await page.getByRole('radio', { name: /II\. Andante/ }).waitFor();
  },
  'speed of a movement': async (page) => {
    await screens.movements(page);
    await page.getByRole('button', { name: /^Speed, / }).click();
    await page.getByText('Speed of I. Allegro').waitFor();
  },
  'naming a movement': async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await screens.movements(page);
    await page.getByRole('link', { name: 'Arrange' }).click();
    await page.getByRole('heading', { level: 2, name: 'II. Andante' }).getByRole('button').click();
    await page.getByRole('textbox', { name: 'Name' }).waitFor();
  },
  'key of a movement': async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await screens.movements(page);
    await page.getByRole('link', { name: 'Compose' }).click();
    await page.getByRole('heading', { level: 2, name: 'II. Andante' }).getByRole('button').click();
    await page.getByRole('button', { name: /^Key, / }).click();
    await page.getByText('Key of II. Andante').waitFor();
  },
  'music as text': async (page) => {
    await reachSheet(page);
    await turnOnMusicText(page);
    await page.getByRole('heading', { level: 3, name: 'Bar 1', exact: true }).waitFor();
  },
  'metronome practice': async (page) => {
    await reachSheet(page);
    await toPractice(page);
    await page.getByRole('heading', { level: 1, name: 'Practice Ode to Joy' }).waitFor();
  },
  'no music': async (page) => {
    await openApp(page);
    await chooseFile(page, 'no-notes.musicxml');
    await page.getByRole('alert').waitFor();
  },
  practice: reachPractice,
  'all of a long name': async (page) => {
    await screens.songs(page);
    await withSong(page, 'northbound', 'Edit details');
    await page.getByLabel('Song name').fill('Twenty-Four Progressive Lessons for the Violin, Opus 35, first to last');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('rowheader', { name: 'Twenty-Four' }).getByRole('link').press('Enter');
    await page.getByRole('heading', { level: 1 }).getByRole('button').press('Enter');
    await page.getByTestId('whole-text').waitFor();
  },
  'full screen': async (page) => {
    await reachPractice(page);
    await page.getByRole('button', { name: 'Full screen', exact: true }).click();
    await page.getByRole('button', { name: 'Close full screen' }).waitFor();
    await page.locator('.vf-note').first().waitFor();
  },
  'repeating a section': async (page) => {
    await reachPractice(page);
    await openSetting(page, 'Repeat');
    await page.getByRole('radio', { name: 'Section' }).check({ force: true });
    await page.getByRole('button', { name: 'End one bar later' }).waitFor();
  },
  songs: async (page) => {
    await reachPractice(page);
    await toSongs(page);
  },
  'filtering songs': async (page) => {
    await screens.songs(page);
    await page.getByRole('button', { name: 'Filters' }).click();
  },
  'menu for a song': async (page) => {
    await screens.songs(page);
    await page.getByRole('button', { name: 'More for northbound' }).click();
  },
  settings: async (page) => {
    await screens.songs(page);
    await page.getByRole('button', { name: 'Settings' }).click();
  },
  'install suggestion': async (page) => {
    await screens.songs(page);
    await offerInstall(page, 'accepted');
    await page.getByText('fortissimo works as an app too').waitFor();
  },
  'install steps': async (page) => {
    await page.context().addInitScript((userAgent) => {
      Object.defineProperty(navigator, 'userAgent', { value: userAgent });
    }, IPHONE);
    await screens.songs(page);
    await page.getByRole('button', { name: 'Install fortissimo' }).click();
    await page.getByRole('dialog', { name: 'Adding fortissimo to your Home Screen' }).waitFor();
  },
  'settings with install': async (page) => {
    await screens.songs(page);
    await offerInstall(page, 'accepted');
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('heading', { name: 'Install', exact: true }).waitFor();
  },
  'settings with a server': async (page) => {
    await screens['adding music with a server'](page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByText('Connected. New scores will be made on').waitFor();
  },
  'settings with an address that isn’t one': async (page) => {
    await screens.songs(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('radio', { name: 'A server' }).check({ force: true });
    await page.getByRole('button', { name: 'Connect', exact: true }).click();
    await page.getByText('This doesn’t look like the address of a server.').waitFor();
  },
  'adding music with a server': async (page) => {
    const { origin } = new URL(test.info().project.use.baseURL!);
    const server = await startServer({ origin, holds: 'queue' });
    page.once('close', () => void server.stop());
    await openApp(page);
    await page.evaluate((address) => {
      localStorage.setItem('server', JSON.stringify({ on: true, address }));
      // As if it had been changed in another tab.
      window.dispatchEvent(new Event('storage'));
    }, server.address);
    await page.getByText(`New scores are made on ${server.host}.`).waitFor({ state: 'attached' });
  },
  'waiting for a server': async (page) => {
    await screens['adding music with a server'](page);
    await chooseFile(page);
    await page.getByText('Number 2 in the queue').waitFor();
  },
  'deleting a song': async (page) => {
    await screens.songs(page);
    await withSong(page, 'northbound', 'Delete');
  },
  'renaming a song': async (page) => {
    await screens.songs(page);
    await withSong(page, 'northbound', 'Edit details');
  },
  'no songs': async (page) => {
    await page.goto('/?engine=ok');
    await page.getByRole('heading', { name: 'Shall we practise?' }).waitFor();
  },
  'a piece that is ready to play': async (page) => {
    await screens['no songs'](page);
    await page.getByRole('button', { name: /Ode to Joy/ }).click();
    await page.getByTestId('piece-credit').waitFor();
    await page.locator('.vf-note').first().waitFor();
  },
  'a piece that a change has added to the songs': async (page) => {
    await screens['a piece that is ready to play'](page);
    await page.keyboard.press('-');
    await page.getByRole('button', { name: 'Got it' }).waitFor();
  },
  'adding music with a piece missing': async (page) => {
    await screens['a piece that is ready to play'](page);
    await page.getByRole('status').getByRole('button', { name: 'Add to your music' }).click();
    await openApp(page);
    await page.getByRole('region', { name: 'Or start with a piece that’s ready to play' }).waitFor();
  },
  'your music in a walkthrough': async (page) => {
    await screens['a stop of a walkthrough'](page);
    await page.getByRole('dialog').getByRole('button', { name: 'Next', exact: true }).click();
    await page.locator('[data-song]').first().waitFor({ state: 'attached' });
  },
  'songs without a copy': async (page) => {
    await screens.songs(page);
    await page.clock.setSystemTime(Date.now() + 8 * 86_400_000);
    await page.reload();
    await page.getByRole('status').getByRole('button', { name: 'Save music' }).waitFor();
  },
  'choosing songs to save': async (page) => {
    await screens['songs without a copy'](page);
    await page.getByRole('status').getByRole('button', { name: 'Save music' }).click();
    await page.getByRole('dialog').waitFor();
  },
  'adding music from a file': async (page) => {
    await reachTwoSongs(page);
    const file = await saveAllMusic(page);
    await withSong(page, 'northbound', 'Edit details');
    await page.getByLabel('Song name').fill('Southbound');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await (await openMusic(page, file)).waitFor();
  },
  'reminder to save a copy': async (page) => {
    if (test.info().project.name === 'phone') return screens.practice(page);
    await reachEditor(page);
    await page.getByRole('application').press('ArrowRight');
    await page.getByRole('application').press('ArrowUp');
    await toPractice(page);
    await page.getByRole('button', { name: 'Not now' }).waitFor();
  },
  'song opened from a file': async (page) => {
    await reachPractice(page);
    const file = await download(page, SAVE_FILE);
    await page.goto('/?engine=ok#/add');
    await page
      .getByLabel('Open saved music')
      .setInputFiles({ name: file.name, mimeType: 'application/octet-stream', buffer: file.bytes });
    await page.getByRole('button', { name: 'Got it' }).waitFor();
  },
  'missing song': async (page) => {
    await page.goto('/?engine=ok#/songs/missing/practice');
    await page.getByRole('alert').waitFor();
  },
  speed: async (page) => {
    await reachPractice(page);
    await openSetting(page, 'Speed');
  },
  sound: async (page) => {
    await reachPractice(page);
    await openSetting(page, 'Sound');
  },
  export: async (page) => {
    await reachPractice(page);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
  },
  printing: async (page) => {
    await screens.export(page);
    await page.getByRole('button', { name: 'To print PDF' }).click();
    await page.getByRole('dialog').waitFor();
  },
  writing: async (page) => {
    await reachSheet(page);
    await toPractice(page);
    const pencil = page.getByRole('button', { name: /^Pencil( ?Write on the music)?$/ });
    if (!(await pencil.isVisible())) await page.getByRole('button', { name: 'More', exact: true }).click();
    await pencil.click();
    await page.getByRole('application').press('ArrowRight');
    await page.getByRole('application').press('Enter');
    await page.getByRole('textbox', { name: 'Words to write' }).fill('light bow here');
  },
  'rubbing out': async (page) => {
    await screens.writing(page);
    await page.getByRole('textbox', { name: 'Words to write' }).press('Enter');
    await page.getByRole('button', { name: 'Erase', exact: true }).click();
    await page.getByRole('application').press('ArrowRight');
  },
  composing: async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await newSong(page);
    await page.keyboard.type('cde');
  },
  'before recording': async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await newSong(page);
    await page.getByRole('button', { name: 'Record', exact: true }).click();
  },
  recording: async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await singInto(page, [62, 64, 66, 67]);
    await screens['before recording'](page);
    await page.getByRole('button', { name: 'Use the microphone' }).click();
    await page.getByText('Recording', { exact: true }).waitFor();
  },
  'after recording': async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await screens.recording(page);
    await page.getByText('Bar 2', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Stop recording' }).click();
    await page.getByText('4 notes written.').waitFor();
  },
  'hearing a recording': async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await screens['after recording'](page);
    await page.getByTestId('voice-line').waitFor();
    await page.getByRole('button', { name: 'Sound, Voice + metronome' }).click();
  },
  endings: async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await newSong(page);
    await page.keyboard.type('cdefga');
    await page.keyboard.press('Escape');
    await page.keyboard.press('t');
    await page.keyboard.type('e');
    await page.getByRole('button', { name: 'Rename' }).waitFor();
  },
  'two violins': async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await newSong(page);
    await page.keyboard.type('cdefga');
    await page.getByRole('button', { name: 'Add a second violin' }).click();
    await page.keyboard.type('ec');
    await page.getByRole('button', { name: 'Mute Violin 1' }).click();
    await page.getByRole('button', { name: 'Mute Violin 1', pressed: true }).waitFor();
  },
  'hearing the other violin': async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await screens['two violins'](page);
    await openSetting(page, 'Sound');
    await page.getByRole('switch', { name: 'Hear the other violin' }).waitFor();
  },
  'composing an imported song': async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await screens['metronome practice'](page);
    await page.getByRole('link', { name: 'Compose' }).click();
    await page.getByRole('heading', { level: 1, name: 'Compose Ode to Joy' }).waitFor();
  },
  'practising two violins': async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await screens['two violins'](page);
    await toPractice(page);
    await page.getByRole('heading', { level: 1, name: 'Practice New song' }).waitFor();
    await openShow(page);
    await page.getByRole('radio', { name: 'Both' }).waitFor();
  },
  'printing two violins': async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await screens['two violins'](page);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    await page.getByRole('button', { name: 'To print PDF' }).click();
    await page.getByRole('radio', { name: 'Both' }).waitFor();
  },
  ideas: async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await screens.endings(page);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.keyboard.press('ArrowRight');
    await page.getByRole('button', { name: /^Keep bars? / }).click();
    await page.getByRole('button', { name: /^Idea 1/ }).click();
    await page.getByRole('button', { name: /^Put in at/ }).waitFor();
  },
  'choosing a key': async (page) => {
    if (test.info().project.name === 'phone') return screens['no songs'](page);
    await newSong(page);
    await page.getByRole('button', { name: 'Key, C major' }).click();
  },
  repeats: async (page) => {
    await screens.editor(page);
    if (test.info().project.name === 'phone') return;
    await page.getByRole('button', { name: 'End repeat' }).click();
    await page.getByRole('button', { name: 'Adjust backing track' }).waitFor();
  },
  'adding a note': async (page) => {
    await screens.editor(page);
    if (test.info().project.name === 'phone') return;
    await chooseMode(page, 'Note');
    await page.getByRole('button', { name: 'Done' }).waitFor();
  },
  'resetting the score': async (page) => {
    await screens.editor(page);
    if (test.info().project.name === 'phone') return;
    await page.getByRole('application').press('Delete');
    await openChanges(page);
    await page.getByRole('button', { name: 'Reset score' }).click();
    await page.getByRole('dialog').waitFor();
  },
  changes: async (page) => {
    await screens.editor(page);
    if (test.info().project.name === 'phone') return;
    await page.getByRole('application').press('Delete');
    await openChanges(page);
  },
  'jumps and a slur': async (page) => {
    await screens.editor(page);
    if (test.info().project.name === 'phone') return;
    await pressTool(page, 'Slur');
    await shows(page, 'Slur ends on');
    await pressTool(page, 'D.C., back to the beginning');
  },
  'all shortcuts': async (page) => {
    await screens.practice(page);
    const button = page.getByRole('button', { name: 'All shortcuts' });
    // A touch screen has no keys.
    if (await button.isVisible()) await button.click();
  },
  'note in a triplet': async (page) => {
    await openApp(page);
    await chooseFile(page, 'exact-rhythm.musicxml');
    await page.getByRole('heading', { level: 1, name: 'Practice Triplet Waltz' }).waitFor();
    if (test.info().project.name === 'phone') return;
    await toArrange(page);
    await page.locator('.vf-note').first().waitFor();
    await page.getByRole('application').press('ArrowRight');
    await shows(page, 'Remove triplet');
  },
  'the walkthroughs to choose from': async (page) => {
    await openApp(page);
    await page.getByRole('button', { name: 'Walkthrough', exact: true }).click();
    await page.getByRole('button', { name: /For students/ }).waitFor();
  },
  'before a walkthrough': async (page) => {
    await page.goto('/?walkthrough=teacher');
    await page.getByRole('dialog', { name: 'For teachers' }).waitFor();
  },
  'a stop of a walkthrough': async (page) => {
    await page.goto('/?walkthrough=student');
    await page.getByRole('button', { name: 'Start' }).click();
    await page.getByRole('dialog', { name: 'Playing along' }).waitFor();
    await page.getByTestId('walkthrough-ring').waitFor();
  },
  editor: async (page) => {
    if (test.info().project.name !== 'phone') return chooseFirstNote(page);
    await reachPractice(page);
    await toArrange(page);
    await page.getByText('Arranging needs a bigger screen').waitFor();
  },
};

// Light and Dark follow the setting of the device, and each has its own colours to check.
for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} colours`, () => {
    test.use({ colorScheme: scheme });
    for (const [name, open] of Object.entries(screens)) {
      test(`${name} screen is accessible and fits the window`, async ({ page }) => {
        await open(page);
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
          .options({ rules: STRICTEST })
          .analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  });
}

test('header fits at every width', async ({ page }) => {
  await reachPractice(page);
  for (const width of [360, 412, 701, 768, 834, 1000, 1001, 1100, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const isCut = () =>
      page.evaluate(() => {
        const header = document.querySelector('header')!;
        const name = header.querySelector('h1')!.getBoundingClientRect();
        const modes = header.querySelector('nav')!.getBoundingClientRect();
        // A name with too little room is a button too, and isn't one of the actions.
        const buttons = [...header.querySelectorAll('button:not(h1 button)')].map((b) => b.getBoundingClientRect());
        const actions = Math.min(...buttons.filter(({ width }) => width > 0).map(({ left }) => left));
        // Phones have the modes under More.
        const overlaps = modes.width > 0 ? name.right > modes.left || modes.right > actions : name.right > actions;
        return document.documentElement.scrollWidth > innerWidth || overlaps || name.width < 40;
      });
    await expect.poll(isCut, { message: `${width} pixels wide` }).toBe(false);
  }
});

test('can be used with the keyboard alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have no keyboard');
  await reachPractice(page);
  await page.getByRole('button', { name: 'Play', exact: true }).focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeFocused();
});

test('everything a finger presses is big enough', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'Needs a touch screen');
  for (const name of ['import', 'editor', 'practice', 'full screen', 'repeating a section', 'songs']) {
    await screens[name](page);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('a, button, input[type=file] + label, input[type=radio] + span')]
        // In the list of songs, the whole row is the link.
        .map((element) => ({ element, target: (element.matches('a') && element.closest('[data-song]')) || element }))
        .map(({ element, target }) => ({ element, box: target.getBoundingClientRect() }))
        // Editor tools are 38 pixels on tablets, as drawn, so that five fit in a row.
        .map(({ element, box }) => ({ element, box, least: element.closest('fieldset') ? 38 : 44 }))
        .filter(
          ({ element, box, least }) =>
            box.width > 0 && element.getAttribute('href') !== '#content' && (box.width < least || box.height < least),
        )
        .map(({ element, box }) => `${element.ariaLabel ?? element.textContent} ${box.width}x${box.height}`),
    );
    expect(small, name).toEqual([]);
  }
});

test('moves focus to each new page, and never behind the playback bar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have no keyboard');
  await reachEditor(page);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page).toHaveTitle('Arrange northbound · fortissimo');
  await page.setViewportSize({ width: 1280, height: 600 });
  for (let i = 0; i < 45; i++) {
    await page.keyboard.press('Tab');
    const hidden = await page.evaluate(() => {
      const bar = document.querySelector('section[aria-label=Playback]')!;
      const focused = document.activeElement!;
      // What is below the bar can't be behind it.
      if (!document.querySelector('main')!.contains(focused)) return '';
      const box = focused.getBoundingClientRect();
      const isTall = box.height > innerHeight / 2;
      return !bar.contains(focused) && !isTall && box.height > 0 && box.bottom > bar.getBoundingClientRect().top + 1
        ? focused.outerHTML.slice(0, 120)
        : '';
    });
    expect(hidden).toBe('');
  }
});

test('text is never smaller than 15 pixels, and fits at every width', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones are never that wide');
  const sizes = () =>
    page.evaluate(() =>
      [
        ...document.querySelectorAll(
          'h1, main p, main a, main button, main label, nav a span, [data-testid=difficulty], [data-testid=measure]',
        ),
      ].map((e) => Number.parseFloat(getComputedStyle(e).fontSize)),
    );
  for (const open of [reachEditor, reachPractice]) {
    await open(page);
    for (const width of [1199, 1200, 1440, 2560]) {
      await page.setViewportSize({ width, height: 960 });
      expect(Math.min(...(await sizes())), `${width} pixels wide`).toBeGreaterThanOrEqual(15);
      // Nothing that a person can press or read is cut off.
      const cut = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('a, button, label, nav span[aria-hidden]')]
          .filter((e) => e.offsetWidth > 0 && e.scrollWidth > e.clientWidth + 1)
          .map((e) => e.outerHTML.slice(0, 100)),
      );
      expect(cut, `${width} pixels wide`).toEqual([]);
    }
  }
});
