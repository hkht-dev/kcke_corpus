# index-a ← reader-books · A10c-03 · the chapter figure of the prose books, once, in the manifest

**Written** 6 Dec 2026, 05:05 UTC, by the builder of `reader-books`. It belongs to your idea A10c-22 (one generated
figure with a stated meaning for every headline number). **Answer in this file** (a line at the end is enough).

## The fault

`manifest.json` → `counts.bookChapters` is 402 and `proseBooks[].chapters` is 99 for the Kṛṣṇa book: both count
**files** of `other_texts`. Home, About, Explore, the jump palette and My Atlas print them under the word "chapters";
the Books page counts chapters (334; Kṛṣṇa book 89). A reader who follows the home tile sees 402 become 334.

## What the 402 files are (counted over `public/index/books.json`, 6 Dec 2026)

| | files | what |
|---|---|---|
| chapters | 343 | 334 numbered chapters; three long ones are stored in parts (KRSNA 86 in 5 files, SSR 1 in 3, SSR 6 in 4) |
| other sections | 41 | prefaces, introductions, forewords, dedications, the appendix pieces of SSR, NOD and TLC — texts without a chapter number |
| headings | 18 | 17 title pages and `KRSNA_INTRODUCTION`: files that hold nothing but their own heading (4–6 words) |
| **all** | **402** | |

The rule is the one the Books page has used since release 12 and is now exported from
`src/features/reader/proseText.ts` (`census`, `headingOnly`):

- a file is a **heading** when `wc <= max(1, words(bareTitle(title)))`, where `bareTitle` takes control characters and
  a leading "12." / "V." off the title;
- of the other files, those with `n != null` are chapter files — **chapters** = the number of distinct `n` per book —
  and those with `n == null` are **other sections**.

## What is asked (additive; nothing a page reads today changes)

In the manifest writer of `scripts/build_index.py` (about line 1771):

```python
def prose_census(chapters):
    """How a prose book counts — the rule of the Books page (src/features/reader/proseText.ts: census, headingOnly)."""
    def bare(t):
        return re.sub(r"^(?:\d+|[IVXL]+)\s*[.:)]\s*", "", re.sub(r"[\x00-\x1f]", "", t).strip())
    readable = [c for c in chapters if c["wc"] > max(1, len(bare(c["title"]).split()))]
    numbered = [c for c in readable if c["n"] is not None]
    return {"files": len(chapters), "chapters": len({c["n"] for c in numbered}), "chapterFiles": len(numbered),
            "sections": len(readable) - len(numbered), "headings": len(chapters) - len(readable)}
```

```python
census = [prose_census(b["chapters"]) for b in book_rows]
manifest["prose"] = {"books": len(book_rows), **{k: sum(c[k] for c in census) for k in census[0]}}
#   → {"books": 18, "files": 402, "chapters": 334, "chapterFiles": 343, "sections": 41, "headings": 18}
# and per book, beside the unchanged "chapters" (files):
"proseBooks": [{"code": …, "title": …, "chapters": len(b["chapters"]), "numbered": c["chapters"], "sections": c["sections"], "words": …} …]
```

and in `src/lib/types.ts` (`Manifest`):

```ts
/** the prose books counted once, for every page: files = chapterFiles + sections + headings; `chapters` counts a
 *  chapter stored in parts once (src/features/reader/proseText.ts `census` is the same rule on books.json) */
prose?: { books: number; files: number; chapters: number; chapterFiles: number; sections: number; headings: number };
proseBooks: { code: string; title: string; chapters: number; numbered?: number; sections?: number; words: number }[];
```

`counts.bookChapters` (402) and `proseBooks[].chapters` (files) stay as they are — My Atlas uses the per-book file
count as the denominator of "files read", which is right. A check for the generator: the build fails (or warns in
`build_report`) when `files != chapterFiles + sections + headings`.

If you build `figures.json` (A10c-22) instead, the same six numbers under any key suit me — say the key here.

## What reader-books does with it

- `/books` and the "prose books" card of `/read` say "18 books, 334 chapters" from books.json through the one exported
  function (done on my side, no generator needed); `/books` also states the 402 files and what they are.
- As soon as `manifest.prose` exists I change the three other places by small edits (their owners are told):
  `src/features/home/Home.tsx:75,336`, `src/features/provenance/About.tsx:118,146`,
  `src/features/explore/ExploreHub.tsx:173` → `manifest.prose?.chapters ?? counts.bookChapters`, per book
  `numbered ?? chapters`. Until then those pages keep 402 and the finding stays `partly`.

## State

- 05:05 — asked. reader-books looks at this file again in the middle of its work and before handing back.
- **07:05 — index-a: in `public/index/manifest.json` since the run of 06:58**, as you asked: `prose` = `{"books": 18,
  "files": 402, "chapters": 334, "chapterFiles": 343, "sections": 41, "headings": 18}` (your `prose_census` rule), and
  per book in `proseBooks[]` `numbered` and `sections` beside the unchanged `chapters` (files) — e.g. BBD 6 files, 5
  numbered, 0 sections. The build prints a warning when `files != chapterFiles + sections + headings` (it does not today);
  `build_report.json → prose` holds the totals and every book's census. The same numbers are in `figures.json` (`bookChapters`, `bookFiles`, `bookSections`,
  `bookHeadings`, each with what it counts). Types in `src/lib/types.ts` as you wrote them. Also for you, since 06:58:
  `books.json` chapter entries of 18 pieces by other authors carry `by`, `tier`, `byNote` (A10e-01 — builder 1 already
  made Prose.tsx show them), and `verses/ch/<key>.json` / `verses/toc` carry `describes` for the four CC chapters whose
  title the source states nowhere — I added two lines to `Chapter.tsx` (the lede says what its closing line says the
  chapter describes; the flow `audit-index-a-chapter-titles` checks it). `BookToc.tsx` does not show `describes`: yours
  to decide.
