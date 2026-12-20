import { chooseFile, openApp, practise, recordText, type Scenario } from './helpers';
import { expect, type Page, test } from './test';

test('shows progress and can be cancelled', async ({ page }) => {
  await openApp(page, 'slow');
  await chooseFile(page);
  await expect(page.getByRole('heading', { name: 'Making your violin score' })).toBeVisible();
  const bar = page.getByRole('progressbar');
  await expect.poll(async () => Number(await bar.getAttribute('aria-valuenow'))).toBeGreaterThan(10);
  const phone = (page.viewportSize()?.width ?? 0) <= 700;
  const reminder = phone
    ? 'Please keep this page open until it’s ready.'
    : 'Please keep this tab open until the score is ready.';
  await expect(page.getByText(reminder)).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Add a piece' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  // A cancelled song must not finish later and take over the page.
  await page.waitForTimeout(1500);
  await expect(page.getByRole('heading', { level: 1, name: /^Practice / })).toHaveCount(0);
});

// Chrome slows a hidden tab down to almost nothing, unless it plays sound: silence keeps the score coming.
const PHONES = 'Phones stop hidden pages anyway, and the sound could pause music in other apps.';

/** The state of each sound the page starts, in order. */
async function watchSound(page: Page) {
  await page.addInitScript(() => {
    const states: string[] = [];
    (window as unknown as { soundStates: string[] }).soundStates = states;
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(options?: AudioContextOptions) {
        super(options);
        const index = states.push(this.state) - 1;
        this.addEventListener('statechange', () => {
          states[index] = this.state;
        });
      }
    };
  });
  return () => page.evaluate(() => (window as unknown as { soundStates: string[] }).soundStates);
}

test('plays silence while the score is made, until it is cancelled', async ({ page, isMobile }) => {
  test.skip(isMobile, PHONES);
  const sounds = await watchSound(page);
  await openApp(page, 'slow');
  await chooseFile(page);
  await expect(page.getByRole('heading', { name: 'Making your violin score' })).toBeVisible();
  await expect.poll(sounds).toEqual(['running']);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect.poll(sounds).toEqual(['closed']);
});

test('stops the silence once the score is ready', async ({ page, isMobile }) => {
  test.skip(isMobile, PHONES);
  const sounds = await watchSound(page);
  await openApp(page);
  await chooseFile(page);
  await expect(page.getByRole('heading', { level: 1, name: /^Practice / })).toBeVisible();
  // The first sound is the silence; practising may start others.
  await expect.poll(async () => (await sounds())[0]).toBe('closed');
});

const failures: [Scenario, string][] = [
  ['unsupported', 'Scores can’t be made in this browser'],
  ['download', 'The audio tools didn’t download'],
  ['no-melody', 'I couldn’t find a clear melody'],
  ['no-beat', 'I couldn’t find a steady beat'],
  ['failed', 'Something went wrong'],
];

for (const [scenario, message] of failures) {
  test(`explains the "${scenario}" failure and lets you start again`, async ({ page }) => {
    await openApp(page, scenario);
    await chooseFile(page);
    await expect(page.getByRole('alert')).toContainText(message);
    await expect(page.getByRole('link', { name: 'Your music' })).toBeVisible();
    await expect(page.getByLabel('Choose another file')).toBeAttached();
  });
}

test('tries the same song again after a failed download', async ({ page }) => {
  await openApp(page, 'download');
  await chooseFile(page);
  await expect(page.getByRole('alert')).toContainText('The audio tools didn’t download');
  await page.evaluate(() => history.replaceState(null, '', '?engine=ok'));
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Practice / })).toBeVisible();
});

test('keeps a readable log of what has happened', async ({ page }) => {
  await openApp(page, 'slow');
  const seen = await recordText(page, '[data-testid=step]');
  await chooseFile(page);
  const log = page.getByRole('log', { name: 'What’s happening' });
  for (const entry of [
    'Opened northbound.mp3, 0:12 long',
    'The audio tools are ready',
    'Separated the voice from the backing',
    'Found 22 notes, and tidied away 3 slides and stray sounds',
  ])
    await expect(log).toContainText(entry);
  // The current step also shows how much of the song is finished.
  const steps = await seen();
  for (const step of ['Separate the voice', 'Find the notes'])
    expect(steps.filter((text) => text.includes(step)).join()).toContain('Finished 0:06 of 0:12');
});

