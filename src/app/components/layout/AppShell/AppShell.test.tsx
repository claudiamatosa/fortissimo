import { screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { AppShell } from './AppShell';

const parts = { panel: <aside>Panel</aside>, bar: <p>Bar</p> };

test('frames a page with its title, and names the window', () => {
  renderInApp(
    <AppShell title="Add a piece" {...parts}>
      Content
    </AppShell>,
  );
  expect(screen.getByRole('main')).toHaveTextContent('ContentPanel');
  expect(screen.getByText('Bar')).toBeInTheDocument();
  expect(screen.getByRole('contentinfo')).toHaveTextContent('never uploaded');
  expect(within(screen.getByRole('contentinfo')).getByRole('button', { name: 'Settings' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Add a piece' })).not.toHaveAttribute('translate');
  expect(document.title).toBe('Add a piece · fortissimo');
});

test('leads back to the songs, and never translates the name of one', async () => {
  const { user, path } = renderInApp(
    <AppShell title="Winter Song" songTitle {...parts}>
      Content
    </AppShell>,
    { path: '/add' },
  );
  expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('translate', 'no');
  await user.click(screen.getByRole('link', { name: 'Your music' }));
  expect(path()).toBe('/');
});

test('puts the bar at the end of the page, where it scrolls with the rest, when asked', () => {
  renderInApp(
    <AppShell title="Add a piece" barAtEnd {...parts}>
      Content
    </AppShell>,
  );
  expect(screen.getByRole('main')).toHaveTextContent('ContentPanelBar');
});
