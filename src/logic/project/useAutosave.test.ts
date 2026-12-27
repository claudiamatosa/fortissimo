import { act, renderHook } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import { sampleProject } from '@/test/projects';
import type { Library } from './library';
import type { Project } from './types';
import { useAutosave } from './useAutosave';

/** A library whose saves finish when the test says so. */
function setUp(first?: Project, makeRoom?: () => Promise<boolean>) {
  const saves: { project: Project; finish: () => void; fail: (e: Error) => void }[] = [];
  const save = vi.fn<Library['save']>(
    (project) => new Promise((finish, fail) => saves.push({ project, finish, fail })),
  );
  const library = { save } as unknown as Library;
  const view = renderHook(({ project }) => useAutosave(library, project, makeRoom), {
    initialProps: { project: first },
  });
  return { ...view, saves, change: (project?: Project) => view.rerender({ project }) };
}
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

test('saves a new song, then every change', async () => {
  const { result, saves, change } = setUp();
  expect(result.current.status).toBe('saved');
  const song = sampleProject();
  change(song);
  expect(result.current.status).toBe('saving');
  expect(saves[0].project).toBe(song);
  await act(async () => saves[0].finish());
  expect(result.current.status).toBe('saved');
  change({ ...song, title: 'Changed' });
  expect(saves).toHaveLength(2);
});

test('saves only the latest of several quick changes', async () => {
  const { saves, change } = setUp(sampleProject({ title: '1' }));
  change(sampleProject({ title: '2' }));
  change(sampleProject({ title: '3' }));
  expect(saves).toHaveLength(1);
  await act(async () => saves[0].finish());
  expect(saves.map((s) => s.project.title)).toEqual(['1', '3']);
});

test('finishes saving one song after another is opened', async () => {
  const { saves, change } = setUp(sampleProject({ id: 'a', title: '1' }));
  change(sampleProject({ id: 'a', title: '2' }));
  change(sampleProject({ id: 'b' }));
  await act(async () => saves[0].finish());
  await act(async () => saves[1].finish());
  expect(saves.map((s) => `${s.project.id} ${s.project.title}`)).toEqual(['a 1', 'a 2', 'b Winter Song']);
});

test('does not save a song that was only opened', () => {
  const { result, saves, change } = setUp();
  const song = sampleProject();
  result.current.alreadySaved(song);
  change(song);
  expect(saves).toHaveLength(0);
});

test.each([
  [new DOMException('', 'QuotaExceededError'), 'no-space'],
  [new DOMException('', 'SecurityError'), 'blocked'],
])('says when saving fails with %s, and can try again', async (error, status) => {
  const { result, saves } = setUp(sampleProject());
  await act(async () => saves[0].fail(error));
  expect(result.current.status).toBe(status);
  act(() => void result.current.retry());
  await act(async () => saves[1].finish());
  expect(result.current.status).toBe('saved');
});

test('lets go of a song that was deleted', async () => {
  const { result, saves } = setUp(sampleProject());
  await act(async () => saves[0].fail(new Error('full')));
  act(() => result.current.forget('winter'));
  await act(async () => result.current.retry());
  expect(saves).toHaveLength(1);
  expect(result.current.status).toBe('saved');
});

test('makes room once when the browser is full, before troubling anyone', async () => {
  const makeRoom = vi.fn(async () => true);
  const { result, saves } = setUp(sampleProject(), makeRoom);
  await act(async () => saves[0].fail(new DOMException('', 'QuotaExceededError')));
  expect(makeRoom).toHaveBeenCalledOnce();
  expect(result.current.status).toBe('saving');
  await act(async () => saves[1].finish());
  expect(result.current.status).toBe('saved');
});

test('says there is no space when making room was not enough', async () => {
  const { result, saves } = setUp(sampleProject(), async () => true);
  await act(async () => saves[0].fail(new DOMException('', 'QuotaExceededError')));
  await act(async () => saves[1].fail(new DOMException('', 'QuotaExceededError')));
  expect(saves).toHaveLength(2);
  expect(result.current.status).toBe('no-space');
});
