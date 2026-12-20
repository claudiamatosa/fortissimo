# Install Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Installing fortissimo is offered inside the app in a way that fits the device, the installed app has a proper icon, and saved songs are kept in persistent storage.

**Architecture:** A small module in `src/core/install` works out an install state from the browser and keeps the `beforeinstallprompt` event. A hook in `src/app/hooks` exposes it to an "Install" section in the Settings dialog and to a one-time suggestion on the songs page. Icons and screenshots are PNGs in `public`, made by scripts that use the Playwright already installed.

**Tech Stack:** React 19, TypeScript, Vite 8, CSS modules, Vitest, Playwright, Storybook. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-20-install-flow-design.md`

## Global Constraints

- Read `AGENTS.md` first. Its rules apply to every task: Figma before code, one component per file with a story, text in `src/i18n/en.json`, tests beside the files, `src/core` never imports from `src/app`.
- Work on a new branch `install-flow` made from `main`.
- No new packages and no request to another site. The policy in `vite.config.ts` is not changed.
- No prompt on the first visit. The suggestion never returns after "Not now". No install entry where installing isn't possible.
- Interface text is in the teacher voice: load the `cm-writing-as-the-violin-teacher` skill before writing it. The text in this plan is a draft for Figma.
- Writing rule for all text, comments and commit messages: things don't own, want, know, say or decide. No possessives for things ("the song name", not "the song's name").
- Text needs 7:1 contrast in Dark and Light. Touch targets are at least 44 px with `pointer: coarse`.
- Temporary files go in `.tmp`.
- Before the push: `npm run format`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run e2e`, each checked by exit code, and never in the same script as the push.

## Review Focus

1. **The install event arrives after Settings is open.** The section appears without closing the dialog. Test in Task 3 (`subscribe`) and Task 5.
2. **The browser install sheet is dismissed.** The event can be used only once, so the button goes away until the browser sends a new event, and nothing throws. Test in Task 3.
3. **`localStorage` refuses** (private windows, storage turned off). "Not now" still holds for the visit and persistent storage is still requested. Tests in Tasks 2 and 6.
4. **An iPad that reports itself as a Mac.** It gets the iPhone and iPad steps, not the Mac ones. Test in Task 3.
5. **Both reminders are due.** Only the copies reminder shows. Test in Task 6.
6. **Firefox asks the person before granting persistent storage.** The request is made once ever, so the question can't come back with each save. Test in Task 2.

## File Structure

| File                                                        | Responsibility                                                       |
| ----------------------------------------------------------- | -------------------------------------------------------------------- |
| `scripts/build-icons.mjs`                                   | Renders the PNG icons from `public/icon.svg`                         |
| `scripts/build-screenshots.mjs`                             | Takes the two manifest screenshots from the e2e build                |
| `public/icons/*.png`, `public/screenshots/*.png`            | Committed output of the scripts                                      |
| `src/core/install/persist.ts`                               | Requests persistent storage once                                     |
| `src/core/install/installState.ts`                          | Pure function from browser facts to an install state                 |
| `src/core/install/installer.ts`                             | Keeps the install event, notifies listeners, opens the install sheet |
| `src/app/hooks/useInstall.ts`                               | The installer as a React hook                                        |
| `src/app/components/settings/InstallSteps/`                 | The numbered steps for iPhone and iPad or Safari on a Mac            |
| `src/app/components/settings/InstallApp/`                   | The "Install" section of Settings                                    |
| `src/app/pages/songs/useInstallSuggestion.ts`               | Whether the suggestion is due, and "Not now"                         |
| `src/app/pages/songs/components/storage/InstallSuggestion/` | The suggestion on the songs page                                     |

---

### Task 1: Draw it in Figma

**Files:** none in the repository. Figma file `akprPhozdIgSmzZnQ7P0GP`.

