import { expect, test } from 'vitest';

const files = Object.keys(import.meta.glob('/src/**/*.tsx')).filter((path) => path.includes('/components/'));

test('puts every component in its own folder, inside a category', () => {
  const misplaced = files.filter((path) => !/\/components\/[a-z-]+\/([A-Z]\w+)\/\w+(\.\w+)?\.tsx$/.test(path));
  expect(misplaced).toEqual([]);
});

test('keeps a page’s components inside its components folder', () => {
  const loose = Object.keys(import.meta.glob('/src/app/pages/*/*/**/*.tsx')).filter(
    (path) => !/\/pages\/[^/]+\/components\//.test(path),
  );
  expect(loose).toEqual([]);
});

test('leaves only the entry points loose in the app folder, and nothing loose in shared', () => {
  const entries = ['App.tsx', 'App.test.tsx', 'Root.tsx', 'main.tsx'].map((name) => `/src/app/${name}`);
  const app = Object.keys(import.meta.glob(['/src/app/*.{ts,tsx,css}'])).filter((path) => !entries.includes(path));
  const shared = Object.keys(import.meta.glob(['/src/shared/*.{ts,tsx,css}']));
  expect([...app, ...shared]).toEqual([]);
});
