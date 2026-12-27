import { renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, test, vi } from 'vitest';
import english from '@/i18n/en.json';
import { I18nProvider } from '@/i18n/I18nProvider';
import type { Piece } from '@/logic/pieces/catalogue';
import { renderInApp } from '@/test/renderInApp';
import { PieceCredit } from './PieceCredit';
import { useCreditText } from './useCreditText';

const licensed: Piece = {
  id: 'licensed',
  title: 'Concerto',
  composer: 'O. Rieding',
  level: 'intermediate',
  url: '',
  credit: {
    source: 'Bosworth, Leipzig, 1909',
    link: 'https://example.org/piece',
    by: 'Ann Editor',
    licence: { name: 'CC BY 3.0', link: 'https://creativecommons.org/licenses/by/3.0/' },
    made: 'converted',
  },
};
vi.mock('@/logic/pieces/catalogue', async (original) => {
  const catalogue = await original<typeof import('@/logic/pieces/catalogue')>();
  return { ...catalogue, pieceOf: (id?: string) => (id === 'licensed' ? licensed : catalogue.pieceOf(id)) };
});

test('credits a piece in the public domain, with links to the edition and the licence', () => {
  renderInApp(<PieceCredit starter="ode-to-joy" />);
  expect(screen.getByTestId('piece-credit')).toHaveTextContent(
    'Music by L. van Beethoven. Typeset for fortissimo from Beethovens Werke, Serie 1, No. 9. Breitkopf & Härtel, Leipzig, 1864. Public domain',
  );
  const [edition, licence] = screen.getAllByRole('link');
  expect(edition).toHaveAttribute('href', expect.stringContaining('imslp.org'));
  expect(licence).toHaveAttribute('href', 'https://creativecommons.org/publicdomain/mark/1.0/');
  for (const link of [edition, licence]) expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});

test('credits who made an edition, and says that a file was converted', () => {
  renderInApp(<PieceCredit starter="licensed" />);
  expect(screen.getByTestId('piece-credit')).toHaveTextContent(
    'Music by O. Rieding. Converted for fortissimo from Bosworth, Leipzig, 1909, typeset by Ann Editor. CC BY 3.0',
  );
});

test('says that a tune is traditional, rather than by someone of that name', () => {
  renderInApp(<PieceCredit starter="twinkle" />);
  expect(screen.getByTestId('piece-credit')).toHaveTextContent(/^Traditional music\. Typeset/);
});

test('shows nothing for a song of one’s own, or a piece this version doesn’t have', () => {
  const { unmount } = renderInApp(<PieceCredit />);
  expect(screen.queryByTestId('piece-credit')).not.toBeInTheDocument();
  unmount();
  renderInApp(<PieceCredit starter="from-the-future" />);
  expect(screen.queryByTestId('piece-credit')).not.toBeInTheDocument();
});

test('writes the same as text, with the addresses, for files', () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <I18nProvider locale="en" messages={english}>
      {children}
    </I18nProvider>
  );
  const { result } = renderHook(useCreditText, { wrapper });
  expect(result.current(licensed)).toBe(
    'Music by O. Rieding. Converted for fortissimo from Bosworth, Leipzig, 1909, typeset by Ann Editor (https://example.org/piece). CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/)',
  );
});
