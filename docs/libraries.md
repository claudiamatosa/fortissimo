# Library choices

Everything can run in the browser, so each library had to work without a server. Versions are exact. The packages have permissive licences, except homr-web (see [Licence](../README.md#licence)).

## Audio and music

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

## Interface

| Library                                                                     | Used for                | Reason                                                          |
| --------------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------- |
| [React](https://react.dev) and [TypeScript](https://www.typescriptlang.org) | Components and types    | Work well with Storybook and a Figma design kit                 |
| [React Router](https://reactrouter.com)                                     | Pages                   | Hash addresses, which work on GitHub Pages                      |
| [React Intl](https://formatjs.github.io)                                    | Text, numbers and dates | Standard ICU messages, with plurals                             |
| [Fontsource](https://fontsource.org)                                        | Besley, Cabin and Kalam | Fonts are published with the app, so no other site is contacted |

Styles are plain CSS with variables from Figma. State is in React context, and songs are in IndexedDB, so there is no state or database library.

## Tools

| Library                                                                               | Used for                        | Reason                                                        |
| ------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------------------- |
| [Vite](https://vite.dev)                                                              | Development and builds          | Supports workers and loading large libraries only when needed |
| [Storybook](https://storybook.js.org)                                                 | The design kit in code          | The same components and categories as in Figma                |
| [Vitest](https://vitest.dev) and [Testing Library](https://testing-library.com)       | Unit tests                      | Share the Vite configuration                                  |
| [Playwright](https://playwright.dev) and [axe](https://github.com/dequelabs/axe-core) | Browser and accessibility tests | Chrome, Firefox and WebKit with one set of tests              |
| [Biome](https://biomejs.dev)                                                          | Linting and formatting          | One fast tool for both, including in the commit hook          |
