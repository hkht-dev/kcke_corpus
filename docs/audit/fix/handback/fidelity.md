# Hand-back — fidelity (Roadmap U16: every text exactly as in the source, checked by a program at every release)

Running record, kept current while the work went on. Last state: 6 Dec 2026, 06:45 UTC.

## State at a glance

- **Done**
  - Four whole-corpus checks in `scripts/qa/fidelity/`, run by the release (stage "fidelity" of release-ops):
    `verses.mjs`, `letters.mjs`, `prose.mjs`, `songs.mjs`; shared helpers `_lib.mjs`; reviewed list of faults of the
    source `known.json` (4 entries).
  - Requests: reader-verse (done and verified), letters-people (open), songs (open), release-ops (stage; answered in
    their note to fidelity).
  - U16 marked `partly` (`docs/audit/fix/status/fidelity.jsonl`).
- **In progress** — nothing.
- **Left** (for others; see "What the coordinator must do"): the letters and songs fixes, a rehearsal with the stage,
  the talks check (talks-text), the upstream report entries.

## What was built, and how it works

Every check asks the application for its own page code and never carries a parser of its own: `_lib.mjs`
(`appModule`) bundles the page component with the project's Vite (SSR build from `<root>/src`), the check draws the
page with react-dom/server — the real page, with the file and the lists it needs in the React Query cache — and
compares the words it prints with the words of the stage 3 file, read in one stated way (`_lib.mjs`, head: NFC, white
space and spaces before closing marks are layout, a dash is a word of its own, link code `[[t|label]]` reads as its
label, a pair of asterisks in one line is emphasis, a lone asterisk is a character). Myers word diff; each difference
is printed with its words (`[-file-]{+page+}`), all of them in `report.json`.

| Check | Page drawn | Compared | Result 6 Dec 2026 (wall, load ≈ 50) |
|---|---|---|---|
| `verses.mjs` | `VerseLayers` (study mode, every layer) | 20,301 files, 101,819 texts: script, transliteration, word for word, translation, every purport paragraph | **PASS** — 0 differences, 2 known source faults (68 s) |
| `letters.mjs` | `LetterPage` (whole page) | 6,582 letters: `[data-letter-text]` without `[data-added]` vs `body_text` + `postscript` | **FAIL** — 680 letters, one page fault (postscript label runs into its first word); 122 places accepted as layout (48 s) |
| `prose.mjs` | `ProseChapter` (whole page) | 402 chapters, 786 texts: every `data-p` block vs the file's paragraphs; heading lines must be in the `<header>` | **PASS** — 0 differences, 2 known source faults, 2 places accepted as layout (11 s) |
| `songs.mjs` | `SongPage` (whole page; "With the English" and "Word for word" on) | 1,566 files, 23,816 texts: lyric, word for word, reference translation, extended translation, note of every stanza | **FAIL** — 1 stanza: a word for word without a lyric is not shown (26 s) |

