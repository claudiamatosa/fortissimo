import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import * as downloads from './download';
import { linkOf, saveFile, saveWay } from './saveFile';

const content = new Blob(['song'], { type: 'application/octet-stream' });
const error = (name: string) => new DOMException(name, name);

interface Fake {
  permission?: PermissionState;
  /** Moved or deleted since it was linked. */
  gone?: boolean;
  /** No room left, or locked by another program. */
  full?: boolean;
}

function fakeFile({ permission = 'granted', gone, full }: Fake = {}) {
  const written: Blob[] = [];
  const abort = vi.fn(async () => {});
  const link = {
    kind: 'file',
    name: 'song.fortissimo',
    requestPermission: vi.fn(async () => permission),
    getFile: vi.fn(async () => {
      if (gone) throw error('NotFoundError');
      return new File([], 'song.fortissimo');
    }),
    createWritable: vi.fn(async () => ({
      write: async (blob: Blob) => {
        if (full) throw error('QuotaExceededError');
        written.push(blob);
      },
      close: async () => {},
      abort,
    })),
  };
  return { link: link as unknown as FileSystemFileHandle, written, abort, asked: link.requestPermission };
}

const build = () => vi.fn(async () => content);
const options = (more: { link?: FileSystemFileHandle; content?: () => Promise<Blob> } = {}) => ({
  name: 'song.fortissimo',
  description: 'fortissimo song',
  content: build(),
  ...more,
});

let downloaded: string[];
const withPicker = (pick: () => Promise<FileSystemFileHandle>) => {
  const picker = vi.fn(pick);
  vi.stubGlobal('showSaveFilePicker', picker);
  return picker;
};
const withTouch = (isTouch: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: isTouch && query === '(pointer: coarse)' }));
const withShare = (share: () => Promise<void>, accepts = true) => {
  const sharing = vi.fn(share);
  vi.stubGlobal('navigator', { canShare: () => accepts, share: sharing });
  return sharing;
};

beforeEach(() => {
  downloaded = [];
  vi.spyOn(downloads, 'download').mockImplementation((name) => void downloaded.push(name));
  withTouch(false);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('writes over the linked file', async () => {
  const picker = withPicker(async () => fakeFile().link);
  const { link, written } = fakeFile();
  expect(await saveFile(options({ link }))).toEqual({ state: 'saved', link });
  expect(written).toEqual([content]);
  expect(picker).not.toHaveBeenCalled();
  expect(downloaded).toEqual([]);
});

test('asks where to save without a link, and returns the new link', async () => {
  const { link, written } = fakeFile();
  const picker = withPicker(async () => link);
  expect(await saveFile(options())).toEqual({ state: 'saved', link });
  expect(written).toEqual([content]);
  expect(picker).toHaveBeenCalledWith({
    suggestedName: 'song.fortissimo',
    types: [{ description: 'fortissimo song', accept: { 'application/octet-stream': ['.fortissimo'] } }],
  });
});

test('asks for permission before the file is built, and a refusal is cancelled', async () => {
  withPicker(async () => fakeFile().link);
  const { link, written, asked } = fakeFile({ permission: 'denied' });
  const making = build();
  expect(await saveFile(options({ link, content: making }))).toEqual({ state: 'cancelled' });
  expect(asked).toHaveBeenCalledWith({ mode: 'readwrite' });
  expect(making).not.toHaveBeenCalled();
  expect(written).toEqual([]);
});

test('opens the save dialog again when the linked file is gone', async () => {
  const fresh = fakeFile();
  const picker = withPicker(async () => fresh.link);
  const { link } = fakeFile({ gone: true });
  expect(await saveFile(options({ link }))).toEqual({ state: 'saved', link: fresh.link });
  expect(picker).toHaveBeenCalledOnce();
  expect(fresh.written).toEqual([content]);
});

test('a closed save dialog is cancelled', async () => {
  withPicker(async () => {
    throw error('AbortError');
  });
  const making = build();
  expect(await saveFile(options({ content: making }))).toEqual({ state: 'cancelled' });
  expect(making).not.toHaveBeenCalled();
  expect(downloaded).toEqual([]);
});

test('a write that fails is failed, keeps the link and leaves the file as it was', async () => {
  withPicker(async () => fakeFile().link);
  const { link, abort } = fakeFile({ full: true });
  expect(await saveFile(options({ link }))).toEqual({ state: 'failed', link });
  expect(abort).toHaveBeenCalledOnce();
  expect(downloaded).toEqual([]);
});

test('a file that can’t be built is failed', async () => {
  withPicker(async () => fakeFile().link);
  const { link, written } = fakeFile();
  const making = vi.fn(async () => {
    throw new Error('no memory');
  });
  expect(await saveFile(options({ link, content: making }))).toEqual({ state: 'failed', link });
  expect(written).toEqual([]);
});

test('shares on a touch device that accepts the file', async () => {
  withTouch(true);
  const sharing = withShare(async () => {});
  expect(await saveFile(options())).toEqual({ state: 'saved' });
  const [{ files }] = sharing.mock.calls[0] as unknown as [{ files: File[] }];
  expect(files.map((file) => [file.name, file.size])).toEqual([['song.fortissimo', 4]]);
  expect(downloaded).toEqual([]);
});

test('a closed share sheet is cancelled', async () => {
  withTouch(true);
  withShare(async () => {
    throw error('AbortError');
  });
  expect(await saveFile(options())).toEqual({ state: 'cancelled' });
  expect(downloaded).toEqual([]);
});

test('downloads when sharing is refused for taking too long', async () => {
  withTouch(true);
  withShare(async () => {
    throw error('NotAllowedError');
  });
  expect(await saveFile(options())).toEqual({ state: 'saved' });
  expect(downloaded).toEqual(['song.fortissimo']);
});

test('downloads on a touch device that doesn’t share this kind of file', async () => {
  withTouch(true);
  const sharing = withShare(async () => {}, false);
  expect(await saveFile(options())).toEqual({ state: 'saved' });
  expect(sharing).not.toHaveBeenCalled();
  expect(downloaded).toEqual(['song.fortissimo']);
});

test('downloads with a mouse, even where sharing exists', async () => {
  const sharing = withShare(async () => {});
  expect(await saveFile(options())).toEqual({ state: 'saved' });
  expect(sharing).not.toHaveBeenCalled();
  expect(downloaded).toEqual(['song.fortissimo']);
});

test('downloads where neither writing nor sharing is available', async () => {
  vi.stubGlobal('navigator', {});
  expect(await saveFile(options())).toEqual({ state: 'saved' });
  expect(downloaded).toEqual(['song.fortissimo']);
});

test('the way to save is writing, then sharing, then a download', () => {
  const sample = new File(['x'], 'song.fortissimo');
  vi.stubGlobal('navigator', {});
  expect(saveWay(sample)).toBe('download');
  withTouch(true);
  withShare(async () => {});
  expect(saveWay(sample)).toBe('share');
  withPicker(async () => fakeFile().link);
  expect(saveWay(sample)).toBe('write');
});

test('a dropped file gives its link, and anything else gives none', async () => {
  const { link } = fakeFile();
  const item = (handle?: unknown) =>
    ({ ...(handle !== undefined && { getAsFileSystemHandle: async () => handle }) }) as unknown as DataTransferItem;
  expect(await linkOf(item(link))).toBe(link);
  expect(await linkOf(item({ kind: 'directory' }))).toBeUndefined();
  expect(await linkOf(item(null))).toBeUndefined();
  expect(await linkOf(item())).toBeUndefined();
});
