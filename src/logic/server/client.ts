import { EngineError, type FailureReason, type Progress, type Step } from '@/logic/engine/types';
import type { Server } from './setting';

/**
 * Speaks to a fortissimo-api server: uploads files, starts a job, follows it and fetches the result. It runs in a
 * worker, see serverWorker.ts.
 */

/** Sends one file as a form, and reports the bytes sent. `fetch` can't, so this is apart from it. */
export type Upload = (
  url: string,
  file: File,
  headers: Record<string, string>,
  onBytes: (sent: number) => void,
  signal: AbortSignal,
) => Promise<{ status: number; body: string }>;

export interface Parts {
  fetch: typeof fetch;
  upload: Upload;
  wait: (ms: number, signal: AbortSignal) => Promise<void>;
}

/** What the page checks before it uses any of it. */
export interface RecordingResult {
  notes: unknown;
  beats: unknown;
  /** The backing as a WAV file. */
  backing: ArrayBuffer;
}
export interface SheetResult {
  musicXml: string;
  hardToRead: boolean;
}

/** How the job is going. `sent` is said once, when everything has been sent. */
export interface ServerUpdate extends Progress {
  sent?: boolean;
}

const EVERY = 1000;
/** A phone can lose the connection for a moment, and the job goes on without it. */
const MOST_MISSES = 10;
const ANSWER_MS = 30_000;
/** More than ten minutes in stereo. */
const LARGEST_BACKING = 150 * 1024 ** 2;
/** Far more than the MusicXML of 200 pages. */
const LARGEST_ANSWER = 100 * 1024 ** 2;

const headersFor = ({ key }: Server): Record<string, string> => (key ? { Authorization: `Bearer ${key}` } : {});

const BUSY = new Set([429, 507]);
const AWAY = new Set([408, 502, 503, 504]);

function reasonFor(status: number): FailureReason {
  if (status === 401) return 'server-key';
  if (status === 413) return 'too-large';
  if (BUSY.has(status)) return 'server-busy';
  return AWAY.has(status) ? 'server-offline' : 'server-failed';
}

/** A request to the server. Failing to reach it, and any status that isn't a success, is an EngineError. */
async function request({ fetch }: Parts, server: Server, path: string, init: RequestInit, signal: AbortSignal) {
  let response: Response;
  try {
    response = await fetch(server.address + path, {
      ...init,
      headers: { ...headersFor(server), ...init.headers },
      // The key goes to this address only, and nothing kept for the site goes with it.
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      signal,
    });
  } catch (error) {
    signal.throwIfAborted();
    throw new EngineError('server-offline', String(error));
  }
  if (!response.ok) throw new EngineError(reasonFor(response.status), `Status ${response.status}`);
  return response;
}

/** The whole answer, given up as soon as it is larger than it could rightly be. */
async function readBytes({ body }: Response, most: number, signal: AbortSignal): Promise<ArrayBuffer> {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  const reader = body?.getReader();
  try {
    for (let part = await reader?.read(); part && !part.done; part = await reader?.read()) {
      size += part.value.length;
      if (size > most) {
        void reader?.cancel().catch(() => {});
        throw new EngineError('server-failed', 'The answer is too large');
      }
      parts.push(part.value);
    }
  } catch (error) {
    signal.throwIfAborted();
    throw error instanceof EngineError ? error : new EngineError('server-offline', String(error));
  }
  return new Blob(parts).arrayBuffer();
}

function parsed(bytes: ArrayBuffer): unknown {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
}

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

async function ask(parts: Parts, server: Server, query: string, variables: Fields, signal: AbortSignal) {
  const limited = AbortSignal.any([signal, AbortSignal.timeout(ANSWER_MS)]);
  const response = await request(
    parts,
    server,
    '/graphql',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    },
    limited,
  ).catch((error) => {
    // Out of time is the same as out of reach, unless the person stopped it.
    signal.throwIfAborted();
    throw error instanceof EngineError ? error : new EngineError('server-offline', String(error));
  });
  const bytes = await readBytes(response, LARGEST_ANSWER, signal);
  const body = parsed(bytes);
  if (isObject(body) && Array.isArray(body.errors) && body.errors.length) {
    const [first] = body.errors;
    const code = isObject(first) && isObject(first.extensions) ? first.extensions.code : undefined;
    throw new EngineError(code === 'QUEUE_FULL' ? 'server-busy' : 'server-failed', String(code));
  }
  if (!isObject(body) || !isObject(body.data)) throw new EngineError('server-failed', 'Not an answer to GraphQL');
  return body.data;
}

