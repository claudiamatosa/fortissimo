import { describe, expect, test } from 'vitest';
import tokens from './figma-tokens.json';

type Name = keyof typeof tokens.semantic;
const modes = {
  dark: tokens.semantic,
  light: { ...tokens.semantic, ...tokens.semanticLight },
};

const channel = (hex: string, at: number) => {
  const value = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

/** Words, and what they are written on. Disabled words aren't held to it. */
const PAIRS: [Name, Name[]][] = [
  [
    'text/on-dark',
    [
      'background/app',
      'surface/panel',
      'surface/dark-control',
      'surface/bar',
      'surface/bar-control',
      'surface/shortcuts',
    ],
  ],
  ['text/on-dark-secondary', ['background/app', 'surface/panel', 'surface/bar', 'surface/shortcuts']],
  ['text/on-dark-quiet', ['background/app']],
  ['text/on-dark-heading', ['background/app', 'surface/panel', 'surface/shortcuts']],
  ['text/main-on-dark', ['action/main-on-dark', 'action/main-on-dark-hover']],
  ['text/on-dark', ['action/secondary-on-dark', 'surface/footnote']],
  ['text/footnote', ['surface/footnote']],
  ['text/on-action', ['action/primary', 'action/primary-hover', 'action/record', 'text/primary', 'score/sung']],
  ['text/primary', ['surface/paper', 'surface/selected', 'action/on-dark', 'surface/repeat', 'action/play-edge']],
  ['text/secondary', ['surface/paper', 'surface/selected']],
  ['text/link', ['surface/paper']],
  ['text/on-gold', ['action/play']],
  ['action/play', ['text/primary']],
  ['status/error-text', ['status/error-background', 'surface/paper']],
];

describe.each(Object.entries(modes))('%s', (_, semantic) => {
  const colour = (name: Name) => tokens.primitives[semantic[name] as keyof typeof tokens.primitives];
  test.each(PAIRS)('%s has 7:1 on what it is written on', (words, backgrounds) => {
    for (const background of backgrounds)
      expect(contrast(colour(words), colour(background)), `${words} on ${background}`).toBeGreaterThanOrEqual(7);
  });
});
