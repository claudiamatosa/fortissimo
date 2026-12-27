import { createEvent, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { ACCEPTED_FILES } from '@/logic/project/sources';
import * as camera from '@/shared/dom/camera';
import { renderInApp } from '@/test/renderInApp';
import { DropZone } from './DropZone';

afterEach(() => {
  vi.restoreAllMocks();
});

const song = new File(['x'], 'Song.FLAC');
const notes = new File(['x'], 'notes.txt');
const setUp = () => {
  const onFiles = vi.fn();
  const onSaved = vi.fn();
  return {
    ...renderInApp(<DropZone accept={ACCEPTED_FILES} onFiles={onFiles} onSaved={onSaved} />),
    onFiles,
    onSaved,
    zone: screen.getByRole('group', { name: 'Add a recording or sheet music' }),
  };
};

// jsdom has no drag events, so it drops relatedTarget.
const dragTo = (zone: HTMLElement, relatedTarget: Element) =>
  fireEvent(zone, Object.defineProperty(createEvent.dragLeave(zone), 'relatedTarget', { value: relatedTarget }));

test('accepts a dropped song', () => {
  const { zone, onFiles } = setUp();
  fireEvent.dragOver(zone);
  expect(zone).toHaveTextContent('Drop to add your music');
  fireEvent.drop(zone, { dataTransfer: { files: [song] } });
  expect(onFiles).toHaveBeenCalledExactlyOnceWith([song]);
  expect(zone).toHaveTextContent('Drag and drop a song or sheet music');
});

test('turns down other files, then accepts a good one', async () => {
  const { user, onFiles } = setUp();
  await user.upload(screen.getByLabelText('Choose a file'), notes);
  expect(screen.getByRole('alert')).toHaveTextContent('I can’t use that kind of file');
  expect(onFiles).not.toHaveBeenCalled();
  await user.upload(screen.getByLabelText('Choose a file'), song);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(onFiles).toHaveBeenCalledExactlyOnceWith([song]);
});

test('only resets when the drag really leaves', () => {
  const { zone } = setUp();
  fireEvent.dragOver(zone);
  dragTo(zone, screen.getByRole('heading', { level: 2 }));
  expect(zone).toHaveTextContent('Drop to add your music');
  dragTo(zone, document.body);
  expect(zone).toHaveTextContent('Drag and drop a song or sheet music');
});

test('ignores a drop without a file', () => {
  const { zone, onFiles } = setUp();
  fireEvent.drop(zone, { dataTransfer: { files: [] } });
  expect(onFiles).not.toHaveBeenCalled();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('accepts sheet music as MusicXML, plain or compressed', async () => {
  const { user, onFiles } = setUp();
  for (const name of ['Ode.musicxml', 'Ode.MXL', 'Ode.xml']) {
    const file = new File(['x'], name);
    await user.upload(screen.getByLabelText('Choose a file'), file);
    expect(onFiles).toHaveBeenLastCalledWith([file]);
  }
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('opens a saved song, dropped or chosen', async () => {
  const { user, zone, onFiles, onSaved } = setUp();
  const saved = new File(['x'], 'Song.fortissimo');
  fireEvent.drop(zone, { dataTransfer: { files: [saved] } });
  expect(onSaved).toHaveBeenLastCalledWith(saved);
  await user.upload(screen.getByLabelText('Open saved music'), saved);
  expect(onSaved).toHaveBeenCalledTimes(2);
  expect(onFiles).not.toHaveBeenCalled();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('gives the link to a dropped saved song, in browsers that can write to it again', async () => {
  const { zone, onSaved } = setUp();
  const saved = new File(['x'], 'Song.fortissimo');
  const link = { kind: 'file' } as unknown as FileSystemFileHandle;
  const items = [{ kind: 'file', getAsFileSystemHandle: async () => link }];
  fireEvent.drop(zone, { dataTransfer: { files: [saved], items } });
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith(saved, link));
});

test('finds the dropped file among other things that came with it, such as the name as text', async () => {
  const { zone, onSaved } = setUp();
  const saved = new File(['x'], 'Song.fortissimo');
  const link = { kind: 'file' } as unknown as FileSystemFileHandle;
  const items = [
    { kind: 'string', getAsFileSystemHandle: async () => null },
    { kind: 'file', getAsFileSystemHandle: async () => link },
  ];
  fireEvent.drop(zone, { dataTransfer: { files: [saved], items } });
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith(saved, link));
});

test('doesn’t ask where dropped text came from', async () => {
  const { zone, onSaved } = setUp();
  const saved = new File(['x'], 'Song.fortissimo');
  const asked = vi.fn(async () => ({ kind: 'file' }));
  fireEvent.drop(zone, { dataTransfer: { files: [saved], items: [{ kind: 'string', getAsFileSystemHandle: asked }] } });
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith(saved));
  expect(asked).not.toHaveBeenCalled();
});

test('takes a photo of sheet music where the camera can open', async () => {
  vi.spyOn(camera, 'opensCamera').mockReturnValue(true);
  const { user, onFiles } = setUp();
  const photo = screen.getByLabelText('Take a photo of sheet music');
  expect(photo).toHaveAttribute('capture', 'environment');
  const picture = new File(['x'], 'image.jpg', { type: 'image/jpeg' });
  await user.upload(photo, picture);
  expect(onFiles).toHaveBeenCalledExactlyOnceWith([picture]);
});

test('has no photo button where the camera cannot open', () => {
  vi.spyOn(camera, 'opensCamera').mockReturnValue(false);
  setUp();
  expect(screen.queryByLabelText('Take a photo of sheet music')).not.toBeInTheDocument();
});

test('takes several pictures of pages at once', async () => {
  const { user, onFiles } = setUp();
  const pages = [new File(['x'], 'page-1.png'), new File(['x'], 'page-2.png')];
  await user.upload(screen.getByLabelText('Choose a file'), pages);
  expect(onFiles).toHaveBeenCalledExactlyOnceWith(pages);
});
