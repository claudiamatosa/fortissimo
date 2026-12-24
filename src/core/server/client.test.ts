import { expect, test, vi } from 'vitest';
import { type Parts, readLimits, runJob, type ServerUpdate, type Upload } from './client';

const server = { address: 'https://scores.example.org', key: 'example-key' };
const LIMITS = { limits: { fileBytes: 1000, files: 3 } };
const job = (fields: object) => ({ job: { id: 'job-1', state: 'RUNNING', step: null, fraction: 0, ...fields } });
const DONE = job({ state: 'DONE' });
const SHEET = { job: { result: { musicXml: '<score/>', hardToRead: false } } };
const RECORDING = { job: { result: { notes: [1], beats: { bpm: 90 }, backingUrl: '/files/backing-1' } } };
const file = (size = 100, name = 'song.mp3') => new File([new Uint8Array(size)], name);

type Answer = object | number | Error;

/** A server that gives these answers in order, one for each question. Uploads always work unless `sent` is given. */
function setUp(
  answers: Answer[],
  sent: { status: number; body: string } | Error = { status: 201, body: '{"id":"f"}' },
) {
  const asked: { url: string; init: RequestInit; query: string; variables: unknown }[] = [];
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    const { query = '', variables } = init.body ? JSON.parse(String(init.body)) : {};
    asked.push({ url, init, query, variables });
    if (query.includes('cancelJob')) return Response.json({ data: { cancelJob: { id: 'job-1' } } });
    const answer = answers.shift();
    if (answer === undefined) throw new Error('No answer left');
    if (answer instanceof Error) throw answer;
    if (answer instanceof Response) return answer;
    return typeof answer === 'number'
      ? new Response('', { status: answer })
      : Response.json('errors' in answer ? answer : { data: answer });
  });
  const upload = vi.fn<Upload>(async (_url, chosen, _headers, onBytes) => {
    if (sent instanceof Error) throw sent;
    onBytes(chosen.size + 200);
    return sent;
  });
  const wait = vi.fn(async (_ms: number, signal: AbortSignal) => signal.throwIfAborted());
  const parts: Parts = { fetch: fetch as unknown as typeof globalThis.fetch, upload, wait };
  const updates: ServerUpdate[] = [];
  const controller = new AbortController();
  const run = (kind: 'recording' | 'sheet' = 'sheet', files = [file()]) =>
    runJob(parts, server, kind, files, (update) => updates.push(update), controller.signal);
  const isCancelled = () => asked.some(({ query }) => query.includes('cancelJob'));
  return { parts, asked, upload, wait, updates, controller, run, isCancelled };
}

test('sends the key to the server, and nothing the browser keeps', async () => {
  const { parts, asked } = setUp([LIMITS]);
  expect(await readLimits(parts, server, new AbortController().signal)).toEqual(LIMITS.limits);
  expect(asked[0].url).toBe('https://scores.example.org/graphql');
  expect(asked[0].init).toMatchObject({
    headers: { Authorization: 'Bearer example-key' },
    credentials: 'omit',
    redirect: 'error',
  });
});

test('sends no key to a server that needs none', async () => {
  const { parts, asked } = setUp([LIMITS]);
  await readLimits(parts, { address: server.address }, new AbortController().signal);
  expect(asked[0].init.headers).not.toHaveProperty('Authorization');
});

test.each([
  [new TypeError('Failed to fetch'), 'server-offline'],
  [401, 'server-key'],
  [429, 'server-busy'],
  [503, 'server-offline'],
  [404, 'server-failed'],
  [{ hello: 'world' }, 'server-failed'],
  [new Response('<!doctype html>'), 'server-failed'],
  [{ errors: [{ message: 'no' }] }, 'server-failed'],
])('explains why a server can’t be used: %s', async (answer, reason) => {
  const { parts } = setUp([answer]);
  await expect(readLimits(parts, server, new AbortController().signal)).rejects.toMatchObject({ reason });
});

test('makes a score from a recording, and fetches the backing with the key', async () => {
  const { run, updates, asked } = setUp([
    LIMITS,
    job({ state: 'QUEUED', position: 2 }),
    job({ step: 'TOOLS', fraction: 0.5 }),
    job({ step: 'SEPARATE', fraction: 0.25 }),
    DONE,
    RECORDING,
    new Response(new Uint8Array([1, 2, 3])),
  ]);
  const result = await run('recording');
  expect(result).toMatchObject({ notes: [1], beats: { bpm: 90 } });
  expect('backing' in result && [...new Uint8Array(result.backing)]).toEqual([1, 2, 3]);
  expect(updates).toEqual([
    { step: 'tools', fraction: 0, sending: { done: 0, total: 100 } },
    // The form around the file isn't counted.
    { step: 'tools', fraction: 0.8, sending: { done: 100, total: 100 } },
    { step: 'tools', fraction: 0.8, sent: true },
    { step: 'tools', fraction: 0.8, queue: 2 },
    { step: 'tools', fraction: 0.9 },
    { step: 'separate', fraction: 0.25 },
    { step: 'score', fraction: 0 },
  ]);
  expect(asked[1].variables).toEqual({ file: 'f' });
  expect(asked.at(-1)).toMatchObject({
    url: 'https://scores.example.org/files/backing-1',
    init: { headers: { Authorization: 'Bearer example-key' } },
  });
});

