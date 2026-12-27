/** How loud each sound plays, in percent. The original and the backing are never heard together, so they share one. */
export interface Volumes {
  violin: number;
  /** The second violin, in a song with two. */
  second: number;
  recording: number;
  metronome: number;
  /** What was recorded in a song that is written here. */
  voice: number;
}

/** The volumes before anyone changes them. */
export const VOLUMES: Volumes = { violin: 100, second: 100, recording: 70, metronome: 80, voice: 60 };

/** The tone of the violin, in steps. 0 is natural. */
export const WARMEST = -5;
export const BRIGHTEST = 5;

/** Ears notice high notes being added sooner than being taken away, so there is less to add. In decibels. */
const WARMEST_STRENGTH = -12;
const BRIGHTEST_STRENGTH = 6;

/** How much louder the high part of the sound is for a tone, in decibels. */
export const toneStrength = (tone: number) =>
  tone < 0 ? (tone / WARMEST) * WARMEST_STRENGTH : (tone / BRIGHTEST) * BRIGHTEST_STRENGTH;
