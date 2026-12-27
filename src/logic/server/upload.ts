import type { Upload } from './client';

/**
 * XMLHttpRequest, because it is the only way to know how much has been sent. It can't refuse redirects as `fetch` does, so
 * an answer from another address isn't used. The question before it, for the limits, does refuse them.
 */
export const upload: Upload = (url, file, headers, onBytes, signal) =>
  new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const request = new XMLHttpRequest();
    const stop = () => request.abort();
    const finish = (end: () => void) => () => {
      signal.removeEventListener('abort', stop);
      end();
    };
    signal.addEventListener('abort', stop);
    request.open('POST', url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.upload.onprogress = ({ loaded }) => onBytes(loaded);
    request.onload = finish(() =>
      request.responseURL === url
        ? resolve({ status: request.status, body: request.responseText })
        : reject(new Error('Sent on to another address')),
    );
    request.onerror = finish(() => reject(new Error('The file could not be sent')));
    request.onabort = finish(() => reject(signal.reason));
    const form = new FormData();
    form.append('file', file);
    request.send(form);
  });
