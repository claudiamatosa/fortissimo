import { vi } from 'vitest';

interface FakeFile {
  permission?: PermissionState;
  /** Moved or deleted since it was linked. */
  gone?: boolean;
  /** No room left, or locked by another program. */
  full?: boolean;
}

/** A file on the computer that the browser can write to again, with what was written to it. */
export function fakeFile({ permission = 'granted', gone, full }: FakeFile = {}) {
  const written: Blob[] = [];
  const abort = vi.fn(async () => {});
  const link = {
    kind: 'file',
    name: 'song.fortissimo',
    requestPermission: vi.fn(async () => permission),
    getFile: vi.fn(async () => {
      if (gone) throw new DOMException('gone', 'NotFoundError');
      return new File([], 'song.fortissimo');
    }),
    createWritable: vi.fn(async () => ({
      write: async (blob: Blob) => {
        if (full) throw new DOMException('full', 'QuotaExceededError');
        written.push(blob);
      },
      close: async () => {},
      abort,
    })),
  };
  return { link: link as unknown as FileSystemFileHandle, written, abort, asked: link.requestPermission };
}
