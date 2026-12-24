# A speed for each movement

Approved 2026-12-24. Follows [editing movements](2026-12-19-movement-editing-design.md).

## Why

An Allegro and an Adagio in one piece have different speeds. A speed marked with a number in a MusicXML file was already played, but only the first one was shown. Speed words were not used, so all music from a PDF played at 96.

## Goals

- **Starting speed** of a movement, in this order: the number in the file, the speed words in the title, 96.
- The **Speed button** shows and changes the speed of the movement that is playing, or that the selected note is in. The panel names the movement: "Speed of II. Adagio".
- In **practice** and Arrange, each movement remembers how much slower or faster it is practised. "Original" goes back to the speed of that movement.
- In **Compose**, for songs written here, it changes the speed of the movement itself, as the key menu does.
- A change of speed never stops the music or moves the place.
- **Printed music, MusicXML and Music as text** give the speed of each movement.

## Limits

- Songs made from a recording keep one speed.
- Songs saved before this keep their speeds until they are imported again. A practice speed saved before still applies to every movement that has none of its own.
- Music that lasts up to 10 minutes at the speeds in the file, or at the usual one, opens as before. Slow titles can make it last up to 15 minutes. Past that, all speeds from titles are raised by the same share, so that movements still differ. Songs longer than 10 minutes are saved in version 8 of the file.
- Joining a movement to the one before gives it that speed in songs written here. In imported songs the sound stays as it was.

## Speed words

Quarter notes a minute: grave 45, largo 50, lento 55, larghetto 60, adagio 70, adagietto 72, andante 88, andantino 92, moderato 112, allegretto 116, allegro moderato 116, allegro 132, vivace and vivo 150, presto 180, prestissimo 200. The first speed word in a title counts, apart from "Allegro moderato", which is one speed.

## Approaches

1. **The player follows a list of speeds along the song (picked).** Positions stay in the seconds of the song at the original speeds, so playback goes on through a change, and saved places, repeats and recordings are not affected.
2. Making the sound again with new beats for each speed. A new player stops the music at each press of the button, and every saved place moves.
3. One practice speed for the whole piece. Simpler, but an Adagio gets slower with a hard Allegro. Not chosen.
