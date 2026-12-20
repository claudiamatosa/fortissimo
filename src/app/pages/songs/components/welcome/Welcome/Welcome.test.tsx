import { screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { WalkthroughContext } from '@/app/hooks/useWalkthrough';
import { renderInApp } from '@/test/renderInApp';
import { Welcome } from './Welcome';

const sentence = 'Arranging and composing are available on wider screens.';

test('offers to add a piece, compose and open saved music where there is room to write', async () => {
  const onCompose = vi.fn();
  const { user, store } = renderInApp(<Welcome onCompose={onCompose} />);
  expect(screen.getByRole('link', { name: 'Add a piece' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Compose a song' }));
  expect(onCompose).toHaveBeenCalledOnce();
  expect(screen.queryByText(sentence)).not.toBeInTheDocument();
  const file = new File(['x'], 'song.fortissimo');
  await user.upload(screen.getByLabelText('Open saved music'), file);
  expect(store.openFile).toHaveBeenCalledExactlyOnceWith(file, undefined);
});

test('opens saved music from the second button where music can’t be written, and says where it can', async () => {
  const { user, store } = renderInApp(<Welcome />);
  expect(screen.queryByRole('button', { name: 'Compose a song' })).not.toBeInTheDocument();
  expect(screen.getByText(sentence)).toBeInTheDocument();
  // After Add a piece, in the same row.
  const add = screen.getByRole('link', { name: 'Add a piece' });
  const open = screen.getByLabelText('Open saved music');
  expect(add.parentElement).toContainElement(open);
  expect(add.compareDocumentPosition(open) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const file = new File(['x'], 'song.fortissimo');
  await user.upload(open, file);
  expect(store.openFile).toHaveBeenCalledExactlyOnceWith(file, undefined);
});

test('starts the walkthrough for students from the words that offer to show how it works', async () => {
  const start = vi.fn();
  const { user } = renderInApp(
    <WalkthroughContext value={start}>
      <Welcome />
    </WalkthroughContext>,
  );
  await user.click(screen.getByRole('button', { name: 'Let me show you how it works!' }));
  expect(start).toHaveBeenCalledExactlyOnceWith('student');
});
