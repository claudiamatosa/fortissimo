import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { FileButton } from './FileButton';

test('hands over the chosen file, and the same one again', async () => {
  const onFile = vi.fn();
  render(
    <FileButton accept=".mp3" icon="upload" onFile={onFile}>
      Choose file
    </FileButton>,
  );
  const input = screen.getByLabelText<HTMLInputElement>('Choose file');
  expect(input).toHaveAttribute('accept', '.mp3');
  const file = new File(['x'], 'song.mp3');
  await userEvent.upload(input, file);
  expect(input.value).toBe('');
  await userEvent.upload(input, file);
  expect(onFile.mock.calls).toEqual([[file], [file]]);
});

test('lets every file be chosen on an iPhone, where files with endings such as .musicxml are greyed out', () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)');
  render(
    <FileButton accept=".musicxml,.pdf" onFile={vi.fn()}>
      Choose file
    </FileButton>,
  );
  expect(screen.getByLabelText('Choose file')).not.toHaveAttribute('accept');
  vi.restoreAllMocks();
});

const linkedTo = (file: File) => ({ kind: 'file', getFile: async () => file }) as unknown as FileSystemFileHandle;
const linkedButton = (onFile = vi.fn()) => {
  render(
    <FileButton linked accept=".fortissimo" onFile={onFile}>
      Open saved music
    </FileButton>,
  );
  return { onFile, input: screen.getByLabelText<HTMLInputElement>('Open saved music') };
};

test('hands over the link to the file as well, in browsers that can write to it again', async () => {
  const file = new File(['x'], 'song.fortissimo');
  const link = linkedTo(file);
  const picker = vi.fn(async () => [link]);
  vi.stubGlobal('showOpenFilePicker', picker);
  const { onFile } = linkedButton();
  await userEvent.click(screen.getByText('Open saved music'));
  expect(picker).toHaveBeenCalledWith({ types: [{ accept: { 'application/octet-stream': ['.fortissimo'] } }] });
  expect(onFile).toHaveBeenCalledExactlyOnceWith(file, link);
  vi.unstubAllGlobals();
});

test('does nothing when the window for choosing a linked file is closed', async () => {
  vi.stubGlobal('showOpenFilePicker', async () => {
    throw new DOMException('closed', 'AbortError');
  });
  const { onFile } = linkedButton();
  await userEvent.click(screen.getByText('Open saved music'));
  expect(onFile).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

test('chooses a file the usual way where links aren’t available, or when asking for one fails', async () => {
  const file = new File(['x'], 'song.fortissimo');
  const { onFile, input } = linkedButton();
  await userEvent.upload(input, file);
  expect(onFile).toHaveBeenCalledExactlyOnceWith(file);
  vi.stubGlobal('showOpenFilePicker', async () => {
    throw new TypeError('not these types');
  });
  const opened = vi.fn();
  input.showPicker = opened;
  await userEvent.click(screen.getByText('Open saved music'));
  await vi.waitFor(() => expect(opened).toHaveBeenCalledOnce());
  vi.unstubAllGlobals();
});

test('opens the usual file window when the chosen file can’t be read', async () => {
  const link = { kind: 'file', getFile: () => Promise.reject(new DOMException('gone', 'NotFoundError')) };
  vi.stubGlobal('showOpenFilePicker', async () => [link]);
  const { onFile, input } = linkedButton();
  const opened = vi.fn();
  input.showPicker = opened;
  await userEvent.click(screen.getByText('Open saved music'));
  await vi.waitFor(() => expect(opened).toHaveBeenCalledOnce());
  expect(onFile).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

test('doesn’t open another file window when something fails after the file is handed over', async () => {
  // Vitest fails a run on errors nobody caught, and this one is meant to stay uncaught.
  const watching = process.listeners('unhandledRejection');
  process.removeAllListeners('unhandledRejection');
  const uncaught = vi.fn();
  process.on('unhandledRejection', uncaught);
  try {
    vi.stubGlobal('showOpenFilePicker', async () => [linkedTo(new File(['x'], 'song.fortissimo'))]);
    const failure = new Error('not a song');
    const { onFile, input } = linkedButton(
      vi.fn(() => {
        throw failure;
      }),
    );
    const opened = vi.fn();
    input.showPicker = opened;
    await userEvent.click(screen.getByText('Open saved music'));
    await vi.waitFor(() => expect(uncaught).toHaveBeenCalledOnce());
    expect(uncaught.mock.calls[0][0]).toBe(failure);
    expect(onFile).toHaveBeenCalledOnce();
    expect(opened).not.toHaveBeenCalled();
  } finally {
    process.removeAllListeners('unhandledRejection');
    for (const listener of watching) process.on('unhandledRejection', listener);
    vi.unstubAllGlobals();
  }
});

test('uses the usual file window from then on when asking for a link fails and that window can’t be opened from code', async () => {
  const picker = vi.fn(async () => {
    throw new DOMException('not here', 'SecurityError');
  });
  vi.stubGlobal('showOpenFilePicker', picker);
  const { onFile, input } = linkedButton();
  input.showPicker = () => {
    throw new DOMException('needs a press', 'NotAllowedError');
  };
  await userEvent.click(screen.getByText('Open saved music'));
  await userEvent.click(screen.getByText('Open saved music'));
  expect(picker).toHaveBeenCalledOnce();
  const file = new File(['x'], 'song.fortissimo');
  await userEvent.upload(input, file);
  expect(onFile).toHaveBeenCalledExactlyOnceWith(file);
  vi.unstubAllGlobals();
});
