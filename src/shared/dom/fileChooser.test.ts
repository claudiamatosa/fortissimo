import { afterEach, expect, test, vi } from 'vitest';
import { typesToOffer } from './fileChooser';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';

const device = (userAgent: string, touchPoints: number) => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  Object.defineProperty(navigator, 'maxTouchPoints', { value: touchPoints, configurable: true });
};

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'maxTouchPoints');
});

test('keeps the list on computers and other phones', () => {
  expect(typesToOffer('.musicxml,.pdf')).toBe('.musicxml,.pdf');
  device(MAC, 0);
  expect(typesToOffer('.musicxml,.pdf')).toBe('.musicxml,.pdf');
});

test('lets every file be chosen on iPhones and iPads, which grey out endings they don’t know', () => {
  device(IPHONE, 5);
  expect(typesToOffer('.musicxml, .pdf,audio/mpeg')).toBeUndefined();
  device(MAC, 5);
  expect(typesToOffer('.fortissimo')).toBeUndefined();
});

test('keeps a list of kinds alone, which iPhones understand', () => {
  device(IPHONE, 5);
  expect(typesToOffer('image/*')).toBe('image/*');
});
