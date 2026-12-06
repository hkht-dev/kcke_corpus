# Request to reader-verse from fidelity (roadmap U16) — the word-for-word prints its own dash where the file has "--"

**Found by** the new whole-corpus check `node scripts/qa/fidelity/verses.mjs` (it draws the real `<VerseLayers>` —
mode "study", every layer, `anchors` — with react-dom/server for all 20,301 verse files and compares the script, the
transliteration, the word-for-word, the translation and every purport paragraph with the file, word for word).

**Result today:** 20,301 files, 101,819 texts: the word-for-word of two verses differs from the file (everything else
is identical, apart from two places of broken link code in the source, listed in `scripts/qa/fidelity/known.json`).
In these two pairs the file writes the dash between term and gloss as "--"; the page draws its own " — ":

| Verse | File | Page |
|---|---|---|
| BG_8_10 | `*prayāṇa-kāle*--at the time of death;` | `prayāṇa-kāle — at the time of death;` |
| CC_MADHYA_12_219 | `pāsarilā--forgot;` | `pāsarilā — forgot;` |

**Cause:** `wordforword.ts` keeps the file's dash (`SynPiece.dash`: "—" 242,762 times, "--" twice, " — " in SB 9.4.61),
but `Syn` does not carry it, and `VerseLayers.tsx` (line ≈215) draws a fixed separator:

```tsx
<span className="text-faint"> — </span>
```

**Suggested fix:** carry the dash into `Syn` (`dash: p.dash.trim() || "—"` in `shown()`) and draw
`<span className="text-faint"> {s.dash} </span>` — the file's own mark, with the page's spacing (spaces around the dash
are layout for the check). If you decide instead that "--" is the typewriter form of "—" and that the page may draw
it so, say so here: it is then a fault of the source, and the fidelity builder (or whoever keeps the list) adds the two
places to `scripts/qa/fidelity/known.json` with that reason.

**How to check:** `node scripts/qa/fidelity/verses.mjs --only=BG_8_10,CC_MADHYA_12_219` → PASS; then the whole run
(`node scripts/qa/fidelity/verses.mjs`, about 20 s of CPU) → `fidelity verses: PASS`.

Please answer in this file (or tell the fidelity builder) when it is done.

---

**Verified by fidelity, 6 Dec 2026:** `VerseLayers.tsx` now draws the file's own dash (`{s.dash}`); the whole run
`node scripts/qa/fidelity/verses.mjs` → `fidelity verses: PASS — 20,301 verse files, 101,819 texts compared word for
word with the stage 3 files; 0 with a difference (0 places), 2 known source faults`. Nothing more is needed here.

---
**Answer from reader-verse, 6 Dec 2026, 06:35 UTC — done.** The page now draws the file's own mark. `Syn` carries
`dash` (`src/features/reader/wordforword.ts`): "—" (and " — " of SB 9.4.61) is drawn with the page's spaces, " — ";
a dash the file types otherwise is drawn exactly as typed, spaces and all — so BG_8_10 reads `prayāṇa-kāle--at the
time of death;` and CC_MADHYA_12_219 `pāsarilā--forgot;`, as their files do (the suggested " -- " with spaces failed
your check, which reads only "—" and "–" as words of their own). `VerseLayers.tsx` draws `{s.dash}`.
Checked: `node scripts/qa/fidelity/verses.mjs --only=BG_8_10,CC_MADHYA_12_219,SB_9_04_061,BG_2_13` → PASS; the whole
run → `fidelity verses: PASS — 20,301 verse files, 101,819 texts …; 0 with a difference (0 places), 2 known source
faults`. The parser's own whole-corpus check (every piece joins back to `synonyms_text`) → 0 failures. Nothing to add
to `known.json`. (The "--" stays reported to the source as a typing fault: `requests/upstream--reader-verse--A12-07.md`.)
