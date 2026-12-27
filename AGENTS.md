# Working on fortissimo

`README.md` explains how to run the app, `docs/development.md` how to test it, and `docs/architecture.md` how the code is organised.

## Figma is required

The design lives in the [fortissimo Figma file](https://www.figma.com/design/akprPhozdIgSmzZnQ7P0GP): its "Start here" page says what is where. Screens are on the "Screens" page, tokens on "Foundations", and components on three pages with the same categories as the code. The [earlier file](https://www.figma.com/design/mEZY3Lw81M4LoEaHYtHRYm), from when the app was called Counterpoint, shows the layouts that are still to be rebuilt. Don't change it.

You need the Figma MCP server, with edit access to that file. Before any visual change, check that its tools are available. If they aren't, stop and ask the user to install or reconnect it. In Claude Code:

```sh
claude plugin install figma@claude-plugins-official
```

then sign in through `/mcp`. Other tools can connect to `https://mcp.figma.com/mcp`.

## Always keep Figma and the code in sync, both ways

Figma is the source of truth. Draw new screens, states and text there first, then build them, and compare the result with the drawing before calling it done.

This covers components, text, states and screens. A change to any of them is finished only when Figma and the code match, so do it without being asked and before committing.

- **Changed in code:** update Figma in the same piece of work, then check the screens that use it.
- **Changed in Figma:** update the component, its CSS and its story to match.
- **They already differ:** Figma is right, so change the code to match. Tell the user what differed. Ask first only if that would remove something people can do.

When you do this:

- Look for an existing component in both places before making a new one. Extend it if it's close.
- Use the same names for components, variants and states, such as `Play button` with `Surface=Backing` and `<PlayButton surface="backing">`.
- Edit the main component on its "Components" page, not copies on the screens. Keep colours, spacing and radii linked to variables.
- Change tokens in Figma, export them to `src/design-system/tokens/figma-tokens.json`, then run `npm run tokens`. Never edit `tokens.css`.
- A new component gets a card on the Figma page and section of its category, saying what it is for and its name in code.
- Screens on the "Screens" page are grouped by device and flow, with codes such as C3 and labelled arrows. Put a new screen in its group, with an arrow and a prototype link to it, and keep the overview map right.
- Say in your summary what you changed in Figma and what still differs.

## Code

- Pages go in `src/app/pages`, logic in `src/logic`, and reusable interface parts in `src/design-system`. `src/logic` never imports from `src/app`.
- A component used by one page goes in `pages/<page>/components`. `src/app/components` and `src/app/hooks` are only for what several pages share.
- Only the entry points (`App`, `Root` and `main`) sit loose in `src/app`. Routing goes in `src/app/routing`, providers in `src/app/providers` and helpers for the interface in `src/app/helpers`. `src/shared` is divided the same way, into `dom`, `hooks` and `text`. `src/test/structure.test.ts` checks this.
- Every `components` folder is divided by purpose, such as `actions`, `playback` or `score`. Use an existing category if one fits. Story titles follow the same path, as in `App/Playback/Transport`.
- Every component has a story, and `src/stories/stories.test.tsx` renders them all. Use `InSong` and `WithEditor` for components that need an open song or the editor.
- A component that knows nothing about songs or scores belongs in `src/design-system`, with a story and a matching Figma component. It takes its text as props.
- Fix what Biome reports. If a rule is wrong for one line, use `biome-ignore` with the reason.
- One component per file, in its own folder with its CSS and, where useful, a story.
- Styles are CSS modules, such as `Button.module.css`, with short names: `styles.primary`. A component never uses the module of another one. To restyle a component from outside, pass it a `className`, and where both set the same thing, write the rule as `.parent .child`, so that it wins whatever loads last. Classes many components use are in `src/design-system/shared.module.css`, and `base.css` styles only plain elements. Join names with `cx`. `src/test/styles.test.ts` finds missing and unused classes.
- Code finds elements by `data-` attributes, and tests by role, text or test ID, never by a class name written as text.
- All text goes in `src/i18n/en.json`.

## Songs and scores

- The rules for notes, beats and sheet music are in [fortissimo-core](https://github.com/claudiamatosa/fortissimo-core), which fortissimo-api uses too. Change a rule there, with a test, then raise the commit here. Never copy one into the app. `docs/development.md` shows how.
- Every change to a score goes through `score/edit` of fortissimo-core, which keeps measures full. Nothing else edits notes.
- `score/performance` of fortissimo-core decides what is heard and when. Playback, clicks and audio exports all follow it.
- Songs are saved in people's browsers, where those from any earlier version must keep opening, and in `.fortissimo` files. Files from before the app had this name (`.ffortissimo`, `.counterpoint` and `.counterpart`) aren't supported. New fields are optional. If an older app couldn't read a file, raise `VERSION` in `practiceFile.ts`, and test that earlier versions still open.

## Security

- Never trust what comes from a file. When songs get a new field, `readDetails.ts` must check and copy it, or it is lost. For a field of a score, that is `score/readScore` of fortissimo-core.
- The page may only contact itself. If something new is blocked, change how it works before loosening the policy in `vite.config.ts`.
- Pin models by commit and fingerprint, GitHub actions by commit, and packages by exact version.

## Accessibility

Aim for WCAG 2.2 AAA. `e2e/quality.spec.ts` checks every screen, and new screens join its list.

- Text needs 7:1 contrast, in both Dark and Light. Change the colour in Figma, then export it. `contrast.test.ts` checks the pairs of colours, and `e2e/quality.spec.ts` every screen in both modes.
- The top bar and the bottom bar are the same in Light and Dark: in Figma their colours are fixed to Dark, and in code they have `data-colours="dark"`. A dialog has `data-colours="page"`, so that one opened from a bar follows the page.
- Colour · Semantic has a Dark and a Light mode. Words on purple, red or near-black fills use `text/on-action`, and hovers on the surroundings use `action/hover-on-dark`, so that both modes work.
- Anything that can be dragged also works with buttons and the keyboard.
- Targets are at least 44 px for touch, set in the component's own CSS with `pointer: coarse`. Editor tools are the exception: 36 px with a mouse and 38 px on tablets, as drawn in Figma, so that five fit in a row.
- A button's accessible name includes the words it shows.

## Memory

A recording takes about 20 MB a minute in memory for each copy, and the audio models take 264 MB.

- Make copies of recordings only when they are heard or exported, as `lazyTrack` and `arrangeTracks` do.
- Keep long work in the worker and end it with `terminate()`, which is what frees the models.
- A PDF stops being read as soon as the pages read so far add up to more than 10 minutes, rather than at the end.
- `e2e/performance.spec.ts` fails if copies are left behind.

## Before finishing

Always write unit tests and end to end tests for all logic and components. Put unit tests beside the file they cover, using the helpers in `src/test`. Cover new flows and their error states in `e2e`, importing `test` from `e2e/test.ts`, which fails on unexpected page errors. Put temporary files in `.tmp`, which git ignores.

Before every push, run `npm run format`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run e2e`, and push only if every one of them succeeds: check their exit codes, not just their output. A push that changes only documents, such as `BACKLOG.md`, doesn't need them. Commits in between don't need the whole run, but a very large change does: run them all before committing it. Pushing to `main` deploys the app.
