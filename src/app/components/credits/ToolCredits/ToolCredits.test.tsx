import { act, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { makeScoresHere, makeScoresOn } from '@/logic/server/setting';
import { renderInApp } from '@/test/renderInApp';
import { ToolCredits } from './ToolCredits';

const links = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'));

test('says the music stays on the device, credits every tool, and links to the code of the app', () => {
  renderInApp(<ToolCredits />);
  expect(screen.getByRole('heading', { level: 2, name: 'Private and open source' })).toBeInTheDocument();
  expect(screen.getByText(/processed on this device and never uploaded/)).toBeInTheDocument();
  expect(links()).toEqual([
    'https://github.com/facebookresearch/demucs',
    'https://github.com/spotify/basic-pitch-ts',
    'https://github.com/CPJKU/beat_this',
    'https://github.com/liebharc/homr',
    'https://github.com/claudiamatosa/homr-web',
    'https://github.com/liebharc/homr',
    'https://github.com/claudiamatosa/fortissimo',
  ]);
  expect(
    screen.getByRole('link', { name: 'The code for fortissimo is on GitHub, AGPL-3.0 licence (opens in a new tab)' }),
  ).toHaveAttribute('target', '_blank');
});

test('shows homr’s notice, linking to homr before the web port', () => {
  renderInApp(<ToolCredits />);
  expect(
    screen.getByRole('link', {
      name: 'Uses homr (https://github.com/liebharc/homr), licensed under AGPL-3.0 (opens in a new tab)',
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: /^homr model weights by the homr contributors.*CC BY-SA 4\.0/ }),
  ).toBeInTheDocument();
});

test('promises that nothing is uploaded, and credits the tools of this device, only while that is so', () => {
  renderInApp(<ToolCredits />);
  expect(screen.getByRole('heading', { name: 'Private and open source' })).toBeInTheDocument();
  act(() => makeScoresOn({ address: 'https://scores.example.org' }));
  expect(screen.getByRole('heading', { name: 'Open source' })).toBeInTheDocument();
  expect(screen.getByText(/made on scores\.example\.org, where your recordings/)).toBeInTheDocument();
  expect(screen.queryByText(/never uploaded/)).not.toBeInTheDocument();
  expect(links()[0]).toBe('https://github.com/starrytong/SCNet');
  expect(screen.getByRole('link', { name: /^SCNet by starrytong, MIT licence/ })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /^Runs on the server with homr-web/ })).toBeInTheDocument();
  expect(screen.queryByText(/HTDemucs/)).not.toBeInTheDocument();
  act(() => makeScoresHere());
  expect(screen.getByText(/never uploaded/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /^HTDemucs/ })).toBeInTheDocument();
});
