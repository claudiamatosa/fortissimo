import { chooseFile, openApp } from './helpers';
import { type StandInServer, startServer } from './server';
import { test as base, expect, type Page } from './test';

const test = base.extend<{ server: StandInServer }>({
  server: async ({ baseURL }, use) => {
    const server = await startServer({ origin: new URL(baseURL!).origin, key: 'example-key' });
    await use(server);
    await server.stop();
  },
});

/** The browser reports each refused or failed request too. The page explains them. */
const FAILED_REQUESTS = /Failed to load resource|blocked by CORS policy/;

const status = (page: Page) => page.getByRole('group', { name: 'Settings' }).getByRole('status').first();

/** Where new scores are made, at the bottom of the page. Phones have it in the bar above, where the rest has no room. */
async function showsPlace(page: Page, host?: string) {
  const isPhone = (page.viewportSize()?.width ?? 0) <= 700;
  const onServer = isPhone ? `Your music will be uploaded to ${host},` : `New scores are made on ${host}.`;
  const onDevice = isPhone
    ? 'It’s processed on this device and never uploaded.'
    : 'Your music is processed on this device';
  await expect(page.getByText(host ? onServer : onDevice)).toBeVisible();
  await expect(page.getByText(host ? onDevice : 'New scores are made on')).toHaveCount(0);
}

async function connect(page: Page, address: string, key = 'example-key') {
  await page.getByRole('button', { name: 'Settings' }).click();
  // The radio button is under its label.
  await page.getByRole('radio', { name: 'A server' }).check({ force: true });
  await page.getByLabel('Address of the server').fill(address);
  await page.getByLabel(/^API key/).fill(key);
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
}

async function openWithServer(page: Page, { host, address }: StandInServer) {
  await openApp(page);
  await connect(page, address);
  await expect(status(page)).toHaveText(`Connected. New scores will be made on ${host}.`);
  await page.keyboard.press('Escape');
}

test('makes a score from a recording on a server', async ({ page, server }) => {
  await openWithServer(page, server);
  await showsPlace(page, server.host);
  await chooseFile(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
  await expect(page.locator('.vf-note').first()).toBeVisible();
  expect(server.uploads).toEqual(['northbound.mp3']);
});

test('reads sheet music on a server', async ({ page, server }) => {
  await openWithServer(page, server);
  await chooseFile(page, 'two-pages.pdf');
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Ode to Joy' })).toBeVisible();
  expect(server.uploads).toEqual(['two-pages.pdf']);
});

test('opens MusicXML without the server', async ({ page, server }) => {
  await openWithServer(page, server);
  await chooseFile(page, 'ode-to-joy.musicxml');
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Ode to Joy' })).toBeVisible();
  expect(server.uploads).toEqual([]);
});

test('shows the place in the queue, and cancels on the server too', async ({ page, server }) => {
  server.state.holds = 'queue';
  await openWithServer(page, server);
  await chooseFile(page);
  await expect(page.getByText('Number 2 in the queue')).toBeVisible();
  server.state.holds = 'work';
  await expect(page.locator('[aria-current="step"]')).toContainText('Separate the voice from the backing');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Add a piece' })).toBeVisible();
  await expect.poll(server.isCancelled).toBe(true);
});

test('remembers the server, and goes back to this device', async ({ page, server }) => {
  await openWithServer(page, server);
  await page.reload();
  await showsPlace(page, server.host);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: 'This device' }).check({ force: true });
  await page.keyboard.press('Escape');
  await showsPlace(page);
  await chooseFile(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
  expect(server.uploads).toEqual([]);
});

test('doesn’t need WebGPU', async ({ page, server }) => {
  await openWithServer(page, server);
  await page.goto('/?gpu=none');
  await page.goto('/?gpu=none#/add');
  await chooseFile(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
});

test.describe('when something is wrong', () => {
  test.use({ expectedErrors: FAILED_REQUESTS });

  test('explains a wrong key and stays on this device', async ({ page, server }) => {
    await openApp(page);
    await connect(page, server.address, 'another-key');
    await expect(status(page)).toHaveText(`${server.host} is there, but the API key is missing or wrong.`);
    await page.keyboard.press('Escape');
    await showsPlace(page);
  });

  test('explains what a server that refuses the app needs', async ({ page, server, baseURL }) => {
    server.state.origin = 'https://elsewhere.example';
    await openApp(page);
    await connect(page, server.address);
    await expect(status(page)).toContainText(`ALLOWED_ORIGINS in the settings of the server needs ${baseURL}.`);
  });

  test('explains a server that has stopped, and tries again once it is back', async ({ page, server, baseURL }) => {
    await openWithServer(page, server);
    server.state.origin = 'https://elsewhere.example';
    await chooseFile(page);
    await expect(page.getByRole('alert')).toContainText('I couldn’t reach your server');
    await expect(page.getByText('Stopped here')).toBeAttached();
    server.state.origin = baseURL!;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Practice northbound' })).toBeVisible();
  });

  test('explains a key that has changed since', async ({ page, server }) => {
    await openWithServer(page, server);
    server.state.key = 'another-key';
    await chooseFile(page);
    await expect(page.getByRole('alert')).toContainText('Your server needs another key');
  });

  for (const [change, message] of [
    [{ isFull: true }, 'Your server is busy'],
    [{ failure: 'DOWNLOAD' }, 'Something went wrong on your server'],
    [{ failure: 'NO_MELODY' }, 'I couldn’t find a clear melody'],
  ] as const)
    test(`explains "${message}"`, async ({ page, server }) => {
      await openWithServer(page, server);
      Object.assign(server.state, change);
      await chooseFile(page);
      await expect(page.getByRole('alert')).toContainText(message);
    });
});
