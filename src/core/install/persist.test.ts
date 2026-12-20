import { expect, test, vi } from 'vitest';
import { keepSongs } from './persist';

const fakeStorage = (persisted: boolean, persist: () => Promise<boolean> = async () => true) => {
  const asked = vi.fn(persist);
  return { storage: { persisted: async () => persisted, persist: asked } as unknown as StorageManager, asked };
};
const fakeMemory = () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  } as unknown as Storage;
};

test('asks once', async () => {
  const { storage, asked } = fakeStorage(false);
  const memory = fakeMemory();
  await keepSongs(storage, memory);
  await keepSongs(storage, memory);
  expect(asked).toHaveBeenCalledTimes(1);
});

test('doesn’t ask when already kept', async () => {
  const { storage, asked } = fakeStorage(true);
  await keepSongs(storage, fakeMemory());
  expect(asked).not.toHaveBeenCalled();
});

test('is silent when refused', async () => {
  const { storage } = fakeStorage(false, async () => Promise.reject(new Error('no')));
  await expect(keepSongs(storage, fakeMemory())).resolves.toBeUndefined();
});

test('is silent without the API', async () => {
  await expect(keepSongs(undefined, fakeMemory())).resolves.toBeUndefined();
});

test('still asks when memory refuses', async () => {
  const { storage, asked } = fakeStorage(false);
  const memory = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
  } as unknown as Storage;
  await keepSongs(storage, memory);
  expect(asked).toHaveBeenCalledTimes(1);
});
