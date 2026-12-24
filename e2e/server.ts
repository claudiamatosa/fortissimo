import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fixture } from './helpers';

/** How the stand-in for fortissimo-api should behave. It can be changed while it runs. */
export interface ServerState {
  key?: string;
  /** Who is allowed to ask. A browser is told nothing at all when it isn't the app. */
  origin: string;
  /** Jobs wait in the queue, or go on for ever, until this changes. */
  holds?: 'queue' | 'work';
  isFull?: boolean;
  failure?: string;
}

const SECONDS = 12;
const RATE = 44100;

/** Quiet sound, as long as northbound.mp3 is. */
function backing() {
  const bytes = SECONDS * RATE * 4;
  const wav = Buffer.alloc(44 + bytes);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + bytes, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(bytes, 40);
  return wav;
}

const NOTES = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ start: i, end: i + 0.9, midi: 67 + (i % 5) }));
const BEATS = { beats: Array.from({ length: 24 }, (_, i) => i * 0.5), beatsPerBar: 4, bpm: 120 };

async function bodyOf(request: IncomingMessage) {
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(part as Buffer);
  return Buffer.concat(parts);
}

/** A small server that answers as fortissimo-api does, with one job at a time. */
export async function startServer(state: ServerState) {
  const uploads: string[] = [];
  const asked: string[] = [];
  let kind = '';
  let isCancelled = false;
  const job = () => {
    const base = { id: 'job-1', step: null, fraction: 0, pages: null, position: null, failure: null };
    if (state.failure) return { ...base, state: 'FAILED', failure: state.failure };
    if (state.holds === 'queue') return { ...base, state: 'QUEUED', position: 2 };
    if (state.holds === 'work') return { ...base, state: 'RUNNING', step: 'SEPARATE', fraction: 0.5 };
    return { ...base, state: 'DONE' };
  };
  const result = () =>
    kind === 'sheet'
      ? { musicXml: readFileSync(fixture('ode-to-joy.musicxml'), 'utf8'), hardToRead: false }
      : { notes: NOTES, beats: BEATS, backingUrl: '/files/backing-1' };

  const answer = (query: string) => {
    if (query.includes('limits')) return { data: { limits: { fileBytes: 200_000_000, files: 200 } } };
    if (query.includes('cancelJob')) {
      isCancelled = true;
      return { data: { cancelJob: { id: 'job-1' } } };
    }
    if (query.includes('mutation')) {
      if (state.isFull) return { data: null, errors: [{ message: 'Full', extensions: { code: 'QUEUE_FULL' } }] };
      kind = query.includes('readSheetMusic') ? 'sheet' : 'recording';
      return { data: { job: job() } };
    }
    return { data: { job: query.includes('result') ? { result: result() } : job() } };
  };

  const server = createServer(async (request, response) => {
    const body = await bodyOf(request);
    const isAllowed = request.headers.origin === state.origin;
    if (isAllowed) {
      response.setHeader('Access-Control-Allow-Origin', state.origin);
      response.setHeader('Access-Control-Allow-Headers', 'authorization,content-type');
    }
    const end = (status: number, content: unknown = '') => {
      response.statusCode = status;
      response.end(Buffer.isBuffer(content) || content === '' ? content : JSON.stringify(content));
    };
    if (request.method === 'OPTIONS') return end(204);
    if (!isAllowed) return end(403);
    if (state.key && request.headers.authorization !== `Bearer ${state.key}`) return end(401);
    if (request.url === '/graphql') {
      const { query } = JSON.parse(body.toString());
      asked.push(query);
      return end(200, answer(query));
    }
    if (request.url === '/files') {
      uploads.push(/filename="([^"]*)"/.exec(body.toString('latin1'))?.[1] ?? '');
      return end(201, { id: `file-${uploads.length}`, name: uploads.at(-1), bytes: body.length });
    }
    return request.url === '/files/backing-1' ? end(200, backing()) : end(404);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    host,
    address: `http://${host}`,
    state,
    uploads,
    asked,
    isCancelled: () => isCancelled,
    stop: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}
export type StandInServer = Awaited<ReturnType<typeof startServer>>;
