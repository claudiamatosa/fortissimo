import { expect, test } from 'vitest';
import { accompanimentFor, accompanimentsOf, hasMetronome, recordingIn } from './accompaniment';

test('puts a recording and the metronome together, and takes them apart again', () => {
  const sound = { left: new Float32Array(1), right: new Float32Array(1) };
  for (const accompaniment of accompanimentsOf({ original: sound, backing: sound }))
    expect(accompanimentFor(recordingIn(accompaniment), hasMetronome(accompaniment))).toBe(accompaniment);
  expect(accompanimentsOf({})).toEqual(['none', 'metronome']);
});