test('sends pages in order and counts them together', async () => {
  const { run, upload, updates, asked } = setUp([LIMITS, job({ step: 'PAGES', fraction: 0.5, pages: 2 }), DONE, SHEET]);
  expect(await run('sheet', [file(100, 'a.png'), file(300, 'b.png')])).toEqual({
    musicXml: '<score/>',
    hardToRead: false,
  });
  expect(upload.mock.calls.map(([, { name }]) => name)).toEqual(['a.png', 'b.png']);
  expect(updates.map(({ sending }) => sending?.done).filter((done) => done !== undefined)).toEqual([0, 100, 100, 400]);
  expect(updates.at(-1)).toEqual({ step: 'pages', fraction: 0.5, pages: 2 });
  expect(asked[1].variables).toEqual({ files: ['f', 'f'] });
});

test.each([
  ['a file', [file(2000)]],
  ['the number of files', [file(), file(), file(), file()]],
])('sends nothing when %s is over the limit', async (_, files) => {
  const { run, upload } = setUp([LIMITS]);
  await expect(run('sheet', files)).rejects.toMatchObject({ reason: 'too-large' });
  expect(upload).not.toHaveBeenCalled();
});

test.each([
  [new Error('lost'), 'server-offline'],
  [{ status: 413, body: '' }, 'too-large'],
  [{ status: 507, body: '' }, 'server-busy'],
  [{ status: 201, body: 'fine' }, 'server-failed'],
  [{ status: 201, body: '{}' }, 'server-failed'],
])('explains an upload that didn’t work', async (sent, reason) => {
  await expect(setUp([LIMITS], sent).run()).rejects.toMatchObject({ reason });
});

test('says that the server is busy when the queue is full', async () => {
  const { run } = setUp([LIMITS, { errors: [{ extensions: { code: 'QUEUE_FULL' } }] }]);
  await expect(run()).rejects.toMatchObject({ reason: 'server-busy' });
});

test.each([
  ['NO_MELODY', 'no-melody'],
  ['NO_BEAT', 'no-beat'],
  ['TOO_LONG', 'too-long'],
  ['UNSUPPORTED', 'unreadable'],
  ['DOWNLOAD', 'server-failed'],
  ['SOMETHING_NEW', 'server-failed'],
])('passes on the failure %s as %s', async (failure, reason) => {
  await expect(setUp([LIMITS, job({ state: 'FAILED', failure })]).run()).rejects.toMatchObject({ reason });
});

test('goes on after losing the connection for a moment', async () => {
  const lost = new TypeError('Failed to fetch');
  const { run } = setUp([LIMITS, job({}), lost, 502, lost, DONE, SHEET]);
  await expect(run()).resolves.toMatchObject({ musicXml: '<score/>' });
});

test('gives up after losing the connection for longer, and tries to cancel the job', async () => {
  const { run, isCancelled } = setUp([LIMITS, job({}), ...Array.from({ length: 11 }, () => new TypeError('lost'))]);
  await expect(run()).rejects.toMatchObject({ reason: 'server-offline' });
  expect(isCancelled()).toBe(true);
});

test('stops when the job is gone, as after the server was started again', async () => {
  await expect(setUp([LIMITS, job({}), { job: null }]).run()).rejects.toMatchObject({ reason: 'server-failed' });
});

test('cancels the job on the server when the person stops it', async () => {
  const { run, wait, controller, isCancelled } = setUp([LIMITS, job({})]);
  wait.mockImplementation(async (_ms, signal) => {
    controller.abort();
    signal.throwIfAborted();
  });
  await expect(run()).rejects.toMatchObject({ name: 'AbortError' });
  expect(isCancelled()).toBe(true);
});

test('starts no job when stopped while sending', async () => {
  const { run, upload, controller, asked } = setUp([LIMITS]);
  upload.mockImplementation(async (_url, _file, _headers, _onBytes, signal) => {
    controller.abort();
    throw signal.reason;
  });
  await expect(run()).rejects.toMatchObject({ name: 'AbortError' });
  expect(asked).toHaveLength(1);
});

test.each(['https://elsewhere.example/files/a', '//elsewhere.example/files/a', '/files/../graphql', '/files/', 7])(
  'fetches a backing only from the files of the same server, not %s',
  async (backingUrl) => {
    const { run, asked } = setUp([LIMITS, DONE, { job: { result: { notes: [], beats: {}, backingUrl } } }]);
    await expect(run('recording')).rejects.toMatchObject({ reason: 'server-failed' });
    expect(asked.every(({ url }) => url === 'https://scores.example.org/graphql')).toBe(true);
  },
);

test('gives up a backing larger than any song, whatever its length was said to be', async () => {
  const part = new Uint8Array(40 * 1024 ** 2);
  let given = 0;
  const cancel = vi.fn();
  const endless = new ReadableStream({
    pull: (stream) => {
      given += 1;
      stream.enqueue(part);
    },
    cancel,
  });
  await expect(setUp([LIMITS, DONE, RECORDING, new Response(endless)]).run('recording')).rejects.toMatchObject({
    reason: 'server-failed',
  });
  expect(cancel).toHaveBeenCalled();
  expect(given).toBeLessThan(7);
});

test.each([{ job: null }, { job: { result: {} } }])('refuses a result without a score', async (result) => {
  await expect(setUp([LIMITS, DONE, result]).run()).rejects.toMatchObject({ reason: 'server-failed' });
});
