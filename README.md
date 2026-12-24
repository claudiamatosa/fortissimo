# fortissimo

An app that helps students practise violin pieces by playing along, and teachers to arrange and compose music for students. The music the user uploads stays in their browser and is processed there, so it's completely private. People who host [fortissimo-api](https://github.com/claudiamatosa/fortissimo-api) can choose to have scores made on their server instead.

Preview at: [fortissimo.claudiamatosa.dev](https://fortissimo.claudiamatosa.dev)

Functionality docs: [docs/functionality](docs/functionality/README.md)

## Technical purpose

This app was designed with Figma and implemented with the help of Claude Code, for the purpose of:

- Understanding how to keep Figma and an application in sync via design tokens, Storybook and instructions in AGENTS.
- Creating a client-side application that handles complex logic only in the browser, so that it can be hosted in S3 or Github pages.

## Running

```sh
nvm use              # the Node version in .nvmrc
npm install          # also turns on the commit hook
npm run dev          # the app
npm run storybook    # the design kit
```

Making a score from a recording is fastest in a browser with WebGPU, such as a recent Chrome or Edge, and works more slowly without it. The first one downloads about 260 MB of models, and the first PDF or photo of sheet music about 175 MB, with about 7 MB more for reading headings in photos and scans. The browser keeps them.

## Testing

```sh
npm run lint         # Biome: mistakes, accessibility and formatting
npm run format       # fixes what it can
npm test             # every module and component on its own
npm run coverage     # the same, showing what isn't tested
npm run e2e          # every flow in a browser, with a stand-in for the models
SONG=song.mp3 npm run e2e:real   # one real song through the real models, in Chrome
SONG=song.mp3 npm run e2e:real-slow   # the same without WebGPU, on the processor
```

The first end-to-end run needs `npx playwright install chromium-headless-shell firefox webkit`. Every flow runs in Chrome at desktop, tablet and phone sizes, and the main ones in Firefox and WebKit (Safari) too. A test also fails if the page reports an error nobody expected.

Committing runs Biome on the staged files. If it stops a commit, `npm run format` fixes most problems.

## How the code is organised

`src/app` holds the routes, what pages share (`components` and `hooks`) and one folder per page, in the order people use them:

- `pages/songs` lists saved songs, to open, edit the details of or delete.
- `pages/import` opens an audio file.
- `pages/processing` shows progress while the score is made, and `pages/details` the details of MusicXML before it opens.
- `pages/edit` changes the notes and adds rests and symbols, on tablets and computers. `pages/compose` writes a song from an empty page. Both are made of `components/editor`.
- `pages/practice` plays the written part and follows it, at any speed, from any note, or on repeat.

`src/core` holds the logic, and never imports from `app`:

- `engine` separates the voice (HTDemucs), finds its notes (Basic Pitch) and the beats (Beat This!), in a worker.
- `server` makes scores on a fortissimo-api server instead, when someone has chosen one in Settings. `client.ts` speaks to it from a worker, and `onServer.ts` checks what comes back.
- `score` turns notes into melody, rhythm and notation. `edit.ts` has every change the editor can make, and keeps measures full.
- `audio` decodes, plays and renders sound.
- `project` describes the open song and its undo history, saves songs in IndexedDB (`library.ts`), and reads and writes `.fortissimo` files.
- `offline` is the service worker (`serviceWorker.ts`, built as `sw.js` with the names of every file of the build), what it keeps, and checking for updates.
- `install` works out how the app can be installed (`installState.ts`), keeps the browser install event for a button to use later (`installer.ts`), and asks the browser to keep saved songs (`persist.ts`).

`src/design-system`, `src/i18n` and `src/shared` hold the design kit, text and small helpers. In `src/app`, routing, providers and interface helpers have folders of their own, and `src/shared` is divided into `dom`, `hooks` and `text`.

Components are grouped by what they are for, such as `actions`, `playback` or `score`, in three places: `src/design-system/components` for general ones, `src/app/components` for those used on several pages, and `pages/<page>/components` for those used on one page. Storybook uses the same groups. Each component has a separate folder with styles, tests and a story. `src/stories` has what stories need to run inside an open song, and a test that renders all of them. `npm run lint` enforces one component per file. Imports from other folders start with `@/`.

### Saving

A song is kept in the browser and saved there after every change. A `.fortissimo` file is a copy of it: opening one adds the song to the browser, and later changes reach the file only through "Save file" or Ctrl S. The bar at the bottom of a song shows both: whether the changes are saved in the browser, and whether the file has them.

"Save file" uses the first of three ways that is available (`src/shared/dom/saveFile.ts`):

1. In Chrome and Edge on a computer, the file the song came from is written over. A song with no file gets a save dialog once. The link to the file is kept with the song in IndexedDB, never in a file.
2. On phones and tablets where the share sheet accepts the file, the share sheet opens.
3. Everything else gets a download.

End-to-end tests run as a browser that can only download. A test that needs one of the other two sets `fileAccess` to `files` or `share` (`e2e/test.ts`).

Addresses use `#` because GitHub Pages cannot redirect paths. Each song's pages include its ID, so refreshing opens the same song.

### Installing

The app can be installed from Chrome and Edge, and added to the Home Screen or Dock from Safari. `src/core/install` tells the cases apart, and the songs page suggests installing once there is a song. The suggestion waits while the reminder about saving copies is due, and the steps end with a line about “Save music”, because songs saved in Safari don’t carry over to an app added from it. The icons in `public/icons` and the screenshots in `public/screenshots` are made by scripts, and are committed:

```sh
npm run icons        # the PNG icons, from public/icon.svg
npm run screenshots  # the pictures shown when installing, from the build for end to end tests
```

Run `npm run icons` again after changing `public/icon.svg`. Run `npm run screenshots` again after changing the songs page, so that the pictures match it.

## Languages

All text is in `src/i18n/en.json`, in the standard ICU format. To add a language, translate that file, save it as, say, `pt.json`, and list it in `src/i18n/locales.ts`. In development, `?lang=en-XA` shows a pretend language that makes untranslated text stand out; the end-to-end tests use it too.

## Design tokens

This is an experiment on using a design system shared between Figma and Claude code, that keep both sides updated.

`src/design-system/tokens/figma-tokens.json` is exported from the [Figma design kit](https://www.figma.com/design/mEZY3Lw81M4LoEaHYtHRYm), and `npm run tokens` turns it into CSS variables for the app and Storybook. Change tokens in Figma, not in the CSS. Exporting is a manual step for now. `AGENTS.md` explains how components are kept in sync.

## Deploy

Pushing to `main` runs the unit tests and the Playwright tests. If both succeed, the app is deployed to GitHub Pages, with Storybook at `/storybook`. In the repository settings, set Pages to deploy from GitHub Actions.

Firefox and Safari are tested as well, without holding back a deployment.

## Security

- The page can only load and contact files from the same site. `vite.config.ts` adds that policy when building.
- The policy doesn't cover workers. `serverWorker.ts` uses this to contact the server chosen in Settings, so it is the only code that takes an address from the page. The address has to be https, except for a server on the same device, and no cookies are sent. Redirects are refused, except that a browser can follow one while a file is being uploaded: the answer is then thrown away. Answers are checked in the same way as saved files.
- The API key of a server is kept in the browser as plain text, and sent only to that server.
- Saved files can come from anyone, so `readDetails.ts` checks every value before using it.
- The models are fixed to exact versions, and checked against their fingerprints after downloading. Workers download them, and only from a fixed list.

## Licence

[GNU Affero General Public License v3.0](LICENSE). Copyright © 2026 Claudia Matosa. The build lists the licences of everything it includes in `licenses.md`.

Sheet music is read with [homr-web](https://github.com/claudiamatosa/homr-web), a port of [homr](https://github.com/liebharc/homr), licensed under AGPL-3.0 with a permission for apps that only call it. The permission requires the credit shown while sheet music is read. The homr model weights are licensed under CC BY-SA 4.0.

## Library choices

Everything can run in the browser, so each library had to work without a server. Versions are exact. The packages have permissive licences, except homr-web (see [Licence](#licence)).

### Audio and music

| Library                                                                                           | Used for                                         | Reason                                                                    |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------- |
| [demucs-web](https://www.npmjs.com/package/demucs-web)                                            | Separating the voice from the backing (HTDemucs) | Source separation in the browser, with no upload                          |
| [Basic Pitch](https://github.com/spotify/basic-pitch-ts)                                          | Finding the sung notes                           | A small model, published with the app                                     |
| [Beat This!](https://huggingface.co/openmirlab/beat-this-onnx)                                    | Finding beats and bar lines                      | Detects bar starts as well as beats, which are needed for notation        |
| [ONNX Runtime Web](https://onnxruntime.ai)                                                        | Running HTDemucs and Beat This!                  | Uses the graphics chip through WebGPU                                     |
| [homr-web](https://github.com/claudiamatosa/homr-web)                                             | Reading PDFs and photos of sheet music           | A port of homr that runs in the browser, with no upload                   |
| [OpenSheetMusicDisplay](https://opensheetmusicdisplay.org)                                        | Drawing the score                                | Reads MusicXML, so the preview and the exported file have the same source |
| [jsPDF](https://github.com/parallax/jsPDF) and [svg2pdf.js](https://github.com/yWorks/svg2pdf.js) | PDF export                                       | Vector output, so printed scores are sharp at any size                    |
| [fflate](https://github.com/101arrowz/fflate)                                                     | `.fortissimo` files                              | A small zip library, with a filter for checking sizes before unpacking    |

Playback, mixing and WAV export use the Web Audio API and code in `src/core/audio`, without a library. At another speed, the violin and the clicks are made again, and recordings are stretched a few seconds ahead (`stretch.ts`, `stretchedSource.ts`), so the pitch stays the same. Recordings are compressed with the WebCodecs API (`opus.ts`) and kept in Ogg files (`ogg.ts`). Each one is decoded and compared with the original before the WAV is removed.

Recording in Compose uses the microphone through an audio worklet (`recorder.ts`, `capture.worklet.js`). The notes are found without a model, in `src/core/recording`: `pitch.ts` follows the pitch with the YIN method, `notes.ts` turns that into notes, and `take.ts` writes them into the score. The sound is kept beside the song in the browser and in saved files, and is never sent anywhere.

### Interface

| Library                                                                     | Used for                | Reason                                                          |
| --------------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------- |
| [React](https://react.dev) and [TypeScript](https://www.typescriptlang.org) | Components and types    | Work well with Storybook and a Figma design kit                 |
| [React Router](https://reactrouter.com)                                     | Pages                   | Hash addresses, which work on GitHub Pages                      |
| [React Intl](https://formatjs.github.io)                                    | Text, numbers and dates | Standard ICU messages, with plurals                             |
| [Fontsource](https://fontsource.org)                                        | Besley, Cabin and Kalam | Fonts are published with the app, so no other site is contacted |

Styles are plain CSS with variables from Figma. State is in React context, and songs are in IndexedDB, so there is no state or database library.

### Tools

| Library                                                                               | Used for                        | Reason                                                        |
| ------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------- |
| [Vite](https://vite.dev)                                                              | Development and builds          | Supports workers and loading large libraries only when needed |
| [Storybook](https://storybook.js.org)                                                 | The design kit in code          | The same components and categories as in Figma                |
| [Vitest](https://vitest.dev) and [Testing Library](https://testing-library.com)       | Unit tests                      | Share the Vite configuration                                  |
| [Playwright](https://playwright.dev) and [axe](https://github.com/dequelabs/axe-core) | Browser and accessibility tests | Chrome, Firefox and WebKit with one set of tests              |
| [Biome](https://biomejs.dev)                                                          | Linting and formatting          | One fast tool for both, including in the commit hook          |
