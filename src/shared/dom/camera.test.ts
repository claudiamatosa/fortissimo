import { afterEach, expect, test } from 'vitest';
import { opensCamera } from './camera';

afterEach(() => {
  Reflect.deleteProperty(HTMLInputElement.prototype, 'capture');
});

test('is false where file inputs have no capture', () => {
  expect(opensCamera()).toBe(false);
});

test('is true where file inputs have capture', () => {
  Object.defineProperty(HTMLInputElement.prototype, 'capture', { value: '', configurable: true });
  expect(opensCamera()).toBe(true);
});