- [ ] **Step 1:** Check that the Figma tools are available with edit access. If not, stop and ask the user to reconnect.
- [ ] **Step 2:** Find the Settings component and the `Notice` component with `Kind=Reminder` (used by the copies reminder). Extend them; don't draw new ones where these fit.
- [ ] **Step 3:** Add to Settings an "Install" section between "Music tools" and "Updates", with three variants: `State=Prompt` (hint and one button), `State=Steps` (hint and three numbered steps, for `Device=iOS` and `Device=Mac`), `State=Installed` (one line).
- [ ] **Step 4:** Add a `Install steps` component (numbered list of three) with a card saying what it is for and the name in code, `InstallSteps`.
- [ ] **Step 5:** On the "Screens" page, add the songs page with the install suggestion (a `Notice`, `Kind=Reminder`, with "Not now" and "Install fortissimo") for phone, tablet and desktop, and the variant with the steps shown in place of the buttons. Put them in the songs group with an arrow, a prototype link and a code, and update the overview map.
- [ ] **Step 6:** Write the text with the `cm-writing-as-the-violin-teacher` skill, starting from these drafts:

| Key                           | Draft                                                                                           |
| ----------------------------- | ----------------------------------------------------------------------------------------------- |
| `install.title`               | Install                                                                                         |
| `install.hint`                | Once it’s installed, fortissimo opens from your home screen or dock, and your songs stay saved. |
| `install.button`              | Install fortissimo                                                                              |
| `install.installed`           | fortissimo is installed on this device.                                                         |
| `install.ios.1` / `.2` / `.3` | Tap Share. / Choose Add to Home Screen. / Tap Add.                                              |
| `install.mac.1` / `.2` / `.3` | Open the File menu. / Choose Add to Dock. / Click Add.                                          |
| `install.suggestion.title`    | Keep fortissimo on this device                                                                  |
| `install.suggestion.text`     | I recommend installing it. Songs in a browser can be cleared after a while without a visit.     |
| `install.notNow`              | Not now                                                                                         |

- [ ] **Step 7:** Check both colour modes, then show the user the frames and wait for approval of the look and the text before Task 4.

Tasks 2 and 3 don't depend on the drawing and can go ahead meanwhile.

---

### Task 2: Icons, screenshots, manifest and persistent storage

**Files:**

- Create: `scripts/build-icons.mjs`, `scripts/build-screenshots.mjs`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/maskable-512.png`, `public/icons/apple-touch-icon.png`, `public/screenshots/wide.png`, `public/screenshots/narrow.png`
- Create: `src/core/install/persist.ts`, `src/core/install/persist.test.ts`
- Modify: `public/manifest.webmanifest`, `index.html`, `package.json` (scripts), `src/core/offline/files.ts`, `src/core/offline/files.test.ts`, `src/core/project/library.ts`, `e2e/hosting.spec.ts`

**Interfaces:**

- Produces: `keepSongs(storage?: StorageManager, memory?: Storage): Promise<void>` in `src/core/install/persist.ts`.

- [ ] **Step 1: Icons.** Write `scripts/build-icons.mjs`: with `chromium` from `@playwright/test`, open a page showing `public/icon.svg` and save screenshots at 192, 512 and 180 px. For `maskable-512.png`, draw the icon at 80% of the width, centred, on `#4a3f54` (the manifest `background_color`), so that nothing important is outside the safe zone. `apple-touch-icon.png` is 180 px with no transparency, on the same colour. Add `"icons": "node scripts/build-icons.mjs"` to `package.json`. Run it and look at the four files.
- [ ] **Step 2: Screenshots.** Write `scripts/build-screenshots.mjs`: serve `.tmp/dist-e2e` (from `npm run build:e2e`), open the songs page with one song at 1280×720 (`wide.png`) and 390×844 (`narrow.png`) in Dark, and save to `public/screenshots`. Add `"screenshots": "node scripts/build-screenshots.mjs"`. Run it and look at both files.
- [ ] **Step 3: Failing test** in `src/core/offline/files.test.ts`: `chooseFiles` given `screenshots/wide.png` (100 000 bytes) returns it in neither `kept` nor `later`; given `icons/icon-192.png` returns it in `kept`.
- [ ] **Step 4:** Add `path.startsWith('screenshots/')` to `isLeftOut` in `src/core/offline/files.ts`. Run `npx vitest run src/core/offline/files.test.ts`. Expected: pass.
- [ ] **Step 5: Manifest and page.** In `public/manifest.webmanifest`, keep the SVG icon and add:

```json
{ "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
{ "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
{ "src": "icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
```

and

