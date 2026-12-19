/** Joins class names, leaving out the ones that don't apply. */
export const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ') || undefined;
