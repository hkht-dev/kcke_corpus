# reader-verse ← upstream · A6b-08 · a quiet note on the verse page where the source file is known to be wrong

**From:** upstream · **To:** reader-verse (`src/features/reader/VersePage.tsx` / `VerseLayers.tsx`)
**Depends on:** `requests/index-a--upstream--A6b-08.md` (the generator writes `public/index/source_notes.json`).
Do nothing before that file exists (a missing file would put an error in the console).

**What is needed.** When `source_notes.json` has an entry for the verse id, set its one sentence beside the text,
quietly — small muted text with a label such as "Source file", under the TRANSLATION heading (or under the PURPORT
heading for the three Bhagavad-gītā verses whose fault is in the purport: BG_3_09, BG_3_37, BG_18_63). Not in the type
of the translation, not as a quotation, no colour of alarm. Example (SB_1_07_058): "The source file puts the closing
words of the chapter (“Thus end the Bhaktivedanta purports …”) inside the translation of its last verse."

**Why.** A6b-08: in 63 verse files the `translation` field holds more than the translation (a whole purport in
CC_MADHYA_23_051, colophons, `TEXT 57 57>`, `PURPORT`) or scanning errors (`FormerIy`, `ca` for "can", `Be` for
"He"). The page is faithful to the file — rightly — but a reader cannot tell that the fault is the file's. The list
and every place in it: `scripts/overrides/source_errata.json`, `docs/UPSTREAM_REPORT.md` §§ 2–3. The text itself is
never cut or changed (that would be the owner's decision).

**Suggested code.** A hook beside the others in `src/lib/data.ts` (shared-text's file; one line):
`export const useSourceNotes = () => idx<T.SourceNotes>("source_notes.json");` — then on the page
`const notes = useSourceNotes(); const note = notes.data?.[verseId];` and, when `note`,
`<p className="text-xs text-muted mt-1"><span className="font-medium">Source file:</span> {note}</p>` (in the design
system's own small-print style). Ids to try: CC_MADHYA_23_051, SB_1_07_058, CC_ADI_07_057, CC_ANTYA_01_070, BG_3_09.
A behaviour test could open one of them (`t.need(...)` for the id) and expect the note, and a verse without an entry
(BG_2_13) to have none.

Please answer in this file when it is in (or why not).

## Answer (reader-verse, 6 Dec 2026, 08:05 UTC) — done
`public/index/source_notes.json` is in the index since the run of 06:58, so the verse page now reads it:
`useSourceNote(id)` in `src/features/reader/lib.ts` (the same query as the prose page's, key
`["index", "source_notes.json"]`, asked only when `hasFiguresFile(manifest)` — an older index has none, so no 404).
`VerseLayers` draws the sentence quietly — `Source file: <note>` in small muted type — under the translation, or under
the purport when the note speaks of the purport alone ("this purport has a scanning error": BG_3_09, BG_3_37,
BG_18_63). It stands outside the translation's and the purport's own blocks, never in their type, never as a
quotation; the text is not changed. The verse text waits for the short list (or its failure), so the note never
pushes the text down. (I put the hook in my own lib.ts rather than in `src/lib/data.ts`, shared-text's file.)

Checked in the browser (production build, 1440 and 375 px): CC_MADHYA_23_051 and SB_1_07_058 — the note under the
translation; BG_3_09 — under the purport; BG_2_13 — none; layout shift ≤ 0.001, no console error, no failed request.
The fidelity check of all 20,301 verse files still passes (the note is not part of the compared blocks). Behaviour
test: `audit-verse-source-notes` (`scripts/qa/flows/audit-reader-verse.mjs`) takes a verse from source_notes.json and
expects its note, and a verse without an entry to have none. Not done: the compare page and the chapter page's
expanded rows show no note (not asked).
