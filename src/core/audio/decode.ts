import { EngineError } from '@/core/engine/types';
import { SAMPLE_RATE, type Stereo } from './types';

export const MAX_SECONDS = 10 * 60;
/** The longest a saved song can be: sheet music ends with up to a beat and time for the last notes to ring. */
export const LONGEST_SAVED = MAX_SECONDS + 5;
/**
 * The most that sheet music can last with slow movements, in seconds. How much music there is has the limit above, at
 * the speed the file gives or the usual one.
 */
export const LONGEST_SHEET = 15 * 60;

export async function decodeSong(bytes: ArrayBuffer): Promise<Stereo> {
  let audio: AudioBuffer;
  try {
    audio = await new OfflineAudioContext(2, 1, SAMPLE_RATE).decodeAudioData(bytes);
  } catch (error) {
    throw new EngineError('unreadable', String(error));
  }
  if (audio.duration > MAX_SECONDS) throw new EngineError('too-long');
  const left = audio.getChannelData(0).slice();
  return { left, right: audio.numberOfChannels > 1 ? audio.getChannelData(1).slice() : left.slice() };
}