```json
"screenshots": [
  { "src": "screenshots/wide.png", "sizes": "1280x720", "type": "image/png", "form_factor": "wide", "label": "Your songs" },
  { "src": "screenshots/narrow.png", "sizes": "390x844", "type": "image/png", "form_factor": "narrow", "label": "Your songs" }
]
```

Don't add `id`: without it the identity is the start address, which is what copies installed today already have, and a different value would turn them into a second app. In `index.html` add `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />` after the icon link.

- [ ] **Step 6: End to end.** In `e2e/hosting.spec.ts`, add a test that fetches the manifest and, for every `icons[].src` and `screenshots[].src`, expects status 200 and content type `image/…`, and that `link[rel="apple-touch-icon"]` resolves to a 200. Run `npx playwright test e2e/hosting.spec.ts`. Expected: pass.
- [ ] **Step 7: Failing tests** in `src/core/install/persist.test.ts`, with a fake `StorageManager` and a fake `Storage`:
  - `asks once`: `persisted()` resolves `false`; after two calls of `keepSongs`, `persist` was called once.
  - `doesn’t ask when already kept`: `persisted()` resolves `true`; `persist` not called.
  - `is silent when refused`: `persist()` rejects; `keepSongs` resolves.
  - `is silent without the API`: `keepSongs(undefined)` resolves.
  - `still asks when memory refuses`: `memory.getItem` and `setItem` throw; `persist` called once in the call.
- [ ] **Step 8:** Implement `keepSongs(storage = navigator.storage, memory = localStorage)`. The key is `'storage-asked'`, written before `persist()` is called.
- [ ] **Step 9:** In `browserLibrary().save` in `src/core/project/library.ts`, call `void keepSongs()` after a save succeeds. Add to the existing library test: after `save`, the fake `persist` was called. Run `npx vitest run src/core`. Expected: pass.
- [ ] **Step 10: Commit** "Add PNG icons and screenshots for installing, and ask for songs to be kept".

---

### Task 3: Install state and installer

**Files:**

- Create: `src/core/install/installState.ts`, `installState.test.ts`, `installer.ts`, `installer.test.ts`
- Modify: `src/app/main.tsx`

**Interfaces:**

- Produces, in `installState.ts`:

```ts
export type InstallState = 'installed' | 'prompt' | 'ios' | 'mac' | 'unavailable';
export interface InstallFacts {
  standalone: boolean;
  hasPrompt: boolean;
  userAgent: string;
  touchPoints: number;
}
export function installState(facts: InstallFacts): InstallState;
```

- Produces, in `installer.ts`:

```ts
export interface Installer {
  state: () => InstallState;
  subscribe: (listener: () => void) => () => void;
  /** Opens the browser install sheet. `false` when there is no event to use or the sheet was dismissed. */
  install: () => Promise<boolean>;
}
export function startInstall(target?: Window): Installer; // the first call listens; later calls return the same one
```

- [ ] **Step 1: Failing tests** in `installState.test.ts`, one per row, in this order of precedence:

| Facts                                                | Result        |
| ---------------------------------------------------- | ------------- |
| `standalone: true`, anything else                    | `installed`   |
| `hasPrompt: true`                                    | `prompt`      |
| iPhone Safari user agent                             | `ios`         |
| Chrome on iPhone user agent (`CriOS`)                | `ios`         |
| Mac Safari 17 user agent, `touchPoints: 5` (an iPad) | `ios`         |
| Mac Safari 17 user agent, `touchPoints: 0`           | `mac`         |
| Mac Safari 16 user agent                             | `unavailable` |
| Mac Chrome user agent, `hasPrompt: false`            | `unavailable` |
| Firefox on Windows                                   | `unavailable` |

Use real user agent strings.

- [ ] **Step 2:** Implement `installState`. Run `npx vitest run src/core/install/installState.test.ts`. Expected: pass.
- [ ] **Step 3: Failing tests** in `installer.test.ts`, with a fake window (`EventTarget` plus `matchMedia` and `navigator`):
  - `keeps the event`: dispatch `beforeinstallprompt`; `preventDefault` was called, `state()` is `prompt`, and a subscriber was called.
  - `opens the sheet`: `install()` calls `prompt()` on the event; with `userChoice` `{ outcome: 'accepted' }` it resolves `true`.
  - `can’t use an event twice`: with `{ outcome: 'dismissed' }`, `install()` resolves `false` and `state()` is no longer `prompt`; a second `install()` resolves `false` without calling `prompt()` again; a new event makes it `prompt` again.
  - `notices installing`: dispatch `appinstalled`; `state()` is `installed`.
  - `starts installed`: `matchMedia('(display-mode: standalone)').matches` is `true`, or `navigator.standalone` is `true`; `state()` is `installed`.
  - `stops telling`: the function returned by `subscribe` removes the listener.
