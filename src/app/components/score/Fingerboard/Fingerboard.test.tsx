import { placesFor } from '@claudiamatosa/fortissimo-core/score/strings';
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { Fingerboard } from './Fingerboard';

const along = (finger: Element) => Number((finger as HTMLElement).style.getPropertyValue('--along'));
const fingers = () => [...screen.getByTestId('fingerboard').querySelectorAll('div[translate] > span')];

const played = () => [...screen.getByTestId('fingerboard').querySelectorAll('[data-played]')];

test('puts a finger on every string that is pressed, further along the lower ones', () => {
  render(<Fingerboard midi={69} places={placesFor({ midi: 69 }, 0)} current="D" />);
  // The A string is open, so it has no finger.
  expect(screen.getByTestId('fingerboard')).toHaveTextContent('EAD4G4');
  const [fourth, high] = fingers().map(along);
  expect(fourth).toBeGreaterThan(0.4);
  expect(high).toBeGreaterThan(fourth);
});

test('marks the string that is played, with a finger or open', () => {
  const { unmount } = render(<Fingerboard midi={69} places={placesFor({ midi: 69 }, 0)} current="D" />);
  expect(played().map((string) => string.textContent)).toEqual(['D4']);
  unmount();
  render(<Fingerboard midi={69} places={placesFor({ midi: 69 }, 0)} current="A" />);
  expect(played().map((string) => string.textContent)).toEqual(['A']);
});

test('draws the lower strings thicker', () => {
  render(<Fingerboard midi={69} places={[]} />);
  const thickness = [...screen.getByTestId('fingerboard').querySelectorAll<HTMLElement>('div[translate]')].map(
    (string) => parseFloat(string.style.getPropertyValue('--thickness')),
  );
  expect(thickness).toEqual([1.6, 2.2, 2.8, 3.4]);
});

test('keeps the highest notes on the board', () => {
  render(<Fingerboard midi={100} places={placesFor({ midi: 100 }, 0)} current="E" />);
  expect(along(fingers()[0])).toBeLessThan(1);
});
