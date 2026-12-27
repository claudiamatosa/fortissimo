# Development

The [README](../README.md#run-it) shows how to start the app and Storybook. `AGENTS.md` has the rules for changing the design and the code.

## Models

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

## Changing a rule

The rules for notes, beats and sheet music are in [fortissimo-core](https://github.com/claudiamatosa/fortissimo-core), installed at one exact commit. To change one:

1. Change it in fortissimo-core, with a test, and push.
2. Put the new commit in `package.json`, both in `dependencies` and in `allowScripts`, and run `npm install`. The second one lets npm build the package.
3. Run the checks here, and do the same in fortissimo-api.

To try a change before pushing it, run `npm run build` in fortissimo-core and `npm install --no-save --install-links ../fortissimo-core` here. Run `npm install` to go back to the pinned commit.

## Languages

All text is in `src/i18n/en.json`, in the standard ICU format. To add a language, translate that file, save it as, say, `pt.json`, and list it in `src/i18n/locales.ts`. In development, `?lang=en-XA` shows a pretend language that makes untranslated text stand out; the end-to-end tests use it too.

## Design tokens

This is an experiment in sharing a design system between Figma and Claude Code, so that both sides stay up to date.

`src/design-system/tokens/figma-tokens.json` is exported from the "Foundations" page of the [Figma file](https://www.figma.com/design/akprPhozdIgSmzZnQ7P0GP), and `npm run tokens` turns it into CSS variables for the app and Storybook. Change tokens in Figma, not in the CSS. Exporting is a manual step for now. `AGENTS.md` explains how components are kept in sync.

## Icons and screenshots

The icons in `public/icons` and the screenshots in `public/screenshots` are made by scripts, and are committed:

```sh
npm run icons        # the PNG icons, from public/icon.svg
npm run screenshots  # the pictures shown when installing, from the build for end to end tests
```

Run `npm run icons` again after changing `public/icon.svg`. Run `npm run screenshots` again after changing the songs page, so that the pictures match it.

## Deploy

Pushing to `main` runs the unit tests and the Playwright tests. If both succeed, the app is deployed to GitHub Pages, with Storybook at `/storybook`. In the repository settings, set Pages to deploy from GitHub Actions.

Firefox and Safari are tested as well, without holding back a deployment.