- [ ] **Step 4:** Implement `startInstall`. `BeforeInstallPromptEvent` isn't in the TypeScript library: declare the type in `installer.ts`.
- [ ] **Step 5:** In `src/app/main.tsx`, call `startInstall()` before rendering, in every mode (the event can come before React mounts).
- [ ] **Step 6:** Run `npx vitest run src/core/install` and `npm run typecheck`. Expected: pass.
- [ ] **Step 7: Commit** "Work out whether and how the app can be installed".

---

### Task 4: `useInstall` and the install steps

**Files:**

- Create: `src/app/hooks/useInstall.ts`, `src/app/hooks/useInstall.test.tsx`
- Create: `src/app/components/settings/InstallSteps/InstallSteps.tsx`, `.module.css` (only if Figma needs it), `.stories.tsx`, `.test.tsx`
- Modify: `src/i18n/en.json`

**Interfaces:**

- Consumes: `startInstall`, `InstallState` from Task 3.
- Produces: `useInstall(): { state: InstallState; install: () => Promise<boolean> }` (with `useSyncExternalStore`), and `<InstallSteps device="ios" | "mac" />`, an ordered list of the three steps.

- [ ] **Step 1:** Add the `install.*` keys to `en.json` with the text approved in Figma.
- [ ] **Step 2: Failing tests.** `useInstall.test.tsx`: the hook returns `unavailable`, then `prompt` after a `beforeinstallprompt` event on `window`. `InstallSteps.test.tsx`: `device="ios"` renders a list with three items, the second containing "Add to Home Screen"; `device="mac"` contains "Add to Dock".
- [ ] **Step 3:** Implement both, and stories `App/Settings/InstallSteps` for each device.
- [ ] **Step 4:** Run `npx vitest run src/app/hooks/useInstall.test.tsx src/app/components/settings src/stories`. Expected: pass.
- [ ] **Step 5: Commit** "Add the steps for installing from Safari".

---

### Task 5: The "Install" section of Settings

**Files:**

- Create: `src/app/components/settings/InstallApp/InstallApp.tsx`, `.stories.tsx`, `.test.tsx`
- Modify: `src/app/components/settings/Settings/Settings.tsx` (between `<AudioTools />` and `<AppUpdates />`), `Settings.test.tsx`

**Interfaces:**

- Consumes: `useInstall`, `InstallSteps`.
- Produces: `<InstallApp />`, a `<section>` like `AppUpdates`, or `null` when the state is `unavailable`.

- [ ] **Step 1: Failing tests** in `InstallApp.test.tsx` (mock `useInstall`):
  - `prompt`: heading "Install", the hint, and a button "Install fortissimo" that calls `install` when clicked.
  - `ios` and `mac`: the hint and the list of steps, no button.
  - `installed`: the installed line, no button and no list.
  - `unavailable`: nothing rendered.
  - `appears when the event comes`: with the real hook, rendered as `unavailable`, then a `beforeinstallprompt` event; the button appears.
- [ ] **Step 2:** Implement `InstallApp` and add it to `Settings`. Stories `App/Settings/InstallApp` for the four visible states.
- [ ] **Step 3:** Run `npx vitest run src/app/components/settings src/stories src/test`. Expected: pass.
- [ ] **Step 4:** Compare each state with the Figma frames in Dark and Light, at phone and desktop widths. Fix the code where they differ.
- [ ] **Step 5: Commit** "Offer installing in Settings".

---

### Task 6: The suggestion on the songs page

**Files:**

- Create: `src/app/pages/songs/useInstallSuggestion.ts`, `useInstallSuggestion.test.tsx`
- Create: `src/app/pages/songs/components/storage/InstallSuggestion/InstallSuggestion.tsx`, `.module.css`, `.stories.tsx`, `.test.tsx`
- Modify: `src/app/pages/songs/SongsPage.tsx:129`, `SongsPage.test.tsx`