/** The largest file and the most files that the server takes. Fails like everything else when it can't be used. */
export async function readLimits(parts: Parts, server: Server, signal: AbortSignal) {
  const { limits } = await ask(parts, server, 'query Limits { limits { fileBytes files } }', {}, signal);
  if (!isObject(limits) || typeof limits.fileBytes !== 'number' || typeof limits.files !== 'number')
    throw new EngineError('server-failed', 'No limits');
  return { fileBytes: limits.fileBytes, files: limits.files };
}

const JOB = 'id state step fraction pages position failure';
const START = {
  recording: `mutation Start($file: ID!) { job: transcribeRecording(file: $file) { ${JOB} } }`,
  sheet: `mutation Start($files: [ID!]!) { job: readSheetMusic(files: $files) { ${JOB} } }`,
};
const FOLLOW = `query Follow($id: ID!) { job(id: $id) { ${JOB} } }`;
const CANCEL = 'mutation Cancel($id: ID!) { cancelJob(id: $id) { id } }';
const RESULT = `query Result($id: ID!) { job(id: $id) { result {
  ... on SheetScore { musicXml hardToRead }
  ... on RecordingScore { notes { start end midi } beats { beats beatsPerBar bpm } backingUrl }
} } }`;

const STEPS: Record<string, Step> = {
  TOOLS: 'tools',
  SEPARATE: 'separate',
  NOTES: 'notes',
  SCORE: 'score',
  READING_TOOLS: 'readingTools',
  PAGES: 'pages',
  READING: 'reading',
  WRITING: 'writing',
};

/** Reasons the page explains in the same way wherever the work was done. Any other is a problem of the server. */
const SAME: Record<string, FailureReason> = {
  NO_MELODY: 'no-melody',
  NO_MUSIC: 'no-music',
  TIME_SIGNATURE: 'time-signature',
  NO_BEAT: 'no-beat',
  UNREADABLE: 'unreadable',
  TOO_LONG: 'too-long',
  TOO_LARGE: 'too-large',
  // Here these are about the file. On this device they are about the browser.
  UNSUPPORTED: 'unreadable',
  SOUND: 'unreadable',
};

const amount = (value: unknown) => (typeof value === 'number' && value >= 0 ? value : undefined);
const share = (value: unknown) => Math.min(1, amount(value) ?? 0);

/** Sending is most of the first step. The rest is for the queue and for the tools of the server. */
const SENDING = 0.8;

/**
 * Has the server make a score. Stopping it with the signal also cancels the job there, so that the server doesn't go on
 * with work nobody waits for.
 */
export async function runJob(
  parts: Parts,
  server: Server,
  kind: 'recording' | 'sheet',
  files: File[],
  onUpdate: (update: ServerUpdate) => void,
  signal: AbortSignal,
): Promise<RecordingResult | SheetResult> {
  const first: Step = kind === 'sheet' ? 'readingTools' : 'tools';
  const total = files.reduce((sum, file) => sum + file.size, 0);
  // Asked before anything is sent: a wrong key or a file that is too large is known at once.
  const limits = await readLimits(parts, server, signal);
  if (files.length > limits.files || files.some((file) => file.size > limits.fileBytes))
    throw new EngineError('too-large');

  const ids: string[] = [];
  let before = 0;
  for (const file of files) {
    const report = (sent: number) => {
      // The form around a file is counted too, so the last figure can be more than the file.
      const done = before + Math.min(sent, file.size);
      onUpdate({ step: first, fraction: total ? SENDING * (done / total) : 0, sending: { done, total } });
    };
    report(0);
    ids.push(await sendFile(parts, server, file, report, signal));
    before += file.size;
  }
  signal.throwIfAborted();

  const variables = kind === 'sheet' ? { files: ids } : { file: ids[0] };
  // Not stopped half way: a job that has started can only be cancelled once its ID is known.
  const { job } = await ask(parts, server, START[kind], variables, new AbortController().signal);
  if (!isObject(job) || typeof job.id !== 'string') throw new EngineError('server-failed', 'No job');
  const { id } = job;
  try {
    signal.throwIfAborted();
    onUpdate({ step: first, fraction: SENDING, sent: true });
    await follow(parts, server, id, job, first, onUpdate, signal);
    // The backing of a long song takes a while to fetch.
    if (kind === 'recording') onUpdate({ step: 'score', fraction: 0 });
    return await readResult(parts, server, id, kind, signal);
  } catch (error) {
    // Also after losing touch, as the server may still be there.
    const isOver = error instanceof EngineError && !error.reason.startsWith('server-');
    if (!isOver) await ask(parts, server, CANCEL, { id }, AbortSignal.timeout(3000)).catch(() => {});
    throw error;
  }
}

