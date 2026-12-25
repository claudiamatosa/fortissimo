# fortissimo

An app for practising violin pieces by playing along, and for arranging and composing music for students.

**[Open the app](https://fortissimo.claudiamatosa.dev)**

Your music stays private: it is processed in the browser, and never uploaded, unless you choose [a server of your own](docs/functionality/making-scores-on-a-server.md).

## What you can do

- **Choose a piece** that is ready to play, from beginner to advanced.
- **Make a score** from a recording, a PDF or a photo of sheet music, or a MusicXML file.
- **Practise** by playing along, at any speed, from any note, or on repeat.
- **Arrange** the notes, and add rests and symbols, on a tablet or a computer.
- **Compose** a song from an empty page.
- **Save** songs in the browser, or as files to keep and share.
- **Work offline** once the app has been opened.

Scores made from recordings aren't perfect, so expect to correct some notes. [Functionality](docs/functionality/README.md) describes each part.

## Run it

```sh
nvm use              # the Node version in .nvmrc
npm install          # also turns on the commit hook
npm run dev          # the app
npm run storybook    # the design kit
```

The first score from a recording downloads about 260 MB of models, and the first PDF or photo about 175 MB. The browser keeps them. Recordings are fastest in a browser with WebGPU, such as a recent Chrome or Edge.

## Why it was made

The app was designed in Figma and built with the help of Claude Code, to learn how to:

- keep Figma and an app in sync, with design tokens, Storybook and the instructions in [AGENTS.md](AGENTS.md)
- run complex logic only in the browser, so that the app can be hosted as plain files, such as on GitHub Pages

## Read more

- [Functionality](docs/functionality/README.md): what the app does, one page for each part
- [Development](docs/development.md): tests, languages, design tokens and deploying
- [How the code is organised](docs/architecture.md): the folders, saving, installing, sound and security
- [Library choices](docs/libraries.md): what each library is for, and why it was chosen

## Licence

[GNU Affero General Public License v3.0](LICENSE). The build lists the licences of everything it includes in `licenses.md`.

Sheet music is read with [homr-web](https://github.com/claudiamatosa/homr-web), a port of [homr](https://github.com/liebharc/homr), licensed under AGPL-3.0 with a permission for apps that only call it. The permission requires the credit shown while sheet music is read. The homr model weights are licensed under CC BY-SA 4.0.
