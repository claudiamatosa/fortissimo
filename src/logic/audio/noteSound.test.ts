import { afterEach, expect, test, vi } from 'vitest';
import { NoteSound } from './noteSound';

const source = () => ({ connect: vi.fn((next) => next), start: vi.fn(), stop: vi.fn(), buffer: undefined });
afterEach(() => vi.unstubAllGlobals());

test('plays one note, ending the one before, and lets go of the sound', () => {
  const sources = [source(), source()];
  const gain = { gain: { value: 1 }, connect: vi.fn() };
  const context = {
    resume: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    destination: {},
    createBuffer: vi.fn(() => ({ copyToChannel: vi.fn() })),
    createGain: () => gain,
    createBufferSource: vi.fn().mockReturnValueOnce(sources[0]).mockReturnValueOnce(sources[1]),
  };
  const made = vi.fn();
  vi.stubGlobal(
    'AudioContext',
    class {
      constructor() {
        made();
        Object.assign(this, context);
      }
    },
  );
  const sound = new NoteSound();
  expect(made).not.toHaveBeenCalled();
  sound.play(69, 0.5);
  expect(gain.gain.value).toBe(0.5);
  expect(sources[0].start).toHaveBeenCalledOnce();
  sound.play(71, 0.5);
  expect(sources[0].stop).toHaveBeenCalledOnce();
  expect(made).toHaveBeenCalledOnce();
  sound.close();
  expect(context.close).toHaveBeenCalledOnce();
});

test('lets the sound be closed while it is starting', async () => {
  const unhandled = vi.fn();
  process.on('unhandledRejection', unhandled);
  const closed = new DOMException('Closed before resume completed', 'InvalidStateError');
  vi.stubGlobal(
    'AudioContext',
    class {
      resume = () => Promise.reject(closed);
      close = vi.fn(async () => {});
      destination = {};
      createBuffer = () => ({ copyToChannel: vi.fn() });
      createGain = () => ({ gain: { value: 1 }, connect: (next: unknown) => next });
      createBufferSource = source;
    },
  );
  const sound = new NoteSound();
  sound.play(69, 0.5);
  sound.close();
  await new Promise((resolve) => setTimeout(resolve, 10));
  process.off('unhandledRejection', unhandled);
  expect(unhandled).not.toHaveBeenCalled();
});

test('lets the sound be closed when the browser refuses to close it', async () => {
  const unhandled = vi.fn();
  process.on('unhandledRejection', unhandled);
  // What Firefox says when the page has moved on.
  const refused = new DOMException('Navigated away from page', 'InvalidStateError');
  vi.stubGlobal(
    'AudioContext',
    class {
      resume = async () => {};
      close = () => Promise.reject(refused);
      destination = {};
      createBuffer = () => ({ copyToChannel: vi.fn() });
      createGain = () => ({ gain: { value: 1 }, connect: (next: unknown) => next });
      createBufferSource = source;
    },
  );
  const sound = new NoteSound();
  sound.play(69, 0.5);
  sound.close();
  await new Promise((resolve) => setTimeout(resolve, 10));
  process.off('unhandledRejection', unhandled);
  expect(unhandled).not.toHaveBeenCalled();
});
