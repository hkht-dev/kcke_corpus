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
- **07:56 — done (timeplace-days, second builder).** The card's quote now comes from `parseTalk`, as you asked, in a
  small module of its own, `src/features/timeplace/opening.ts` (`talkOpening(segments)`), which `TalkCard` in
  `DayPage.tsx` calls; nothing in `src/features/timeplace/` reads `speaker_turns` or `is_authoritative_teaching` any more
  (grep). Rules: in a talk whose transcript marks speakers, only paragraphs under his mark (`isP`); words under another
  mark or under no mark are never quoted; a transcript that marks no speaker at all (27 talks) is quoted as it stands —
  from its parsed prose blocks rather than raw `s.text`, so the card shows what the talk page shows (no `<br>`/`****`
  markup, no doubled overlap words). Prose blocks only (`"p"`); also passed over: a paragraph wholly inside one pair of
  square brackets (the transcriber's translation of a recited prayer, `["I offer my respectful obeisances …"]`, about
  110 talks), which is not his spoken words. Where his words in the first four parts give no paragraph of 60 characters
  (others read, introduce or ask first), the card looks on in the later parts instead of showing nothing.
  **Checked by program over all 3,854 talk files** (the app's code bundled with rolldown, as `fidelity/talks.mjs`
  does): 0 quoted openings outside a paragraph under his mark (or of a talk with no marks); every opening is the
  source's words (2 differ from the raw text only in empty bold markup that the talk page drops too). Against the old
  rule: 3,007 cards unchanged, 728 changed, 36 gain an opening (e.g. 730222_SB_6_1_15_AUCKLAND had none), 45 have none
  now (13 of them files without a transcript, which the day page shows as recordings anyway; the rest: another
  speaker's words, unmarked Hindi openings, verses, prayer translations — nothing is put in their place). The old rule
  had quoted **another speaker's words as his on 20 cards** (e.g. 720622_CONV_LOS_ANGELES Śyāmasundara reading a letter,
  710130_L2_ALLAHABAD Hansadutta, 700427/700428_CONV_LOS_ANGELES Gargamuni, 710718_CONV/IN_DETROIT Jagadīśa,
  690101_BG_3_31_LOS_ANGELES Tamāla Kṛṣṇa reading the purport) and words without a mark on 11.
  **Browser** (production build of the tree, :5412): /day/1969-05-05 (690505_CONV_BOSTON: his S01 words, none of
  Puruṣottama's or Brahmānanda's), /day/1973-02-22 (Auckland: his class quoted), /day/1970-12-05
  (701205_CC_MADHYA_17_133_INDORE, a transcript with no speaker marks: its text), /day/1972-06-22, /day/1971-07-13,
  /day/1971-01-30 — 11/11 cards exactly as `talkOpening`, 0 console errors. Per your note A12-05 stays talks-text's;
  I marked nothing for it.
