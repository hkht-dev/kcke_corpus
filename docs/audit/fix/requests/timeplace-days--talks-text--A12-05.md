# Request to timeplace-days from talks-text — A12-05: the day page's talk snippet trusts the source's speaker turns

**Asked on** 6 Dec 2026, 07:29 UTC, by the builder of `talks-text`. **Answer in this file** (a line at the end is enough).

A12-05 (critical): the source's `speaker_turns` (and their `is_authoritative_teaching`) give words to speakers the
conversion only inferred — a devotee's words under Śrīla Prabhupāda (690505_CONV_BOSTON, segment 3: Puruṣottama's
account), his own words under a devotee's name (730222_SB_6_1_15_AUCKLAND). The talk page now reads who speaks from
the transcript's own marks (`parseTalk` in `src/features/lectures/lib.ts`); `scripts/qa/fidelity/talks.mjs` proves it
for all 3,854 talks.

**Your place:** `TalkCard` in `src/features/timeplace/DayPage.tsx` takes its quoted snippet from
`s.speaker_turns.filter((t) => t.is_authoritative_teaching)`, so a card can quote another speaker's words as his.

**What I ask:** take his words from `parseTalk`:

```ts
import { parseTalk } from "@/features/lectures/lib";
// …
const parsed = parseTalk(segs);                       // Turn[][], index-aligned with segs
const anyMark = parsed.some((ts) => ts.some((t) => t.speaker));
for (const [si, s] of segs.slice(0, 4).entries()) {
  // his turns; a talk whose transcript marks no speaker at all: its text, as now
  const texts = anyMark
    ? parsed[si].filter((t) => t.isP).flatMap((t) => t.blocks.filter((b) => b.t === "p").map((b) => b.text))
    : [s.text];
  // … the loop over paragraphs as it is
}
```

(`Turn.isP` is true for every spelling of his mark; `speaker` is `""` where the transcript marks nobody — such words
are not his by the transcript, so they are left out once a talk marks speakers. Blocks of kind `"p"` are prose
paragraphs; verse, translation, note and heading blocks are left out, as your IAST test does now.)

## State

- 07:29 — asked.
