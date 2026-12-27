import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { chooseFiles } from './src/logic/offline/files.ts';

/**
 * What the page may load: only its own files. If something harmful ever got into the page, it could not run other
 * code or send a song anywhere. Models are downloaded by the worker, which these rules do not cover.
 */
const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "worker-src 'self'",
  "style-src 'self'",
  // The notation library writes style attributes.
  "style-src-attr 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  // The description that lets the app be installed.
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/** GitHub Pages cannot send headers, so the rules go in the page. The development server needs looser ones. */
const securityPolicy: Plugin = {
  name: 'security-policy',
  apply: 'build',
  transformIndexHtml: (_, { path }) =>
    // Storybook builds its own page with these settings.
    path === '/index.html'
      ? [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY },
            injectTo: 'head-prepend',
          },
        ]
      : [],
};

/**
 * The PDF.js files homr-web draws PDFs with (WebAssembly decoders, fonts, colour profiles), served from this site at
 * pdfjs/ so the page never contacts another one.
 */
const PDFJS = new URL('./node_modules/@claudiamatosa/homr-web/dist/pdfjs', import.meta.url).pathname;
const filesIn = (folder: string): string[] =>
  readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
const pdfjsAssets: Plugin = {
  name: 'homr-web-pdfjs',
  configureServer(server) {
    server.middlewares.use('/pdfjs/', (request, response, next) => {
      const file = join(PDFJS, decodeURIComponent((request.url ?? '').split('?')[0]));
      if (!file.startsWith(PDFJS + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return next();
      response.setHeader('Content-Type', extname(file) === '.wasm' ? 'application/wasm' : 'application/octet-stream');
      response.end(readFileSync(file));
    });
  },
  generateBundle() {
    for (const file of filesIn(PDFJS))
      this.emitFile({
        type: 'asset',
        fileName: `pdfjs/${relative(PDFJS, file).split(sep).join('/')}`,
        source: readFileSync(file),
      });
  },
};

/**
 * Builds the service worker as sw.js, beside the page, with the names of every file of this build written into it. Its
 * bytes change whenever a file does, which is how browsers find out that there is a new version.
 */
const WORKER = 'src/logic/offline/serviceWorker.ts';
const offlineApp: Plugin = {
  name: 'offline-app',
  apply: 'build',
  // After the other plugins have added their files, such as those of PDF.js and the page itself.
  enforce: 'post',
  buildStart() {
    this.emitFile({ type: 'chunk', id: WORKER, fileName: 'sw.js' });
  },
  generateBundle(_, bundle) {
    const worker = bundle['sw.js'];
    if (worker?.type !== 'chunk') return this.error('The service worker was not built');
    const content = (file: (typeof bundle)[string]) => (file.type === 'chunk' ? file.code : file.source);
    // Files in public are copied as they are, after this.
    const publicFolder = new URL('./public', import.meta.url).pathname;
    const publicFiles = existsSync(publicFolder)
      ? filesIn(publicFolder).map((path) => ({
          path: relative(publicFolder, path).split(sep).join('/'),
          bytes: readFileSync(path),
        }))
      : [];
    const built = Object.values(bundle)
      .filter(({ fileName }) => fileName !== 'sw.js')
      .map((file) => ({ path: file.fileName, bytes: content(file) }));
    const all = [...built, ...publicFiles];
    const hash = createHash('sha256');
    for (const { path, bytes } of all.sort((a, b) => (a.path < b.path ? -1 : 1))) hash.update(path).update(bytes);
    const files = {
      version: hash.digest('hex').slice(0, 16),
      ...chooseFiles(all.map(({ path, bytes }) => ({ path, bytes: Buffer.byteLength(bytes) }))),
    };
    const placeholder = /([`"'])__OFFLINE_FILES__\1/;
    if (!placeholder.test(worker.code)) return this.error('The service worker has no place for the files');
    worker.code = worker.code.replace(placeholder, JSON.stringify(JSON.stringify(files)));
  },
};

export default defineConfig({
  // Relative paths let the same build run at any GitHub Pages address.
  base: './',
  plugins: [react(), securityPolicy, pdfjsAssets, offlineApp],
  // The licences of everything the app includes, published next to it.
  build: { license: { fileName: 'licenses.md' } },
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  worker: { format: 'es' },
  optimizeDeps: {
    // The rules in fortissimo-core are many small modules, loaded as they are.
    exclude: ['onnxruntime-web', '@claudiamatosa/fortissimo-core'],
    // Loaded later by the worker or on demand. Finding them late makes the dev server reload and lose the song.
    include: ['@spotify/basic-pitch', 'demucs-web', 'opensheetmusicdisplay', 'jspdf', 'svg2pdf.js', 'fflate'],
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
    // So that tests can replace a module of fortissimo-core, such as the beat model.
    server: { deps: { inline: ['@claudiamatosa/fortissimo-core'] } },
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.{test,stories}.*', 'src/**/*.d.ts', 'src/test/**'],
      reporter: ['text', 'html'],
    },
  },
});
