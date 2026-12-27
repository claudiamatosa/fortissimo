import { MAX_SECONDS } from '@claudiamatosa/fortissimo-core/audio/limits';
import { SAMPLE_RATE, type Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import { EngineError } from '@/logic/engine/types';

/** The longest a saved song can be: sheet music ends with up to a beat and time for the last notes to ring. */
export const LONGEST_SAVED = MAX_SECONDS + 5;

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
