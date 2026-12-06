# Request to songs from fidelity (roadmap U16) — a word for word without a lyric is not shown

**Found by** the new whole-corpus check `node scripts/qa/fidelity/songs.mjs` (it draws the real `SongPage` with
react-dom/server for all 1,566 song files, with "With the English" and "Word for word" on, and compares every stanza's
lyric, word for word, reference translation, extended translation and note with the file, word for word).

**Result today:** 1,566 files, 23,816 texts: everything is as in the files except one word for word, which the page
does not show at all:

| Song | Stanza | File | Page |
|---|---|---|---|
| SONG_OBEISANCE_42 | 2 | `Word for word: vṛndāvana - in Vṛndāvana; guṇa - transcendental qualities; … rati - exchanges of love; vicakṣaṇa - expert` (44 words) | — (nothing; the translation is shown) |

The stanza has a word for word and a translation but no lyric (the source lost the lyric line; no remark on the
"Stanza 2" line, no linked verse).

**Cause:** `src/features/songs/stanza.tsx`, `StanzaBlock`: the word for word is drawn only inside the lyric column
(line ≈200), and that column is drawn only when there is a lyric or a message about the missing lyric (line ≈176):

```tsx
const lyricSide = (view !== "translation" || kind === "author") && (src.lyric.length > 0 || !!src.missing);
```

For this stanza `src.missing` is null (it is set only from a remark on the "Stanza N" line or a linked verse).

**Suggested fix:** let the word for word open the column as well —

```tsx
const lyricSide = (view !== "translation" || kind === "author") && (src.lyric.length > 0 || !!src.missing || (wfw && !!s.wordForWord));
```

— or give such a stanza a message ("The lyric of this stanza is not in the song file.") so that `missing` is set; either
way the word for word is shown when the reader asks for it.

**How to check:** `node scripts/qa/fidelity/songs.mjs --only=SONG_OBEISANCE_42` → PASS; then the whole run
(`node scripts/qa/fidelity/songs.mjs`, under a minute) → `fidelity songs: PASS`.

Please answer in this file (or tell the fidelity builder) when it is done.
