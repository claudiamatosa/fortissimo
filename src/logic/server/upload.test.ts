import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { upload } from './upload';

class FakeRequest {
  static last: FakeRequest;
  upload: { onprogress?: (event: { loaded: number }) => void } = {};
  status = 0;
  responseURL = 'https://scores.example.org/files';
  responseText = '';
  onload?: () => void;
  onerror?: () => void;
  onabort?: () => void;
  open = vi.fn();
  setRequestHeader = vi.fn();
  send = vi.fn();
  abort = vi.fn(() => this.onabort?.());
  constructor() {
    FakeRequest.last = this;
  }
}
beforeEach(() => vi.stubGlobal('XMLHttpRequest', FakeRequest));
afterEach(() => vi.unstubAllGlobals());

const file = new File(['music'], 'song.mp3');
const start = (signal = new AbortController().signal) => {
  const sent: number[] = [];
  const result = upload(
    'https://scores.example.org/files',
    file,
    { Authorization: 'Bearer k' },
    (n) => sent.push(n),
    signal,
  );
  return { result, sent, request: FakeRequest.last };
};

test('sends the file as a form and reports the bytes', async () => {
  const { result, sent, request } = start();
  expect(request.open).toHaveBeenCalledWith('POST', 'https://scores.example.org/files');
  expect(request.setRequestHeader).toHaveBeenCalledWith('Authorization', 'Bearer k');
  expect((request.send.mock.calls[0][0] as FormData).get('file')).toMatchObject({ name: 'song.mp3' });
  request.upload.onprogress!({ loaded: 3 });
  Object.assign(request, { status: 201, responseText: '{"id":"f"}' });
  request.onload!();
  await expect(result).resolves.toEqual({ status: 201, body: '{"id":"f"}' });
  expect(sent).toEqual([3]);
});

test('uses no answer from another address', async () => {
  const { result, request } = start();
  Object.assign(request, { status: 201, responseURL: 'https://elsewhere.example/files' });
  request.onload!();
  await expect(result).rejects.toThrow('another address');
});

test('fails when the server can’t be reached', async () => {
  const { result, request } = start();
  request.onerror!();
  await expect(result).rejects.toThrow('could not be sent');
});

test('stops sending with the signal', async () => {
  const controller = new AbortController();
  const { result, request } = start(controller.signal);
  controller.abort();
  await expect(result).rejects.toMatchObject({ name: 'AbortError' });
  expect(request.abort).toHaveBeenCalledOnce();
});
