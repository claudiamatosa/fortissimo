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

test('asks once in a browser tab', async () => {
  const { storage, asked } = fakeStorage(false);
  const memory = fakeMemory();
  await keepSongs(storage, memory, false);
  await keepSongs(storage, memory, false);
  expect(asked).toHaveBeenCalledTimes(1);
});

test('asks again once installed, after a refusal in the browser tab', async () => {
  const { storage, asked } = fakeStorage(false, async () => false);
  const memory = fakeMemory();
  await keepSongs(storage, memory, false);
  await keepSongs(storage, memory, true);
  expect(asked).toHaveBeenCalledTimes(2);
});

test('doesn’t ask the installed app when already kept', async () => {
  const { storage, asked } = fakeStorage(true);
  await keepSongs(storage, fakeMemory(), true);
  expect(asked).not.toHaveBeenCalled();
});

test('reads the display mode when not told whether the app is installed', async () => {
  const { storage, asked } = fakeStorage(false);
  const memory = fakeMemory();
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(display-mode: standalone)' }));
  try {
    await keepSongs(storage, memory);
    await keepSongs(storage, memory);
    expect(asked).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
  }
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

test('still asks when reading the browser storage itself is refused', async () => {
  const { storage, asked } = fakeStorage(false);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => {
      throw new DOMException('blocked', 'SecurityError');
    },
  });
  try {
    await expect(keepSongs(storage)).resolves.toBeUndefined();
    expect(asked).toHaveBeenCalledTimes(1);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('is silent when reading navigator.storage is refused', async () => {
  vi.stubGlobal('navigator', {
    get storage() {
      throw new DOMException('blocked', 'SecurityError');
    },
  });
  try {
    await expect(keepSongs()).resolves.toBeUndefined();
  } finally {
    vi.unstubAllGlobals();
  }
});
