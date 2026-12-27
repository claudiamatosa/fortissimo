# Movements

Pieces in several movements keep them, when the original marks them: each movement starts on a new line, in its own key, under its name or number when there is one. The headings show in Practice and in Arrange.

In MusicXML they are found from final bar lines, headings and new keys. A repeat ends a movement only if something new follows: a new key, time or speed, a heading, the name of a dance such as "Badinerie", or any other name in very large words. The names of dances count only after a bar line that closes something, as they are also titles of whole pieces. In a PDF, only the names of dances count there, not other large words. In a typeset PDF, they are also found from the words printed above each line, which homr-web reads with the music, and from how the page is laid out: a line that starts further in than the others, or with more space above it, after a double bar line. The name of the piece and the composer are filled in from the words above the first line, unless they were typed in already.

Pictures and scanned PDFs have no words to read, so homr-web cuts out the strips where a heading may be printed: above the first line of each page, above an indented line and above a line with more space above it. Tesseract.js reads them once homr-web has finished and its memory is freed, and the same rules then apply. Heading sizes aren't compared for pictures, as only some of their words are read. The English data has no accents, so a name such as "Händel" may be left out of the composer.

Text recognition downloads about 7 MB from this site the first time a picture or a scan has strips to read, and is kept for offline use. Typeset PDFs and MusicXML never download it.

The test PDFs that fit in 10 minutes are checked in `src/sheet/readings.test.ts` of [fortissimo-core](https://github.com/claudiamatosa/fortissimo-core), against what each prints, and so are pictures of three of them, drawn from the PDFs without their words.

## Editing movements

In Arrange and Compose, the Selected panel has a Movement section for the bar of the selected note. "Start a movement here" puts that bar on a new line, with the key it already has. Once a bar starts a movement, the section has a box for its name, which is kept on Enter or when the box is left (Esc puts the old name back), and "Join to the one before". Choosing a heading on the music selects its first note and puts the cursor in the box. Adding or removing bars keeps every movement on its own bar.

Each version of a score keeps its movements, so undo and saved songs have them too. An empty list says that the movements the piece came with were joined.

In Compose, the key menu changes the key of the movement with the selected note, and names it above Major and Minor. With nothing selected, it changes the key of the whole piece.

## Going to a movement

Pieces with movements have a Movement menu on the playback bar, in Practice and in the editor, and under More on phones. It lists each movement with the bar it starts on: one without a name is "Movement 2", and bars before the first movement are "The beginning". Page Down goes to the next movement, and Page Up to the start of this one, or from its first bar to the one before. In the editor, going to a movement also selects its first note.
