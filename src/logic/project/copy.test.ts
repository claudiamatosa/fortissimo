import { expect, test, vi } from 'vitest';
import { isCopied, linkedFile, outdated, unlinked, withCopy } from './copy';

test('knows whether the latest version is in a file', () => {
  vi.spyOn(Date, 'now').mockReturnValue(1000);
  const song = { title: 'Winter', copy: undefined };
  expect(isCopied(song)).toBe(false);
  const copied = withCopy(song);
  expect(copied).toEqual({ title: 'Winter', copy: { at: 1000 } });
  expect(isCopied(copied)).toBe(true);
  const changed = outdated(copied);
  expect(changed.copy).toEqual({ at: 1000, changed: true });
  expect(isCopied(changed)).toBe(false);
  expect(isCopied(withCopy(changed))).toBe(true);
});

test('leaves a song as it is when there is nothing to note', () => {
  const song = { copy: undefined };
  expect(outdated(song)).toBe(song);
  const changed = { copy: { at: 1, changed: true } };
  expect(outdated(changed)).toBe(changed);
});

const file = { kind: 'file', name: 'winter.fortissimo' } as unknown as FileSystemFileHandle;

test('keeps the link to the file it is given, through later changes', () => {
  vi.spyOn(Date, 'now').mockReturnValue(1000);
  const linked = withCopy({ copy: undefined }, file);
  expect(linked.copy).toEqual({ at: 1000, file });
  expect(linkedFile(linked)).toBe(file);
  expect(linkedFile(outdated(linked))).toBe(file);
});

test('drops the link when a file is saved somewhere else', () => {
  const linked = withCopy({ copy: undefined }, file);
  expect(linkedFile(withCopy(linked))).toBeUndefined();
  expect(linkedFile({ copy: undefined })).toBeUndefined();
});

test('unlinks a song from a file that couldn’t be written, keeping what is known about its last copy', () => {
  const linked = outdated(withCopy({ copy: undefined }, file));
  expect(unlinked(linked).copy).toEqual({ at: expect.any(Number), changed: true });
  const plain = { copy: { at: 1 } };
  expect(unlinked(plain)).toBe(plain);
});
