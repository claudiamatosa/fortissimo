import { defineConfig, devices } from '@playwright/test';

const PORT = 4179;
const chrome = {
  ...devices['Desktop Chrome'],
  launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
};

/** What other browsers than Chrome run: opening, playing and editing saved songs. */
const SAVED_SONGS =
  /(compose|copies|edit\w*|endings|fullScreen|import|navigation|pencil|pieces|practice|exports|recording|songs|walkthrough)\.spec/;

export default defineConfig({
  testDir: './e2e',
  outputDir: '.tmp/test-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    // The built app keeps its files with a service worker, which would answer before what tests fake. offline.spec.ts
    // lets it.
    serviceWorkers: 'block',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...chrome, viewport: { width: 1280, height: 960 } },
      grepInvert: /@real/,
    },
    { name: 'phone', use: { ...chrome, ...devices['Pixel 7'] }, grepInvert: /@real/, testIgnore: /edit\w*\.spec/ },
    // Only where a tablet differs: touch in the editor, and whether pages fit.
    {
      name: 'tablet',
      use: { ...chrome, viewport: { width: 834, height: 1112 }, hasTouch: true },
      testMatch: /(compose|edit\w*|endings|fullScreen|pencil|quality|recording)\.spec/,
    },
    // Scores are made in Chrome or Edge, but saved songs open, play and can be edited anywhere. Tests that cause errors
    // on purpose (@chrome) stay there, because other browsers describe them differently.
    ...[
      { name: 'firefox', use: devices['Desktop Firefox'], testMatch: SAVED_SONGS },
      // Safari on a Mac also has its own steps for installing.
      { name: 'safari', use: devices['Desktop Safari'], testMatch: [SAVED_SONGS, /install\.spec/] },
    ].map((browser) => ({ ...browser, grepInvert: /@real|@chrome/ })),
    // Downloads about 260 MB. 'real' needs a graphics chip; 'real-slow' runs without one: npm run e2e:real
    ...(process.env.REAL_MODELS
      ? [
          {
            name: 'real',
            use: { ...devices['Desktop Chrome'], channel: 'chrome', headless: false },
            grep: /@real/,
            grepInvert: /@slow/,
          },
          // As on a Linux browser without WebGPU: the models run on the processor.
          {
            name: 'real-slow',
            use: {
              ...devices['Desktop Chrome'],
              channel: 'chrome',
              launchOptions: { args: ['--disable-features=WebGPU', '--disable-gpu'] },
            },
            grep: /@slow/,
          },
        ]
      : []),
  ],
  webServer: {
    command: `npm run build:e2e && npx vite preview --mode e2e --outDir .tmp/dist-e2e --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