**Interfaces:**

- Consumes: `useInstall`, `InstallSteps`, `useCopiesReminder` (for `isDue`), `Notice`, `Button`.
- Produces:

```ts
export function useInstallSuggestion(songs: SavedSong[]): { isDue: boolean; notNow: () => void };
```

`isDue` is true when there is at least one song, the install state is `prompt`, `ios` or `mac`, and "Not now" was never chosen. The key is `'install-not-now'`, read and written like `ASKED` in `useCopiesReminder.ts`, including the `try`/`catch`.

- [ ] **Step 1: Failing tests** in `useInstallSuggestion.test.tsx`:
  - not due with no songs; due with one song and state `prompt`; not due with state `installed` or `unavailable`.
  - after `notNow()`, not due, and still not due in a newly mounted hook.
  - `localStorage.setItem` throws: after `notNow()`, not due for the rest of the visit.
- [ ] **Step 2: Failing tests** in `InstallSuggestion.test.tsx`:
  - state `prompt`: "Install fortissimo" calls `install`; when it resolves `true` the notice goes.
  - state `ios`: "Install fortissimo" shows the steps in the notice, in place of that button; "Not now" stays.
  - "Not now" removes the notice.
- [ ] **Step 3: Failing test** in `SongsPage.test.tsx`: when the copies reminder is due and the suggestion is due, only the copies reminder is shown.
- [ ] **Step 4:** Implement the hook and the component with `Notice kind="reminder"`, as `CopiesReminder` does. In `SongsPage.tsx`, render `<InstallSuggestion songs={songs} />` only when the copies reminder isn't due. Story `App/Songs/Storage/InstallSuggestion` in the `prompt` and `ios` states.
- [ ] **Step 5:** Run `npx vitest run src/app/pages/songs src/stories src/test`. Expected: pass.
- [ ] **Step 6:** Compare with the Figma frames for phone, tablet and desktop, in Dark and Light.
- [ ] **Step 7: Commit** "Suggest installing once there is a song to keep".

---

### Task 7: End to end tests, documents and the full run

**Files:**

- Create: `e2e/install.spec.ts`
- Modify: `e2e/helpers.ts`, `e2e/quality.spec.ts`, `README.md`

- [ ] **Step 1:** In `e2e/helpers.ts` add `offerInstall(page, outcome: 'accepted' | 'dismissed')`, which dispatches a fake `beforeinstallprompt` event on `window` with `prompt()` and `userChoice`, and `asInstalled(page)`, an init script that makes `matchMedia('(display-mode: standalone)')` match.
- [ ] **Step 2:** Write `e2e/install.spec.ts`:
  - no suggestion and no "Install" section in Settings on a first visit with no event.
  - with a song and `offerInstall(page, 'accepted')`: the suggestion shows; "Install fortissimo" removes it.
  - "Not now", then reload and `offerInstall` again: no suggestion, and Settings still has the "Install" section.
  - `offerInstall(page, 'dismissed')` in Settings: the button goes and no page error is raised.
  - a context with an iPhone user agent: Settings shows the three steps with "Add to Home Screen".
  - `asInstalled`: Settings shows the installed line and the songs page has no suggestion.
- [ ] **Step 3:** Add to `screens` in `e2e/quality.spec.ts`: `'install suggestion'`, `'install steps'` (iPhone user agent, steps open in the suggestion) and `'settings with install'`.
- [ ] **Step 4:** In `README.md`, add `src/core/install` where the folders are described, and the `icons` and `screenshots` scripts, with when to run them again (a changed icon, or a changed songs page).
- [ ] **Step 5:** Run, one at a time, checking each exit code: `npm run format`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run e2e`. Safari tests need the display on.
- [ ] **Step 6:** By hand, on the preview build: install from Chrome on a computer, and check the icon. If an Android phone and an iPhone are at hand, check the home screen icon on each; say in the summary which were not checked.
- [ ] **Step 7: Commit** "Test installing end to end". In the summary, say what changed in Figma and what still differs. Don't push or merge without the user asking.

After this is merged, the next piece of work is C: opening `.fortissimo` files in the installed app and sharing recordings to it.
