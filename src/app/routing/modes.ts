/** The ways to work on a song, in the order they are shown. Imported songs are composed too, in their own measures. */
export const MODES = [
  { page: 'practice', label: 'mode.practice' },
  { page: 'edit', label: 'mode.arrange' },
  { page: 'compose', label: 'mode.compose' },
] as const;
