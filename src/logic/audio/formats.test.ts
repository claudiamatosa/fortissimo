import { expect, test } from 'vitest';
import { ACCEPTED_AUDIO, isAudioFile, withoutExtension } from './formats';

test.each(['mp3', 'wav', 'm4a', 'aac', 'flac', 'ogg', 'opus'])('accepts .%s files, whatever the case', (extension) => {
  expect(isAudioFile(`My Song.${extension}`)).toBe(true);
  expect(isAudioFile(`My Song.${extension.toUpperCase()}`)).toBe(true);
  expect(ACCEPTED_AUDIO.split(',')).toContain(`.${extension}`);
});

test.each(['notes.txt', 'song.mp3.zip', 'mp3', 'score.musicxml', 'song.fortissimo'])('turns down %s', (name) => {
  expect(isAudioFile(name)).toBe(false);
});

test('names a song without its extension', () => {
  expect(withoutExtension('My Song.FLAC')).toBe('My Song');
  expect(withoutExtension('Vol. 2 - Intro.m4a')).toBe('Vol. 2 - Intro');
  expect(withoutExtension('No. 5')).toBe('No. 5');
});
