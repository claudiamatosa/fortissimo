import type { Upload } from './client';

/** XMLHttpRequest, because it is the only way to know how much has been sent. */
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
    request.onload = finish(() => resolve({ status: request.status, body: request.responseText }));
    request.onerror = finish(() => reject(new Error('The file could not be sent')));
    request.onabort = finish(() => reject(signal.reason));
    const form = new FormData();
    form.append('file', file);
    request.send(form);
  });