Rules the checks state (each in the head of its file):
- **Layout, not words** (`_lib.mjs`, `layoutOnly`): where the file runs two parts together without a space and the page
  sets them apart in blocks of their own ("Hope you are wellYours affectionately,"), the difference is accepted and
  counted. Children of a flex or grid container are blocks (as the browser's own text of the page has them).
- **Prose headings**: a roman numeral of a heading line counts when the heading prints its value ("V." / "Chapter 5").
- **Songs**: asterisks are characters (the page writes each out); markdown escapes `\X` are undone; the labels "Stanza
  N", "Lyric:", "Word for word:", "Translation:", "Extended translation:", "Note:" and the conversion's remarks on them
  are not words of the song; text of a linked verse, the page's messages and a duplicate's borrowed stanzas are not
  compared (they are not text of the song file).

Release contract (release-ops' note `docs/audit/fix/requests/fidelity--release-ops--U16.md`, answered there): no
arguments; root from the script's own place; `FIDELITY_OUT` gets `report.json` and the temporary bundle (nothing into
the repository); exit 0 / 1 / 2 (2 = could not run: missing data, the app's code does not build, nothing compared);
the last line printed is the summary. Tested so: all four from another working directory with `FIDELITY_OUT` set
(exit codes 1, 0, 1, 0; bundles removed), and `--only=NOPE` → `COULD NOT RUN …`, exit 2.

Use by hand: `node scripts/qa/fidelity/<kind>.mjs [--only=ID,ID] [--limit=N] [--out=report.json] [--show=N]`.

## Requests written

| File | To | State |
|---|---|---|
| `docs/audit/fix/requests/reader-verse--fidelity--U16.md` | reader-verse | **done, verified**: word for word "--" was drawn as " — " (BG_8_10, CC_MADHYA_12_219); `VerseLayers` now draws the file's dash |
| `docs/audit/fix/requests/letters-people--fidelity--U16.md` | letters-people | **open**: `LetterPage.tsx` ≈ line 447, `<strong className="mr-1.5 …">{lead}</strong>` has no space after it: "P.S.Also" in 680 letters (examples and one-line fix in the file) |
| `docs/audit/fix/requests/songs--fidelity--U16.md` | songs | **open**: `stanza.tsx` ≈ line 176, the word for word of a stanza without lyric is not drawn (SONG_OBEISANCE_42 stanza 2, 44 words) |
| `docs/audit/fix/requests/release-ops--fidelity--U16.md` | release-ops | **open**: keep the stage in every release; say when it has run in a rehearsal |

## Faults of the source (in `known.json`; for `docs/UPSTREAM_REPORT.md`)

All four are broken link code of the source's conversion — a closing "]]" without its opening "[[" — which the pages
rightly do not show:
- `CC_MADHYA_17_096` purport ¶1 and `CC_MADHYA_22_100` purport ¶3: "(Bg. 15.15)]]".
- `NOD_CH13` and `NOD_CH35`: "brahma-bhuta*[*SB 4.30.20] ]]".

## Foreign files touched

None. (Appended an answer to release-ops' note addressed to fidelity, and a "verified" line to my own request to
reader-verse.)

## Not checked

- Talks — talks-text's `scripts/qa/fidelity/talks*.mjs` (A12-14, A12-15); they may use `_lib.mjs`.
- Titles, headings of verses and letters, song profiles (title, author, subtitle) — fields, not texts.
- The song sing-along view, print layouts, the verse drawer, search excerpts.
- The knowledge layer (AI-extracted, not source text).

## What the coordinator must do

1. Have letters-people apply the one-line fix (request above) and songs theirs: until then a release stops at the
   "fidelity" stage (or runs with `FIDELITY=0` and the reason in its notes).
2. Have release-ops confirm the stage in a rehearsal; then U16 can be marked fixed (by the coordinator or fidelity).
3. Put the four source faults above into `docs/UPSTREAM_REPORT.md` (owner of that file).
4. A12-16 (character-for-character tests of letters, songs and word for word at every release) is delivered by these
   checks; A12-15 (no mark-up code on a reading page) is covered for verses, letters, prose and songs (link code and
   asterisk pairs read as their text, so any code the page showed would be a difference).

## Partly-done pass (third account, from 2026-12-07T05:45Z)

U16 → **fixed**. The two page faults were fixed by their owners (letters-people 6 Dec 06:42 and 08:10, songs 06:41;
answers in their request files), talks-text's `talks.mjs` joined the folder, and the release stage "fidelity" ran in a
real release: release 16 (`releases/16.json`, app dc19e8bf29ea) — letters, prose, songs, talks, verses all PASS. Re-run
7 Dec 05:46–05:50 UTC on the working tree, as the stage runs them (from /tmp, `FIDELITY_OUT` set, no arguments):
all five exit 0 — letters 6,582 files 0 differences (295 layout places); prose 402, 0 (11 known source faults); songs
1,566, 0; talks 3,854, 0; verses 20,301, 0 (19 known source faults). The fidelity checks also run on GitHub (job
"code" of app-checks.yml, green on 7 Dec). Left for others: the known source faults in `known.json` belong in
`docs/UPSTREAM_REPORT.md` (upstream builder).
