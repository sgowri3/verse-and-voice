# Verse & Voice

A browser-based songbook for musicians. Paste a song's full lyrics and they are split into Male, Female, and Together parts, then set the full song duration to scroll the lyrics evenly from top to bottom. Start, pause, resume, or restart the scroll at any time.

## Adding a song

Choose **+ Add song**, paste the lyrics, and put a label wherever the singer changes. A label applies until the next one. A new voice or heading starts a new part; blank lines stay as stanza gaps.

```
Male:
First part

Female:
Next part
F: a label can also start a line

[Together: Chorus]
Everyone joins in
```

`M:`, `F:`, `Both:`, `Duet:`, `[Male]`, and headings such as `Chorus`, `Verse 2`, `Pallavi`, or `Antara` are recognised. Unlabelled lines count as Together. You can also select lines and choose a voice, or tap a stanza's label in the preview.

To build a song one part at a time, use **+ Add section**: choose who sings, give it an optional name, type the lyrics, and add it to the end of the song.

## Word-by-word duets

When a line is split between singers, tap a word to pass it to the next singer. This works in **+ Add section** and in the preview. You can also type it, for example `M: Zara F: zara`. A single word sung by someone else is saved as `{F:zara}` (or `{M:…}`, `{B:…}`), and those parts show each word in its singer's colour.

## On a phone

The lyrics fill the screen. Play, time, duration and start over sit in a bar at the bottom. **☰** opens the song list, where you add, search, reorder, back up and restore songs. On Android, the corner button in the bottom bar switches to full screen.

## Song order

Choose **⇅ Reorder** beside **Song library**, move songs with the arrows, then choose **Done**. The order is saved in this browser and included in backups.

## Backup and Restore

**↓ Backup** downloads all your songs as one file. **↑ Restore** loads such a file on any device or browser. New songs are added; if a song differs from the one already there, you're asked before it's replaced. You can also choose to use the backup's song order.

## Running it

Open `index.html` in a modern browser, or run `node server.js` and visit `http://127.0.0.1:18765`. The published copy is at https://sgowri3.github.io/verse-and-voice/. Songs are stored in each browser's local storage, so they don't sync between devices and can be lost if browser data is cleared. Back them up regularly. The included sample lyrics are original and can be edited or deleted.
