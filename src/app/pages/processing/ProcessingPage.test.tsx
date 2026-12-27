import { screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { Job } from '@/logic/project/projectStore';
import { fromFile } from '@/logic/project/sources';
import { renderInApp } from '@/test/renderInApp';
import { ProcessingPage } from './ProcessingPage';

const job: Job = {
  source: fromFile(new File([], 'hunter.mp3')),
  progress: { step: 'tools', fraction: 0 },
  log: [],
  seconds: 189,
  details: { title: 'hunter' },
};

afterEach(() => {
  vi.unstubAllGlobals();
  // jsdom has no scrolling, so the test below adds it.
  delete (HTMLFormElement.prototype as Partial<HTMLFormElement>).scrollIntoView;
});

/** Phones, as the page asks, where the details sit under the steps. */
const onAPhone = () =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(max-width: 700px)',
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

test('on phones, scrolls to the details once the score is ready, and not before', () => {
  onAPhone();
  const scroll = vi.fn();
  HTMLFormElement.prototype.scrollIntoView = scroll;
  const { unmount } = renderInApp(<ProcessingPage />, { path: '/processing', job });
  expect(scroll).not.toHaveBeenCalled();
  unmount();
  renderInApp(<ProcessingPage />, { path: '/processing', job: { ...job, ready: true } });
  expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }));
  expect(scroll.mock.contexts[0]).toBe(screen.getByLabelText('Song name').closest('form'));
});

test('names the song and its length', () => {
  renderInApp(<ProcessingPage />, { path: '/processing', job });
  expect(screen.getByRole('heading', { level: 1, name: 'hunter' })).toBeInTheDocument();
  expect(screen.getByText('hunter.mp3 · 3:09')).toBeInTheDocument();
});

test('leaves the length out until it is known', () => {
  renderInApp(<ProcessingPage />, { path: '/processing', job: { ...job, seconds: undefined } });
  expect(screen.getByText('hunter.mp3')).toBeInTheDocument();
});

test('goes back to import when cancelled', async () => {
  const { user, path } = renderInApp(<ProcessingPage />, { path: '/processing', job });
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(path()).toBe('/add');
});

test('says what is being done, and how long it usually takes', () => {
  const at = (progress: Job['progress'], source = job.source) =>
    renderInApp(<ProcessingPage />, { path: '/processing', job: { ...job, source, progress } }).unmount;
  let unmount = at({ step: 'tools', fraction: 0.5 });
  expect(screen.getByRole('progressbar', { name: 'Overall progress' })).toHaveAttribute('aria-valuenow', '10');
  expect(screen.getByText('10%, getting the audio tools ready')).toBeInTheDocument();
  expect(screen.getByText(/^The first visit will download about 260 MB/)).toBeInTheDocument();
  expect(screen.queryByText(/^This usually takes/)).not.toBeInTheDocument();
  unmount();
  unmount = at({ step: 'separate', fraction: 0.5 });
  expect(screen.getByText('50%, separating the voice from the backing')).toBeInTheDocument();
  expect(screen.getByText('This usually takes a minute or two.')).toBeInTheDocument();
  expect(screen.queryByText(/^The first visit/)).not.toBeInTheDocument();
  unmount();
  at({ step: 'separate', fraction: 0.5 }, { ...job.source, allowSlow: true });
  expect(screen.getByText('This may take a while. Not as long as tuning a viola, but a while.')).toBeInTheDocument();
});

test('says what is being read from pages', () => {
  const progress = { step: 'pages', fraction: 0.5, pages: 2 } as const;
  renderInApp(<ProcessingPage />, { path: '/processing', job: { ...job, sheet: true, progress } });
  expect(screen.getByText('hunter.mp3 · 2 pages')).toBeInTheDocument();
  expect(screen.getByText('58%, finding the staves')).toBeInTheDocument();
  expect(screen.getByText('This usually takes under a minute.')).toBeInTheDocument();
  expect(
    screen.getByRole('link', {
      name: 'Uses homr (https://github.com/liebharc/homr), licensed under AGPL-3.0 (opens in a new tab)',
    }),
  ).toHaveAttribute('href', 'https://github.com/liebharc/homr');
});

test('takes the name, who it is by and a link to the original while the score is made', async () => {
  const { user, store } = renderInApp(<ProcessingPage />, { path: '/processing', job });
  await user.type(screen.getByLabelText('By'), 'Noor');
  expect(store.describeSong).toHaveBeenLastCalledWith({ title: 'hunter', composer: 'Noor' });
  await user.type(screen.getByLabelText('Link to the original'), 'example.org/hunter');
  expect(store.describeSong).toHaveBeenLastCalledWith({ title: 'hunter', link: 'https://example.org/hunter' });
});

test.each([
  [{ sending: { done: 4e6, total: 8e6 } }, 'sending your music to the server'],
  [{ queue: 2 }, 'waiting for a turn on the server'],
])('says what is happening with a server', (progress, now) => {
  const onServer = { ...job, server: 'scores.example.org', progress: { ...job.progress, ...progress } };
  renderInApp(<ProcessingPage />, { path: '/processing', job: onServer });
  expect(screen.getByText(`0%, ${now}`)).toBeInTheDocument();
  expect(screen.getByText('The score will be made on scores.example.org, then sent back here.')).toBeInTheDocument();
  expect(screen.queryByText(/first visit/)).not.toBeInTheDocument();
});

test('leaves out how long it takes on this device when a server does it', () => {
  const progress = { step: 'separate', fraction: 0 } as const;
  renderInApp(<ProcessingPage />, { path: '/processing', job: { ...job, server: 'scores.example.org', progress } });
  expect(screen.getByText('How long this takes will depend on your server.')).toBeInTheDocument();
});
