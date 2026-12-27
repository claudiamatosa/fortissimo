import { act, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { PIECES } from '@/logic/pieces/catalogue';
import type { ProjectStore } from '@/logic/project/projectStore';
import { makeScoresHere, makeScoresOn } from '@/logic/server/setting';
import type { WalkthroughPlace } from '@/logic/walkthrough/walkthroughs';
import { renderInApp } from '@/test/renderInApp';
import { savedSong } from '@/test/songs';
import { WalkthroughStop } from './WalkthroughStop';

afterEach(() => vi.unstubAllGlobals());

const setUp = (place: WalkthroughPlace, part?: string, state: Partial<ProjectStore> = {}) => {
  const onMove = vi.fn();
  const view = renderInApp(
    <>
      {part && <div data-walkthrough={part} />}
      <WalkthroughStop place={place} onMove={onMove} />
    </>,
    state,
  );
  return { ...view, onMove };
};

/** Phones, as the pages themselves ask. */
const onAPhone = () =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(max-width: 700px)',
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

test('before the first stop, says who the walkthrough is for and where it starts', async () => {
  const { user, onMove } = setUp({ at: 'start', name: 'teacher' });
  expect(screen.getByRole('dialog', { name: 'For teachers' })).toHaveAccessibleDescription(
    'To help you get started, I’ll show you an example song, starting with adding music.',
  );
  await user.click(screen.getByRole('button', { name: 'Start' }));
  expect(onMove).toHaveBeenLastCalledWith({ at: 0, name: 'teacher' });
  await user.click(screen.getByRole('button', { name: 'Not now' }));
  expect(onMove).toHaveBeenLastCalledWith();
});

test('at a stop, says where the walkthrough is, and goes on, back or out', async () => {
  const { user, onMove } = setUp({ at: 1, name: 'student' });
  const card = await screen.findByRole('dialog', { name: 'Your music' });
  expect(card).toHaveTextContent('Your music · 2 of 5');
  expect(card).toHaveTextContent('This is where you’ll find your songs and pick one up where you stopped.');
  await user.click(screen.getByRole('button', { name: 'Next' }));
  expect(onMove).toHaveBeenLastCalledWith({ at: 2, name: 'student' });
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(onMove).toHaveBeenLastCalledWith({ at: 0, name: 'student' });
  await user.click(screen.getByRole('button', { name: 'End the walkthrough' }));
  expect(onMove).toHaveBeenLastCalledWith();
});

test('waits for the part of the page it is about, and goes without one that never comes', async () => {
  vi.useFakeTimers();
  try {
    setUp({ at: 0, name: 'student' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(700));
    expect(screen.getByRole('dialog', { name: 'Playing along' })).toBeVisible();
    expect(screen.queryByTestId('walkthrough-ring')).not.toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

test('puts the ring around the part of the page it is about', async () => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const isPart = this.getAttribute('data-walkthrough') === 'playback';
    return new DOMRect(isPart ? 20 : 0, isPart ? 600 : 0, isPart ? 900 : 0, isPart ? 120 : 0);
  });
  setUp({ at: 0, name: 'student' }, 'playback');
  expect(await screen.findByTestId('walkthrough-ring')).toHaveStyle({ top: '594px', left: '14px' });
  vi.restoreAllMocks();
});

test('the last stop finishes the walkthrough', async () => {
  const { user, onMove } = setUp({ at: 4, name: 'student' });
  const card = await screen.findByRole('dialog', { name: 'Transcribing' });
  expect(card).toHaveTextContent('Compose · 5 of 5');
  await user.click(screen.getByRole('button', { name: 'Finish' }));
  expect(onMove).toHaveBeenLastCalledWith({ at: 'end', name: 'student' });
});

test('on a phone, a stop for a page that needs room only describes it', async () => {
  onAPhone();
  setUp({ at: 3, name: 'student' }, 'add-panel');
  const card = screen.getByRole('dialog', { name: 'Changing the notes' });
  expect(card).toHaveTextContent('This page needs a bigger screen. On a tablet or a computer, you can pick a note');
  expect(screen.queryByTestId('walkthrough-ring')).not.toBeInTheDocument();
});

test('after the last stop, says where the walkthroughs are, and offers the others', async () => {
  const { user, onMove } = setUp({ at: 'end', name: 'student' });
  expect(screen.getByRole('dialog', { name: 'That’s it!' })).toHaveAccessibleDescription(
    'Should you need it, this walkthrough is behind the question mark at the bottom of any page. Violists are welcome too, I don’t judge.',
  );
  await user.click(screen.getByRole('button', { name: 'Other walkthroughs' }));
  expect(onMove).toHaveBeenLastCalledWith({ at: 'choice' });
  await user.click(screen.getByRole('button', { name: 'Done' }));
  expect(onMove).toHaveBeenLastCalledWith();
});

test('choosing a walkthrough goes to the card before its first stop', async () => {
  const { user, onMove } = setUp({ at: 'choice' });
  await user.click(screen.getByRole('button', { name: /For composers/ }));
  expect(onMove).toHaveBeenLastCalledWith({ at: 'start', name: 'composer' });
});

test('says where scores are made, on this device or on a server', async () => {
  const { unmount } = setUp({ at: 0, name: 'teacher' }, 'add');
  expect(await screen.findByRole('dialog')).toHaveTextContent('made on this device, and nothing is uploaded anywhere');
  unmount();
  makeScoresOn({ address: 'https://scores.example.org' });
  setUp({ at: 0, name: 'teacher' }, 'add');
  expect(await screen.findByRole('dialog')).toHaveTextContent('made on your server, then kept in this app');
  makeScoresHere();
});

test('mentions the pieces that are ready to play while there are any left', async () => {
  const sentence = 'There are also pieces below the box that are ready to play.';
  const { unmount } = setUp({ at: 2, name: 'student' });
  expect(await screen.findByRole('dialog', { name: 'Adding new music' })).toHaveTextContent(sentence);
  unmount();
  setUp({ at: 2, name: 'student' }, undefined, {
    songs: PIECES.map(({ id }) => savedSong({ id, starter: id })),
  });
  expect(await screen.findByRole('dialog', { name: 'Adding new music' })).not.toHaveTextContent(sentence);
});
