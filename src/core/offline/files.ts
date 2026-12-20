/** The files of one build of the app, as the service worker keeps them. Paths are relative to where the app is. */
export interface OfflineFiles {
  /** Changes whenever any file does, which is what tells browsers there is an update. */
  version: string;
  /** Kept as soon as the app is opened, so that every page opens without a connection. */
  kept: string[];
  /** Too large to fetch before they are needed: the audio runtime and the PDF reader. Kept the first time they are used. */
  later: string[];
}

/** Larger files wait until they are used. Together, the smaller ones are about 8 MB. */
export const LARGEST_KEPT = 2_000_000;

/** What the service worker doesn't look after: itself, Storybook, the screenshots shown when installing, and source maps. */
const isLeftOut = (path: string) =>
  path === 'sw.js' || path.startsWith('storybook/') || path.startsWith('screenshots/') || path.endsWith('.map');

/** Splits the files of a build into those kept at once and those kept once used. */
export function chooseFiles(files: { path: string; bytes: number }[]): Omit<OfflineFiles, 'version'> {
  const included = files.filter(({ path }) => !isLeftOut(path)).sort((a, b) => (a.path < b.path ? -1 : 1));
  const isLater = ({ path, bytes }: { path: string; bytes: number }) =>
    bytes > LARGEST_KEPT || path.startsWith('pdfjs/');
  return {
    // The page itself is asked for by its folder, as people open it.
    kept: ['./', ...included.filter((file) => !isLater(file)).map(({ path }) => path)],
    later: included.filter(isLater).map(({ path }) => path),
  };
}
