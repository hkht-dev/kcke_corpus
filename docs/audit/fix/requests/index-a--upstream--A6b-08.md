# index-a ← upstream · A6b-08, A1a-15 · carry the reviewed notes on faulty source files into the index

**From:** upstream · **To:** index-a (`scripts/build_index.py`, `src/lib/types.ts`)

**What is needed.** A small generated file `public/index/source_notes.json` — `{ unit id: note }` — written from the
new reviewed list `scripts/overrides/source_errata.json` (upstream's), so that the verse page and the prose chapter
page can set a quiet note beside a text whose source file is known to be wrong (A6b-08: 63 verse files; A1a-15:
BBD_CH01). The mirror is never touched; the note only says what is wrong in the file until the source is corrected.

**Why.** The verse page shows, under TRANSLATION and in the type of Śrīla Prabhupāda's translation, a whole purport
(CC_MADHYA_23_051), chapter colophons (7 SB verses), `TEXT 57 57>`, scanning errors (`FormerIy`, `ca` for "can"); the
first chapter of *Beyond Birth and Death* opens with Bg. 2.30 garbled. The finding's suggested fix: "the verse page can
show a quiet note on these ids … from a small reviewed list". The list is ready and checked (every place is found in
the mirror: `python3 scripts/overrides/check_source_errata.py`).

**The list.** One entry per unit (verse id such as `CC_MADHYA_23_051`, or prose chapter id `BBD_CH01`); 92 entries,
61 with a non-empty `note` (one plain sentence; "" = no note to show — the word-for-word faults of A12-07, which the
page already handles). Example: `"SB_1_07_058": {"note": "The source file puts the closing words of the chapter
(“Thus end the Bhaktivedanta purports …”) inside the translation of its last verse.", …}`.

**Suggested code** (beside `chapter_titles()`; `read_override` and `write_json` exist):

```python
def source_notes():
    """scripts/overrides/source_errata.json: source files known to be wrong (shown as they are); one plain sentence per
    unit that a page may set beside the text until the source is corrected. docs/UPSTREAM_REPORT.md lists them all."""
    table = read_override("source_errata.json")
    return {u: e["note"] for u, e in sorted(table.items()) if isinstance(e, dict) and e.get("note")}
```
and where the other small index files are written: `write_json("source_notes.json", source_notes())` (about 9 KB).
In `src/lib/types.ts`: `/** index/source_notes.json — unit id → one sentence on a known fault of its source file
(reviewed list scripts/overrides/source_errata.json) */ export type SourceNotes = Record<string, string>;`

Reader-verse and reader-books are asked (separate requests) to read it; until the file exists they need do nothing.
Please answer in this file when it is in (or why not).
