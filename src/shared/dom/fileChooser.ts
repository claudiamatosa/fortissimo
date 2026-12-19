/** iPhones and iPads, which now call themselves Macs but have a touch screen. */
const isIphoneOrIpad = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * The types a file input should list. iPhones and iPads grey out files whose ending they have no type for, such as
 * .musicxml, so a list with endings is left out there: every file can be chosen, and the app checks it afterwards.
 * Lists of kinds alone, such as image/*, work everywhere.
 */
export const typesToOffer = (accept: string): string | undefined =>
  isIphoneOrIpad() && accept.split(',').some((type) => type.trim().startsWith('.')) ? undefined : accept;
