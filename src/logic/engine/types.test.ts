import { EngineError as RulesError } from '@claudiamatosa/fortissimo-core/engine/types';
import { readMusicXml } from '@claudiamatosa/fortissimo-core/score/readMusicXml';
import { expect, test } from 'vitest';
import { EngineError } from './types';

const thrownBy = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return error;
  }
};

test('recognises the errors of fortissimo-core as errors of the app, with the reason', () => {
  const error = thrownBy(() => readMusicXml(new TextEncoder().encode('not music').buffer as ArrayBuffer, 'a.musicxml'));
  expect(error).toBeInstanceOf(EngineError);
  expect((error as EngineError).reason).toBe('unreadable');
});

test('has the reasons that a server adds', () => {
  const error = new EngineError('server-busy', 'Too many jobs');
  expect(error).toBeInstanceOf(RulesError);
  expect(error).toMatchObject({ name: 'EngineError', reason: 'server-busy', message: 'Too many jobs' });
});
