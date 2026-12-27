/** Formats that current browsers can read. The file picker wants types as well as extensions on some phones. */
const FORMATS: Record<string, string> = {
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
};
const EXTENSION = new RegExp(`\\.(${Object.keys(FORMATS).join('|')})$`, 'i');

/** For the `accept` attribute of a file input. */
export const ACCEPTED_AUDIO = [
  ...Object.keys(FORMATS).map((extension) => `.${extension}`),
  ...new Set(Object.values(FORMATS)),
].join(',');

export const isAudioFile = (name: string) => EXTENSION.test(name);

export const withoutExtension = (name: string) => name.replace(EXTENSION, '');
