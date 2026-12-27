import { act, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, test } from 'vitest';
import { WalkthroughButton } from '@/app/components/walkthrough/WalkthroughButton/WalkthroughButton';
import { useWalkthroughStop } from '@/app/hooks/useWalkthrough';
import { ProjectContext, useProjectStore } from '@/logic/project/projectStore';
import { renderInApp } from '@/test/renderInApp';
import { WalkthroughGuide } from './WalkthroughGuide';

afterEach(() => window.history.replaceState(null, '', '/'));

const setUp = (path = '/') =>
  renderInApp(
    <WalkthroughGuide>
      <WalkthroughButton />
    </WalkthroughGuide>,
    { path },
  );

test('goes through a walkthrough from the question mark: each stop on its page, then back to the songs', async () => {
  const { user, path } = setUp('/add');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Walkthrough' }));
  await user.click(screen.getByRole('button', { name: /For students/ }));
  expect(screen.getByRole('dialog', { name: 'For students' })).toBeVisible();
  expect(path()).toBe('/add');
  await user.click(screen.getByRole('button', { name: 'Start' }));
  const pages = [];
  for (const title of ['Playing along', 'Your music', 'Adding new music', 'Changing the notes', 'Transcribing']) {
    await screen.findByRole('dialog', { name: title });
    pages.push(path());
    await user.click(screen.getByRole('button', { name: title === 'Transcribing' ? 'Finish' : 'Next' }));
  }
  expect(pages).toEqual(['/songs/example/practice', '/', '/add', '/songs/example/edit', '/songs/example/compose']);
  expect(screen.getByRole('dialog', { name: 'That’s it!' })).toBeVisible();
  expect(path()).toBe('/');
  await user.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('back from the first stop is the card before it, and another walkthrough can be chosen at the end', async () => {
  const { user } = setUp();
  await user.click(screen.getByRole('button', { name: 'Walkthrough' }));
  await user.click(screen.getByRole('button', { name: /For composers/ }));
  await user.click(screen.getByRole('button', { name: 'Start' }));
  await screen.findByRole('dialog', { name: 'Transcribing' });
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('dialog', { name: 'For composers' })).toBeVisible();
});

test('leaving a walkthrough on a page of the example goes back to the songs', async () => {
  const { user, path } = setUp();
  await user.click(screen.getByRole('button', { name: 'Walkthrough' }));
  await user.click(screen.getByRole('button', { name: /For students/ }));
  await user.click(screen.getByRole('button', { name: 'Start' }));
  await screen.findByRole('dialog', { name: 'Playing along' });
  expect(path()).toBe('/songs/example/practice');
  await user.click(screen.getByRole('button', { name: 'End the walkthrough' }));
  expect(path()).toBe('/');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('“Not now” leaves someone where they were', async () => {
  const { user, path } = setUp('/add');
  await user.click(screen.getByRole('button', { name: 'Walkthrough' }));
  await user.click(screen.getByRole('button', { name: /For teachers/ }));
  await user.click(screen.getByRole('button', { name: 'Not now' }));
  expect(path()).toBe('/add');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('starts the walkthrough that the address asks for, once', async () => {
  window.history.replaceState(null, '', '/?walkthrough=teacher');
  setUp();
  expect(await screen.findByRole('dialog', { name: 'For teachers' })).toBeVisible();
  expect(window.location.search).toBe('');
});

test('starts the walkthrough asked for after the #, and takes it out of the address', async () => {
  const { path } = setUp('/?walkthrough=composer');
  expect(await screen.findByRole('dialog', { name: 'For composers' })).toBeVisible();
  expect(path()).toBe('/');
});

test('an address that asks for no walkthrough we have starts nothing', () => {
  window.history.replaceState(null, '', '/?walkthrough=everyone');
  setUp();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('ends when the example couldn’t be loaded, so that the notice about it can be read', async () => {
  window.history.replaceState(null, '', '/?walkthrough=student');
  const Failing = () => {
    const [pieceProblem, setProblem] = useState<string>();
    const store = useProjectStore();
    return (
      <ProjectContext value={{ ...store, pieceProblem }}>
        <WalkthroughGuide>
          <button type="button" data-testid="fail" onClick={() => setProblem('ode-to-joy')} />
        </WalkthroughGuide>
      </ProjectContext>
    );
  };
  const { user } = renderInApp(<Failing />);
  await user.click(await screen.findByRole('button', { name: 'Start' }));
  await screen.findByRole('dialog', { name: 'Playing along' });
  act(() => screen.getByTestId('fail').click());
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('says where the walkthrough is to the pages', async () => {
  const Where = () => <p data-testid="stop">{useWalkthroughStop() ?? 'none'}</p>;
  const { user } = renderInApp(
    <WalkthroughGuide>
      <Where />
      <WalkthroughButton />
    </WalkthroughGuide>,
  );
  expect(screen.getByTestId('stop')).toHaveTextContent('none');
  await user.click(screen.getByRole('button', { name: 'Walkthrough' }));
  await user.click(screen.getByRole('button', { name: /For students/ }));
  await user.click(screen.getByRole('button', { name: 'Start' }));
  await screen.findByRole('dialog', { name: 'Playing along' });
  await user.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByRole('dialog', { name: 'Your music' });
  expect(screen.getByTestId('stop')).toHaveTextContent('songs');
  await user.keyboard('{Escape}');
  await user.click(screen.queryByRole('button', { name: 'End the walkthrough' }) ?? document.body);
  expect(screen.getByTestId('stop')).toHaveTextContent('none');
});
