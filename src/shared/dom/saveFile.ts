import { download } from './download';

/** Over a file that is already there, through the share sheet of a phone or tablet, or as a new download. */
export type SaveWay = 'write' | 'share' | 'download';

export type SaveResult =
  | { state: 'saved'; link?: FileSystemFileHandle }
  /** A dialog was closed or permission was refused: nothing changed, and nothing went wrong. */
  | { state: 'cancelled' }
  | { state: 'failed'; link?: FileSystemFileHandle };

interface SaveOptions {
  /** With its ending. */
  name: string;
  /** Called once, and only when there is somewhere for the file to go. */
  content: () => Promise<Blob>;
  /** The file to write over, from an earlier save or from opening it. */
  link?: FileSystemFileHandle;
  /** The name of this kind of file, shown in the save dialog. */
  description: string;
}

interface PickerOptions {
  suggestedName: string;
  types: { description: string; accept: Record<string, string[]> }[];
}
type Picker = (options: PickerOptions) => Promise<FileSystemFileHandle>;
type Asking = { requestPermission?: (options: { mode: 'readwrite' }) => Promise<PermissionState> };
type Dropped = { getAsFileSystemHandle?: () => Promise<{ kind: string } | null> };

// Only in Chrome and Edge so far, so TypeScript doesn't know them.
const picker = () => (globalThis as { showSaveFilePicker?: Picker }).showSaveFilePicker;
const isNamed = (error: unknown, name: string) => error instanceof DOMException && error.name === name;
const isTouch = () => globalThis.matchMedia?.('(pointer: coarse)').matches === true;
const canShare = (file: File) => {
  try {
    return typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true;
  } catch {
    return false;
  }
};

/**
 * A mouse gets a download where a file can't be written, as the share sheet of a computer has nowhere plain to save.
 * Some browsers only share certain kinds of file, which is why this needs one to look at.
 */
export function saveWay(sample: File): SaveWay {
  if (picker()) return 'write';
  return isTouch() && canShare(sample) ? 'share' : 'download';
}

/** The file something dropped came from. This has to be asked while the drop is happening. */
export async function linkOf(item: DataTransferItem): Promise<FileSystemFileHandle | undefined> {
  try {
    const handle = await (item as Dropped).getAsFileSystemHandle?.();
    return handle?.kind === 'file' ? (handle as FileSystemFileHandle) : undefined;
  } catch {
    return undefined;
  }
}

async function chosen(pick: Picker, { name, description }: SaveOptions) {
  const ending = name.slice(name.lastIndexOf('.'));
  try {
    return await pick({
      suggestedName: name,
      types: [{ description, accept: { 'application/octet-stream': [ending] } }],
    });
  } catch (error) {
    if (isNamed(error, 'AbortError')) return undefined;
    throw error;
  }
}

/** The file to write to, once the browser allows it. A file that is gone is asked for again. */
async function writable(options: SaveOptions): Promise<FileSystemFileHandle | undefined> {
  const pick = picker();
  const { link } = options;
  if (!link) return pick && chosen(pick, options);
  // Anything but a yes: refused, or the question was closed without an answer.
  const ask = (link as Asking).requestPermission;
  if (ask && (await ask.call(link, { mode: 'readwrite' })) !== 'granted') return undefined;
  try {
    await link.getFile();
    return link;
  } catch (error) {
    if (!isNamed(error, 'NotFoundError') || !pick) throw error;
    return chosen(pick, options);
  }
}

async function write(link: FileSystemFileHandle, content: Blob) {
  // The browser writes beside the file and swaps the two at the end, so a failure leaves the file as it was.
  const stream = await link.createWritable();
  try {
    await stream.write(content);
    await stream.close();
  } catch (error) {
    await stream.abort().catch(() => {});
    throw error;
  }
}

async function shareOrDownload({ name, content }: SaveOptions): Promise<SaveResult> {
  const blob = await content();
  const file = new File([blob], name, { type: blob.type });
  if (saveWay(file) === 'share') {
    try {
      await navigator.share({ files: [file] });
      return { state: 'saved' };
    } catch (error) {
      if (isNamed(error, 'AbortError')) return { state: 'cancelled' };
      // Most often the tap was too long ago by the time the file was ready. A download needs no tap.
    }
  }
  download(name, blob);
  return { state: 'saved' };
}

/**
 * Saves a file in the best way there is here. Dialogs and permission come before the file is built, as browsers only
 * allow them right after a click or a key.
 */
export async function saveFile(options: SaveOptions): Promise<SaveResult> {
  if (!options.link && !picker()) return shareOrDownload(options).catch(() => ({ state: 'failed' }));
  let link = options.link;
  try {
    link = await writable(options);
    if (!link) return { state: 'cancelled' };
    await write(link, await options.content());
    return { state: 'saved', link };
  } catch {
    return { state: 'failed', ...(link && { link }) };
  }
}
