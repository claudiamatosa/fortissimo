import { screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { renderInApp } from '@/test/renderInApp';
import { SwitchList } from './SwitchList';

test('names each switch, and changes only the one that is pressed', async () => {
  const [first, second] = [vi.fn(), vi.fn()];
  const { user } = renderInApp(
    <SwitchList
      switches={[
        { name: 'Strings', on: true, onChange: first },
        { name: 'Finger numbers', on: false, onChange: second },
      ]}
    />,
  );
  expect(screen.getByRole('switch', { name: 'Strings' })).toBeChecked();
  await user.click(screen.getByRole('switch', { name: 'Finger numbers' }));
  expect(second).toHaveBeenCalledExactlyOnceWith(true);
  expect(first).not.toHaveBeenCalled();
});

test('reads out the text that explains a switch with it', () => {
  renderInApp(
    <>
      <SwitchList switches={[{ name: 'Music as text', on: false, onChange: vi.fn(), describedBy: 'hint' }]} />
      <p id="hint">It will stay on for every song.</p>
    </>,
  );
  expect(screen.getByRole('switch', { name: 'Music as text' })).toHaveAccessibleDescription(
    'It will stay on for every song.',
  );
});
