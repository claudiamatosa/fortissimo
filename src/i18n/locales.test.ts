import { parse } from '@formatjs/icu-messageformat-parser';
import { expect, test } from 'vitest';
import { chooseLocale, loadLocale } from './locales';

const files = import.meta.glob<Record<string, string>>('./*.json', { eager: true, import: 'default' });
const english = files['./en.json'];
const argumentsOf = (message: string) =>
  [...new Set(message.match(/\{\s*\w+/g) ?? [])].map((a) => a.slice(1).trim()).sort();

test('uses the closest language we have', () => {
  expect(chooseLocale(['pt-BR', 'en'], ['en', 'pt'])).toBe('pt');
  expect(chooseLocale(['fr', 'pt-PT'], ['en', 'pt', 'pt-PT'])).toBe('pt-PT');
  expect(chooseLocale(['is'], ['en', 'pt'])).toBe('en');
});

test.each(Object.keys(files))('%s has every message, with the same placeholders', (file) => {
  expect(Object.keys(files[file]).sort()).toEqual(Object.keys(english).sort());
  for (const [id, message] of Object.entries(files[file])) {
    expect(() => parse(message), id).not.toThrow();
    const simple = (m: string) => argumentsOf(m).filter((a) => argumentsOf(english[id]).includes(a));
    expect(simple(message), id).toEqual(simple(english[id]));
  }
});

test('every message is used', () => {
  const sources = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.*'], {
    eager: true,
    query: '?raw',
    import: 'default',
  });
  const code = Object.values(sources).join('\n');
  // Ids built from data, such as `failure.${reason}.title`.
  const dynamic =
    /^(failure|difficulty|note|track|processing|accidental|length|restLength|value|jump|change|sign|symbols?|panel\.ends|save|tempo|repeat|pieces\.level|credit|songs\.(column|from|filterBy)|export|record\.problem|message\.(hold|break))\.?/;
  expect(Object.keys(english).filter((id) => !dynamic.test(id) && !code.includes(`'${id}'`))).toEqual([]);
});

test('loads English for a language we do not have', async () => {
  history.replaceState(null, '', '?lang=is');
  expect(await loadLocale()).toEqual({ locale: 'en', messages: english });
});

test('loads the pretend language while developing', async () => {
  history.replaceState(null, '', '?lang=en-XA');
  const { locale, messages } = await loadLocale();
  expect(locale).toBe('en-XA');
  expect(Object.keys(messages)).toEqual(Object.keys(english));
});
