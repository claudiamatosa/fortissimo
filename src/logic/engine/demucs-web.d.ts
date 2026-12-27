declare module 'demucs-web' {
  import type { Stereo } from '@claudiamatosa/fortissimo-core/audio/types';
  export class DemucsProcessor {
    constructor(options: { ort: unknown; onProgress?: (p: { progress: number }) => void });
    session: { release(): Promise<void> } | null;
    loadModel(model: ArrayBuffer): Promise<unknown>;
    separate(left: Float32Array, right: Float32Array): Promise<Record<'drums' | 'bass' | 'other' | 'vocals', Stereo>>;
  }
}
