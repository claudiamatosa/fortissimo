import { SAMPLE_RATE, type Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
import { encodeWav } from '@claudiamatosa/fortissimo-core/audio/wav';
import { mixStereo, renderMetronome } from '@/logic/audio/render';
import type { OpenProject } from '@/logic/project/projectStore';

export type AudioExport = 'backing' | 'backing-metronome' | 'metronome';

export function audioExport(
  { performance, tracks }: Pick<OpenProject, 'performance' | 'tracks'>,
  kind: AudioExport,
): Blob {
  const clicks = () => renderMetronome(performance.clicks, performance.duration, SAMPLE_RATE);
  let track: Stereo;
  if (kind === 'metronome') {
    const mono = clicks();
    track = { left: mono, right: mono };
  } else {
    const { backing } = tracks;
    if (!backing) throw new Error('This song has no backing');
    track = kind === 'backing' ? backing : mixStereo(backing, clicks());
  }
  return new Blob([encodeWav(track.left, track.right, SAMPLE_RATE)], { type: 'audio/wav' });
}
