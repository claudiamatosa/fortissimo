import { expect, test } from 'vitest';
import { chooseFiles, LARGEST_KEPT } from './files';

test('keeps the page and the smaller files at once, and the large ones once they are used', () => {
  const chosen = chooseFiles([
    { path: 'index.html', bytes: 1000 },
    { path: 'assets/index-1.js', bytes: 700_000 },
    { path: 'assets/ort-wasm.wasm', bytes: LARGEST_KEPT + 1 },
    { path: 'pdfjs/wasm/openjpeg.wasm', bytes: 200_000 },
    { path: 'icon.svg', bytes: 900 },
  ]);
  expect(chosen).toEqual({
    kept: ['./', 'assets/index-1.js', 'icon.svg', 'index.html'],
    later: ['assets/ort-wasm.wasm', 'pdfjs/wasm/openjpeg.wasm'],
  });
});

test('leaves out itself, Storybook and source maps', () => {
  const chosen = chooseFiles([
    { path: 'sw.js', bytes: 10 },
    { path: 'storybook/index.html', bytes: 10 },
    { path: 'assets/index-1.js.map', bytes: 10 },
  ]);
  expect(chosen).toEqual({ kept: ['./'], later: [] });
});

test('leaves out the screenshots shown when installing, and keeps the icons', () => {
  const chosen = chooseFiles([
    { path: 'screenshots/wide.png', bytes: 100_000 },
    { path: 'icons/icon-192.png', bytes: 4000 },
  ]);
  expect(chosen).toEqual({ kept: ['./', 'icons/icon-192.png'], later: [] });
});
