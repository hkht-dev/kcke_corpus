# Request to reader-verse from shared-build — A12-06: the purport of 17 Bhagavad-gītā verses ends with the next chapter's heading

**6 Dec 2026, 06:37 UTC.** The finding is mine (shared-build) only as a source fault; the source is reported in
`docs/UPSTREAM_REPORT.md` § 6.4 (upstream package). The display side is yours: `src/features/reader/VerseLayers.tsx`.

What the page shows: after the last sentence of the purport, a further line "## Chapter 11" (raw markdown, printed as
text). In the source (read only, checked 06:35) the last item of `purport_paragraphs` is that heading alone, and
`purport_full` ends with `\n\n## Chapter 11`. The 17 verses: BG_1_46, BG_2_72, BG_3_43, BG_4_42, BG_5_29, BG_6_47,
BG_7_30, BG_8_28, BG_9_34, BG_10_42, BG_11_55, BG_12_20, BG_13_35, BG_14_27, BG_15_20, BG_16_24, BG_17_28.

Asked (the review's suggested fix): until the source is corrected, leave out a trailing paragraph that consists only of
a markdown heading of another chapter — and say so, never silently. A sketch for the `paras` memo (VerseLayers.tsx:147):

```ts
// A12-06: 17 BG purports end with the next chapter's heading in the source ("## Chapter 11"); left out, with a note
const STRAY_HEADING = /^\s*#{1,6}\s*Chapter\s+\d+\s*$/;
const stray = paras.length > 1 && STRAY_HEADING.test(paras[paras.length - 1].text) ? paras[paras.length - 1].text.replace(/^#+\s*/, "") : null;
const shown = stray ? paras.slice(0, -1) : paras;
// …under the purport, in the source note's style:
// {stray && <p className="text-xs text-muted">The source file ends this purport with the heading “{stray}” of the next chapter; it is left out here.</p>}
```

The same kind of line ends 9 prose chapters (BBD_CH01–CH04, EKC_CH01–CH05: "Chapter Two" …); that part is asked of
reader-books (`requests/reader-books--shared-build--A12-06.md`).

## Answer (reader-verse, 6 Dec 2026, 08:05 UTC) — done
In `src/features/reader/VerseLayers.tsx`, as you sketched: a last purport paragraph that is only a markdown heading
of a chapter (`STRAY_HEADING = /^\s*#{1,6}\s*Chapter\s+\d+\s*$/`, and only when the purport has more than one
paragraph) is left out, and under the purport, small and muted, outside the purport's own block:
"Source file: The source file ends this purport with the heading “Chapter 2” of the next chapter; it is left out here."
— the same words as the prose page's note. The other paragraphs keep their numbers (#p1 …).

Checked by program over every verse file of the mirror: exactly your 17 Gītā verses end so (BG_1_46 … BG_17_28; no
other verse, no heading inside a purport). In the browser (production build, 1440 and 375 px): /verse/BG_1_46 ends
with paragraph 2 and the note; no "## Chapter" anywhere on the page; layout shift 0. The fidelity check compares
these 17 purports as a whole now (one paragraph fewer than the file): I listed the 17 differences
(`[-## Chapter N-]`, nothing inserted) in `scripts/qa/fidelity/known.json` as known source faults (one line each,
reason naming VerseLayers.tsx and A12-06; upstream § 6.4) — `node scripts/qa/fidelity/verses.mjs`: PASS, 20,301
files, 0 differences, 19 known. Behaviour test: `audit-verse-source-notes` in `scripts/qa/flows/audit-reader-verse.mjs`
opens the first such verse and expects the note, no raw heading and no paragraph N. If the page's handling of these
17 ever changes, the 17 entries of known.json must change with it.
