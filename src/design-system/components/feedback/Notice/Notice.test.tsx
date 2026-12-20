import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { Notice } from './Notice';

test('announces the problem and offers what to do next', () => {
  render(
    <Notice title="Something went wrong" actions={<button type="button">Try again</button>}>
      Close other tabs.
    </Notice>,
  );
  const alert = screen.getByRole('alert');
  expect(alert).toHaveTextContent('Something went wrongClose other tabs.');
  expect(alert).toContainElement(screen.getByRole('button', { name: 'Try again' }));
});

test('shows another icon when it is given one', () => {
  const { container, rerender } = render(<Notice title="Added">Saved here.</Notice>);
  const usual = container.querySelector('svg')!.outerHTML;
  rerender(
    <Notice title="Added" icon="save">
      Saved here.
    </Notice>,
  );
  expect(container.querySelector('svg')!.outerHTML).not.toBe(usual);
});

test('a reminder keeps the dark colours in both themes, and a problem follows the page', () => {
  render(
    <>
      <Notice kind="reminder" title="Worth doing">
        Soon.
      </Notice>
      <Notice title="Went wrong">Try again.</Notice>
    </>,
  );
  expect(screen.getByRole('status')).toHaveAttribute('data-colours', 'dark');
  expect(screen.getByRole('alert')).not.toHaveAttribute('data-colours');
});
