import { SAMPLE_RATE } from '@claudiamatosa/fortissimo-core/audio/types';
import { encodeWav } from '@claudiamatosa/fortissimo-core/audio/wav';
import { expect, test, vi } from 'vitest';
import type { Engine, Update } from '@/logic/engine/types';
import type { SheetReader, SheetUpdate } from '@/logic/sheet/types';
import type { ServerUpdate } from './client';
import type { runOnServer } from './inWorker';
import { engineWithServer, readerWithServer } from './onServer';

const server = { address: 'https://scores.example.org' };
const silence = (seconds: number) => new Float32Array(Math.round(seconds * SAMPLE_RATE));
const audio = { left: silence(2), right: silence(2) };
const signal = new AbortController().signal;
const wav = (seconds: number, rate = SAMPLE_RATE) => encodeWav(silence(seconds).fill(0.5), silence(seconds), rate);
const RESULT = {
  notes: [{ start: 0, end: 0.5, midi: 69 }],
  beats: { beats: [0, 0.5, 1, 1.5], beatsPerBar: 4, bpm: 120 },
  backing: wav(2),
};

const device: Engine = { speed: async () => 'slow', analyse: vi.fn(async () => ({}) as never) };
const running = (result: unknown, updates: ServerUpdate[] = []) =>
  vi.fn(async (_server: unknown, _kind: unknown, _files: unknown, onUpdate: (update: ServerUpdate) => void) => {
    updates.forEach(onUpdate);
    return result;
  }) as unknown as typeof runOnServer & ReturnType<typeof vi.fn>;

test('leaves songs without a server to this device', async () => {
  const run = running(RESULT);
  const engine = engineWithServer(device, run);
  await engine.analyse(audio, () => {}, signal, { allowSlow: true });
  expect(device.analyse).toHaveBeenCalledWith(audio, expect.anything(), signal, { allowSlow: true });
  expect(run).not.toHaveBeenCalled();
  expect(await engine.speed()).toBe('slow');
});

test('sends the file as it was chosen, and says what has been done', async () => {
  const file = new File(['mp3'], 'song.mp3');
  const run = running(RESULT, [
    { step: 'tools', fraction: 0.4, sending: { done: 1, total: 2 } },
    { step: 'tools', fraction: 0.8, sent: true },
    { step: 'score', fraction: 0 },
  ]);
  const updates: Update[] = [];
  const analysis = await engineWithServer(device, run).analyse(audio, (u) => updates.push(u), signal, { server, file });
  expect(run).toHaveBeenCalledWith(server, 'recording', [file], expect.anything(), signal);
  expect(analysis.melody).toEqual(RESULT.notes);
  expect(analysis.grid).toEqual(RESULT.beats);
  expect(analysis.backing.left[0]).toBeCloseTo(0.5, 3);
  expect(updates[0]).toEqual({ step: 'tools', fraction: 0.4, sending: { done: 1, total: 2 } });
  expect(updates.flatMap(({ log }) => log ?? [])).toEqual([
    { id: 'log.sent', values: { name: 'song.mp3', host: 'scores.example.org' } },
    { id: 'log.separated' },
    { id: 'log.found', values: { found: 1 } },
    { id: 'log.beat', values: { bpm: 120, beats: 4 } },
  ]);
});

test('sends the sound when there is no file', async () => {
  const run = running(RESULT);
  await engineWithServer(device, run).analyse(audio, () => {}, signal, { server });
  expect(run.mock.calls[0][2][0]).toMatchObject({ name: 'recording.wav', size: 44 + 2 * SAMPLE_RATE * 4 });
});

test.each([1.9, 2.1])('makes a backing of %d seconds as long as the recording', async (seconds) => {
  const engine = engineWithServer(device, running({ ...RESULT, backing: wav(seconds) }));
  const { backing } = await engine.analyse(audio, () => {}, signal, { server });
  expect(backing.left).toHaveLength(audio.left.length);
  expect(backing.right).toHaveLength(audio.left.length);
});

test.each([
  ['no notes', { notes: [] }],
  ['notes that are not notes', { notes: [{ start: 'a' }] }],
  ['beats that would make endless work', { beats: { ...RESULT.beats, beats: [0, 1e-9] } }],
  ['a backing that is no sound', { backing: new TextEncoder().encode('<!doctype html>').buffer }],
  ['a backing at another rate', { backing: wav(2, 48000) }],
  ['a backing of another song', { backing: wav(9) }],
])('refuses %s', async (_, change) => {
  const engine = engineWithServer(device, running({ ...RESULT, ...change }));
  await expect(engine.analyse(audio, () => {}, signal, { server })).rejects.toMatchObject({ reason: 'server-failed' });
});

const files = [new File([], 'ode.pdf')];
test('reads sheet music on the server, with the progress of each page', async () => {
  const run = running({ musicXml: '<score/>', hardToRead: true }, [
    { step: 'readingTools', fraction: 0.4, sending: { done: 1, total: 2 } },
    { step: 'readingTools', fraction: 0.8, queue: 2 },
    { step: 'pages', fraction: 0, pages: 4 },
    { step: 'pages', fraction: 0.5, pages: 4 },
    { step: 'reading', fraction: 0, pages: 4 },
  ]);
  const updates: SheetUpdate[] = [];
  const reader = readerWithServer({ read: vi.fn() }, run);
  expect(await reader.read(files, (u) => updates.push(u), signal, server)).toEqual({
    musicXml: '<score/>',
    hardToRead: true,
  });
  expect(updates).toEqual([
    { step: 'tools', done: 0.4, total: 1, sending: { done: 1, total: 2 } },
    { step: 'tools', done: 0.8, total: 1, queue: 2 },
    { step: 'pages', done: 0, total: 4 },
    { step: 'pages', done: 2, total: 4 },
    { step: 'pages', done: 4, total: 4 },
  ]);
});

test('reads sheet music here without a server, and refuses an answer that is none', async () => {
  const read = vi.fn<SheetReader['read']>(async () => ({ musicXml: '', hardToRead: false }));
  const reader = readerWithServer({ read }, running(RESULT));
  await reader.read(files, () => {}, signal);
  expect(read).toHaveBeenCalledOnce();
  await expect(reader.read(files, () => {}, signal, server)).rejects.toMatchObject({ reason: 'server-failed' });
});