async function sendFile(
  { upload }: Parts,
  server: Server,
  file: File,
  onBytes: (sent: number) => void,
  signal: AbortSignal,
) {
  const { status, body } = await upload(`${server.address}/files`, file, headersFor(server), onBytes, signal).catch(
    (error) => {
      signal.throwIfAborted();
      throw new EngineError('server-offline', String(error));
    },
  );
  if (status !== 201) throw new EngineError(reasonFor(status), `Status ${status}`);
  try {
    const { id } = JSON.parse(body);
    if (typeof id === 'string') return id;
  } catch {
    // The same as an answer without an ID.
  }
  throw new EngineError('server-failed', 'No ID for the file');
}

/** Asks how the job is going until it is done. */
async function follow(
  parts: Parts,
  server: Server,
  id: string,
  started: Fields,
  first: Step,
  onUpdate: (update: ServerUpdate) => void,
  signal: AbortSignal,
) {
  let job: unknown = started;
  let misses = 0;
  for (;;) {
    // Gone: the server was started again, or the job ended long ago.
    if (!isObject(job)) throw new EngineError('server-failed', 'The job is gone');
    if (job.state === 'DONE') return;
    if (job.state === 'FAILED')
      throw new EngineError(SAME[String(job.failure)] ?? 'server-failed', String(job.failure));
    if (job.state !== 'QUEUED' && job.state !== 'RUNNING') throw new EngineError('server-failed', String(job.state));
    const step = STEPS[String(job.step)] ?? first;
    const queue = amount(job.position);
    const pages = amount(job.pages);
    onUpdate({
      step,
      fraction: step === first ? SENDING + (1 - SENDING) * share(job.fraction) : share(job.fraction),
      ...(queue && { queue }),
      ...(pages && { pages }),
    });
    await parts.wait(EVERY, signal);
    try {
      ({ job } = await ask(parts, server, FOLLOW, { id }, signal));
      misses = 0;
    } catch (error) {
      const isAway = error instanceof EngineError && error.reason === 'server-offline';
      if (!isAway || ++misses > MOST_MISSES) throw error;
    }
  }
}

async function readResult(
  parts: Parts,
  server: Server,
  id: string,
  kind: 'recording' | 'sheet',
  signal: AbortSignal,
): Promise<RecordingResult | SheetResult> {
  const { job } = await ask(parts, server, RESULT, { id }, signal);
  const result = isObject(job) ? job.result : undefined;
  if (!isObject(result)) throw new EngineError('server-failed', 'No result');
  if (kind === 'sheet') {
    if (typeof result.musicXml !== 'string') throw new EngineError('server-failed', 'No score');
    return { musicXml: result.musicXml, hardToRead: result.hardToRead === true };
  }
  const { notes, beats, backingUrl } = result;
  // A path on the same server only, as the key goes with the request.
  if (typeof backingUrl !== 'string' || !/^\/files\/[\w-]+$/.test(backingUrl))
    throw new EngineError('server-failed', 'No backing');
  const response = await request(parts, server, backingUrl, {}, signal);
  return { notes, beats, backing: await readBytes(response, LARGEST_BACKING, signal) };
}