test('shows less on phones: how far it is, the latest news and a short reminder', async ({ page }) => {
  const phone = (page.viewportSize()?.width ?? 0) <= 700;
  await openApp(page, 'slow');
  await chooseFile(page);
  const log = page.getByRole('log', { name: 'What’s happening' });
  await expect(log).toContainText('The audio tools are ready');
  const first = log.getByText('Opened northbound.mp3, 0:12 long');
  const heading = page.getByRole('heading', { name: 'What’s happening' });
  const details = page.getByText('northbound.mp3 · 0:12');
  const percent = page.getByText(/^\d+%$/);
  const percentAndStep = page.getByText(/^\d+%, /);
  if (phone) {
    await expect(first).toBeHidden();
    await expect(heading).toBeHidden();
    await expect(details).toBeHidden();
    await expect(log.locator('li').last()).toBeVisible();
    await expect(percent).toBeVisible();
    await expect(percentAndStep).toBeHidden();
    await expect(page.getByText('Please keep this tab open until the score is ready.')).toBeHidden();
  } else {
    await expect(first).toBeVisible();
    await expect(heading).toBeVisible();
    await expect(details).toBeVisible();
    await expect(percentAndStep).toBeVisible();
    await expect(percent).toBeHidden();
    await expect(page.getByText('Please keep this page open until it’s ready.')).toBeHidden();
  }
});

test('shows where the work stopped, and credits the tools on Your music', async ({ page }) => {
  await openApp(page, 'no-melody');
  await chooseFile(page);
  await expect(page.getByText('northbound wasn’t made into a score')).toBeVisible();
  await expect(page.getByTestId('step').filter({ hasText: 'Stopped here' })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Your music' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  const demucs = page.getByRole('link', { name: /^HTDemucs by Meta/ });
  await expect(demucs).toHaveAttribute('href', 'https://github.com/facebookresearch/demucs');
  await expect(demucs).toHaveAttribute('target', '_blank');
  await expect(page.getByRole('link', { name: /^The code for fortissimo is on GitHub/ })).toHaveAttribute(
    'href',
    'https://github.com/claudiamatosa/fortissimo',
  );
});

test.describe('waiting for Let’s practise!', () => {
  test.use({ practisesWhenReady: false });

  test('waits for the person once the score is ready, however quickly it was made', async ({ page }) => {
    await openApp(page);
    await chooseFile(page);
    await expect(page.getByRole('region', { name: 'Ready when you are' })).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page.getByRole('heading', { level: 1, name: 'northbound' })).toBeVisible();
    await practise(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
    // Back goes to where music is added, not to the score that was being made.
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1, name: 'Add a piece' })).toBeVisible();
  });

  test('brings the details into view on phones once the score is ready', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) > 700, 'Larger screens show the details beside the steps.');
    // A short phone, where the steps fill the screen.
    await page.setViewportSize({ width: 360, height: 480 });
    await openApp(page, 'slow');
    await chooseFile(page);
    const name = page.getByLabel('Song name');
    await expect(name).not.toBeInViewport();
    await expect(page.getByRole('region', { name: 'Ready when you are' })).toBeVisible({ timeout: 30_000 });
    await expect(name).toBeInViewport();
  });

  test('keeps the name, who it is by and the link typed while the score is made', async ({ page }) => {
    const isPhone = (page.viewportSize()?.width ?? 0) <= 700;
    await openApp(page, 'slow');
    await chooseFile(page);
    const name = page.getByLabel('Song name');
    await expect(name).toHaveValue('northbound');
    await name.fill('Northbound, live');
    await page.getByLabel('By').fill('Noor Haddad');
    const link = page.getByLabel('Link to the original');
    await link.fill('not a link');
    await link.blur();
    await expect(link).toHaveAccessibleDescription('This doesn’t look like a web address.');
    await link.fill('example.org/northbound');
    await practise(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Practice Northbound, live' })).toBeVisible();
    // At the top right of the sheet, or under More where phones have no room for it.
    if (isPhone) await page.getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('link', { name: 'View original' })).toHaveAttribute(
      'href',
      'https://example.org/northbound',
    );
    if (isPhone) await page.keyboard.press('Escape');
    await page.getByRole('banner').getByRole('link', { name: 'Your music' }).click();
    await page.getByRole('button', { name: 'More for Northbound, live' }).click();
    const menu = page.getByRole('group', { name: 'More for Northbound, live' });
    await expect(menu.getByRole('link', { name: 'View original' })).toHaveAttribute('target', '_blank');
  });
});
