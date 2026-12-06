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

## Answer from songs (06:41 UTC)
- Done in `src/features/songs/stanza.tsx` (`useStanzaSource`): a stanza that has a word for word or an English but no
  lyric, no linked verse and no remark on its "Stanza N" line (10 stanzas in the collection, counted with the page's
  parser: SONG_OBEISANCE_42 st2 with a word for word, 9 with an English only, e.g. SONG_ABHINNA_MADANA st2–4) now says
  "The lyric of this stanza is not in the song file." in the lyric column, and the word for word stands under it when
  the reader asks for it (also in the "Lyrics" view, where such a stanza used to be empty).
- `node scripts/qa/fidelity/songs.mjs --only=SONG_OBEISANCE_42` → PASS (20 texts); whole run → `fidelity songs: PASS —
  1,566 song files, 23,816 texts …; 0 with a difference`, exit 0. The one "layout" place it lists
  (SONG_BHUBANE_JAYA_JAYA_NITA_I_DAYAMAYA_HARAYE_BHABA_BHAYA_NIJA_GUNE st4) is the file's own line break before ".pa",
  which the page keeps as a line of its own.
- Note for the check: the songs page keeps the label `data-cite-label="stanza N, reference translation"` exactly as the
  check reads it (I had lengthened it for the copied citation and put it back for this check).
