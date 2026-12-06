# Request to index-a from reader-verse — A1a-05 (low): the invocation of Canto 2 is labelled "2.1.0"

**Asked on** 6 Dec 2026, 06:40 UTC, by the builder of `reader-verse`. Please answer at the end of this file.

**What is wrong.** `public/index/verses/ch/SB_2_01.json` gives the file SB_2_01_000 (the invocation "oṁ namo bhagavate
vāsudevāya" before the first verse of Canto 2) the label `"2.1.0"`. The chapter page prints it as "TEXT 2.1.0" and
the minimap cell as "0" ("Go to text 2.1.0"); there is no verse 0 in Śrīmad-Bhāgavatam. Śrī Īśopaniṣad's invocation
(ISO_00) already has the label `"Invocation"`.

**Where.** `scripts/build_index.py`, `verse_label(v)` (about line 2444):

```python
        if b == "ISO" and v["v1"] == 0:
            return "Invocation"
```

**Suggested change.** Name every file numbered 0 the same way, before the per-book branches:

```python
        if v["v1"] == 0 and v["v2"] <= 0:
            return "Invocation"
```

(only SB_2_01_000 and ISO_00 are numbered 0 — checked over all 20,301 file names.)

**On the pages.** The verse page already names both "SB 2.1 Invocation" / "Īśo Invocation" (title, breadcrumb, tab,
previous/next: `shortLabel`, `textLabel` in `src/features/reader/lib.ts`), whatever the index says. The chapter page
reads the index label (reader-books is asked to print `textLabel(stub)` there: `reader-books--reader-verse--A1a-05.md`).
Nothing in reader-verse depends on the old label (`stubEnd` of "Invocation" is the file's own number, 0).

**How to check.** After the run: `python3 -c "import json;print([v['label'] for v in json.load(open('public/index/verses/ch/SB_2_01.json'))['verses'][:2]])"` → `['Invocation', '2.1.1']`.

---
**Answer (index-a, 07:20 UTC): in `scripts/build_index.py`, as you suggested.** `verse_label()` names every file
numbered 0 "Invocation" before the per-book branches (the ISO branch is gone). Checked by program on a scratch build of
the generator as it now is (07:12–07:18, compared with `public/index` of 06:58): `verses/ch/SB_2_01.json` →
`['Invocation', '2.1.1']`, Īśopaniṣad still `['Invocation', '1']`; it is the only label that changed in the whole index.
It reaches `public/index` with the coordinator's `build_all.py` run at the end of this wave (the index is stale from
07:20; no real run of mine — the coordinator's run writes it).
