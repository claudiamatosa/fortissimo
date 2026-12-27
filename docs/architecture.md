# How the code is organised

## Folders

`src/app` holds the routes, what pages share (`components` and `hooks`) and one folder per page, in the order people use them:

- `pages/songs` lists saved songs, to open, edit the details of or delete.
- `pages/import` opens an audio file.
- `pages/processing` shows progress while the score is made, and `pages/details` the details of MusicXML before it opens.
- `pages/edit` changes the notes and adds rests and symbols, on tablets and computers. `pages/compose` writes a song from an empty page. Both are made of `components/editor`.
- `pages/practice` plays the written part and follows it, at any speed, from any note, or on repeat.

The rules that turn notes, beats and pages into notation are in a package, [fortissimo-core](https://github.com/claudiamatosa/fortissimo-core), so that the app and [fortissimo-api](https://github.com/claudiamatosa/fortissimo-api) give the same score. The package makes, edits, checks and plays through scores, and reads and writes MusicXML. Import each file by name, as in `@claudiamatosa/fortissimo-core/score/edit`.

`src/logic` holds the logic that needs a browser or a song, and never imports from `app`:

- `engine` separates the voice (HTDemucs), finds its notes (Basic Pitch) and the beats (Beat This!), in a worker. `types.ts` adds the steps and failures of a server to those of the package.
- `sheet` reads PDFs and pictures with homr-web, and the words in them.
- `server` makes scores on a fortissimo-api server instead, when one is chosen in Settings. `client.ts` speaks to it from a worker, and `onServer.ts` checks what comes back.
- `audio` decodes, plays and renders sound.
- `pieces` holds the ready-made pieces: what each one is and where it comes from (`catalogue.ts`), the music as compressed MusicXML, and the opening bars and length of each (`summaries.json`, written from the music by `npx vitest run src/logic/pieces -u`). The music is loaded only when a piece is chosen, and `samples.ts` picks those the walkthrough shows. The sources are in [Pieces to choose from](pieces.md).
- `project` describes the open song and its undo history, saves songs in IndexedDB (`library.ts`), and reads and writes `.fortissimo` files.
- `offline` is the service worker (`serviceWorker.ts`, built as `sw.js` with the names of every file of the build), what it keeps, and checking for updates.
- `install` works out how the app can be installed (`installState.ts`), keeps the browser install event for a button to use later (`installer.ts`), and asks the browser to keep saved songs (`persist.ts`).

`src/design-system`, `src/i18n` and `src/shared` hold the design kit, text and small helpers. In `src/app`, routing, providers and interface helpers have folders of their own, and `src/shared` is divided into `dom`, `hooks` and `text`.

Components are grouped by what they are for, such as `actions`, `playback` or `score`, in three places: `src/design-system/components` for general ones, `src/app/components` for those used on several pages, and `pages/<page>/components` for those used on one page. Storybook uses the same groups. Each component has a separate folder with styles, tests and a story. `src/stories` has what stories need to run inside an open song, and a test that renders all of them. `npm run lint` enforces one component per file. Imports from other folders start with `@/`.

## Addresses

Addresses use `#` because GitHub Pages cannot redirect paths. The pages of a song include the ID of the song, so refreshing opens the same one.

## Saving

A song is kept in the browser and saved there after every change. A `.fortissimo` file is a copy of it: opening one adds the song to the browser, and later changes reach the file only through "Save file" or Ctrl S. The bar at the bottom of a song shows both: whether the changes are saved in the browser, and whether the file has them.

"Save file" uses the first of three ways that is available (`src/shared/dom/saveFile.ts`):

1. In Chrome and Edge on a computer, the file the song came from is written over. A song with no file gets a save dialog once. The link to the file is kept with the song in IndexedDB, never in a file.
2. On phones and tablets where the share sheet accepts the file, the share sheet opens.
3. Everything else gets a download.

End-to-end tests run as a browser that can only download. A test that needs one of the other two sets `fileAccess` to `files` or `share` (`e2e/test.ts`).

## Installing

The app can be installed from Chrome and Edge, and added to the Home Screen or Dock from Safari. `src/logic/install` tells the cases apart, and the songs page suggests installing once there is a song. The suggestion waits while the reminder about saving copies is due, and the steps end with a line about “Save music”, because songs saved in Safari don’t carry over to an app added from it.

## Sound

Playback, mixing and WAV export use the Web Audio API and code in `src/logic/audio`, without a library. At another speed, the violin and the clicks are made again, and recordings are stretched a few seconds ahead (`stretch.ts`, `stretchedSource.ts`), so the pitch stays the same. Recordings are compressed with the WebCodecs API (`opus.ts`) and kept in Ogg files (`ogg.ts`). Each one is decoded and compared with the original before the WAV is removed.

The backing of sheet music is made from the parts other than the violin (`ensemble.ts`), when a song is opened. The name of a part decides between strings, winds and piano. A long or dense piece falls back to the piano, which takes less work.

Recording in Compose uses the microphone through an audio worklet (`recorder.ts`, `capture.worklet.js`). The notes are found without a model, in `src/logic/recording`: `pitch.ts` follows the pitch with the YIN method, `notes.ts` turns that into notes, and `take.ts` writes them into the score. The sound is kept beside the song in the browser and in saved files, and is never sent anywhere.

## Security

- The page can only load and contact files from the same site. `vite.config.ts` adds that policy when building.
- Saved files can come from anyone, so `readDetails.ts` checks every value before using it. Scores are checked by `score/readScore` of fortissimo-core.
- The models are fixed to exact versions, and checked against their fingerprints after downloading. Workers download them, and only from a fixed list.

### Contacting a server

Someone can choose a fortissimo-api server in Settings. The policy above doesn't cover workers, so `serverWorker.ts` contacts it, and is the only code that takes an address from the page.

- **Address:** it has to be https, except for a server on the same device.
- **Answers:** they are checked in the same way as saved files, and cut off when they are too large.
- **API key:** it is kept in the browser as plain text, and sent only to that server. No cookies are sent.
- **Redirects:** they are refused. A browser can still follow one while a file is being uploaded, and the answer is then thrown away.
