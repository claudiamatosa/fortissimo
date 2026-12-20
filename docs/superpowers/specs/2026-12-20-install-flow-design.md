# Install flow for the web app

Approved on 2026-12-20.

## Why

fortissimo can already be installed from a browser, but nothing in the app offers it, the icon is incomplete, and saved songs can be cleared by the browser. People should get fortissimo on a home screen or dock without knowing the browser menus, and saved songs should stop being at risk.

## Goals

- Installing is offered inside the app, in a way that fits the device.
- The installed app has a proper icon on every platform.
- Saved songs are kept in persistent storage where the browser allows it.

## Not included

- Opening `.fortissimo` files in the installed app, and sharing recordings from other apps. This is the next piece of work, after this one is merged.
- Tauri shells or app store listings.

## What must not happen

- A prompt on the first visit, before there is anything to lose.
- A suggestion that comes back after "Not now".
- An install entry on a browser where installing isn't possible.
- Any request to another site: the security policy in `vite.config.ts` stays as it is.

## Approaches considered

- **A. Foundations only.** Icons, manifest `id`, screenshots and persistent storage, with no new interface. Cheap, but people still have to find the browser menu.
- **B. A, plus an install flow in the app.** Chosen: it solves discovery, which is the main gap, and stays inside the existing Settings dialog.
- **C. B, plus system integration** (file handlers, share target). Separate work with different tests, so it follows B.

## Design

### Foundations

- PNG icons made from `public/icon.svg`: 192, 512, a maskable 512, and a 180 px `apple-touch-icon` linked in `index.html`. The SVG stays in the manifest.
- `public/manifest.webmanifest` gets two screenshots, one wide and one narrow. No `id` is added: without it the identity is the start address, which copies installed today already have, and a different value would turn them into a second app.
- After the first song is saved, `navigator.storage.persist()` is called once ever, since Firefox asks the person each time. A refusal or a missing API is silent.

### Logic: `src/core/install`

Works out one of four states:

| State         | When                                                               | What the interface shows                                                  |
| ------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `installed`   | `display-mode: standalone`, or `navigator.standalone` on iOS       | A line saying fortissimo is installed                                     |
| `prompt`      | A `beforeinstallprompt` event was received (Chrome, Edge, Android) | One button that opens the browser install sheet                           |
| `steps`       | iPhone or iPad, or Safari 17 or later on a Mac                     | Numbered steps: Share, then Add to Home Screen; or File, then Add to Dock |
| `unavailable` | Anything else, such as Firefox on a computer                       | Nothing                                                                   |

The `beforeinstallprompt` event is kept until it is used, and the state changes to `installed` on `appinstalled`. `src/core` never imports from `src/app`, so the state is exposed through a hook in `src/app/hooks`.

### Interface

- **Settings dialog, "Install" section**, beside "Music tools" and "Updates". Shows the button, the steps or the installed line, and is absent when the state is `unavailable`.
- **Suggestion on the songs page**, shown once after the first song is saved, with "Install" and "Not now". "Install" opens the install sheet, or shows the steps in place where there is no sheet. It doesn't show while the reminder about saving copies is due. "Not now" is remembered in the browser and the suggestion never returns. It is a quiet banner, not a dialog.
- All text is in `src/i18n/en.json`, in the teacher voice ("I", full sentences, real control names).
- Both are drawn in Figma first, in Dark and Light, for phone, tablet and desktop, with a card for any new component.

### Tests

- Unit tests beside each file in `src/core/install`, one per state, plus the storage request.
- Stories for the Settings section in each state and for the suggestion.
- End to end: each state, dismissing the suggestion and reloading, and the new states in `e2e/quality.spec.ts`.

## Decisions made by Claude, open to correction

- The suggestion appears after the first saved song, not on the first visit.
- The suggestion is a banner on the songs page, not a dialog.
- The install entry is a section of the existing Settings dialog, not a new screen.

## Left to the builder

- The exact detection of Safari on a Mac and of iPadOS, which reports itself as a Mac.
- How the icons are generated: a script in `scripts`, with the PNGs committed.
- The key under which "Not now" is stored.
