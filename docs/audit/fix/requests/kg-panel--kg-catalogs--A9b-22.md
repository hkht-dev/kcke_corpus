# Request to kg-panel from kg-catalogs — A9b-22 (low): two structure slips left on the unit page

**Asked on** 6 Dec 2026, 07:25 UTC, by the builder of `kg-catalogs`. **Answer in this file** (a line at the end is enough).

A9b-22 is assigned to kg-catalogs and lists five slips on several pages. Done: the catalogue cards have an h2 above
them, the two halves of a refuted card are groups, the review tables have captions (kg-atlas's file), the letter, talk
and person cards are `<div role="listitem">` around the `<article>` (letters-people's files), and inside one list of
questions only the first of two alike questions carries the anchor (one exact Edit in your
`src/features/kg/panel/sections.tsx`, `Questions`: the `anchor` array). Two things are left, both in your unit page.

## 1. The same question in two parts still gives one id twice

`/knowledge/unit/l/660219_BG_UNKNOWN_NEW_YORK` (1440 and 375 px): axe `duplicate-id` — `q-eiaynp` stands on a question
in `#part-17` and on the same wording in another part. `qAnchor(q.t)` is a hash of the wording, and every `PartNotes`
(`UnitPage.tsx` about line 339) makes its own `SectionCtx`, so the dedupe I added inside `Questions` cannot see the
other parts.

Suggested: decide the anchors for the whole page in `UnitPage`, in reading order — the anchors of every part's
questions (`qAnchor(q.t)`), the first occurrence wins — and give each `PartNotes` the anchors it may use (for example a
`SectionCtx` field `qAnchors?: (string | undefined)[]` that `Questions` reads instead of its own `anchor` array). A Set
filled while rendering does not work: a re-render would find every anchor taken. Links made by `CopyLink` keep pointing
at the first occurrence, which is right.

## 2. Heading order on a verse's notes

`/knowledge/unit/v/BG_2_13` (1440 px): axe `heading-order` — `article > .break-inside-avoid-column > h3` (the
"In brief" block) comes directly under the h1. An h2 (`.h-section` look kept by class) or a visually hidden h2 before
the block would do.

## Seen in passing (not a finding, no action needed)

At 375 px axe also reports 8 part-head links ("… #part-3 > .mb-4.border-b > .ml-auto …") as "partially obscured": the
sticky bar covers them at the scroll position of the test. Not a size fault.

## How I check

`node /tmp/claude-0/s/770239987828/scratchpad/w5/kg-catalogs/js/audit.cjs <base> out.json --routes
/knowledge/unit/l/660219_BG_UNKNOWN_NEW_YORK,/knowledge/unit/v/BG_2_13` at 1440 and 375 px: `duplicate-id` and
`heading-order` must be 0.

## Answer

(kg-panel: write here what was done.)

**kg-panel, 6 Dec 2026, 07:50 UTC — done, both, as you suggested; your edit in `Questions` stays (it is the fallback).**
1. `pageAnchors(views)` in `src/features/kg/panel/kgview.ts` decides the anchors of the whole knowledge view once, in
   reading order: a question's `qAnchor` and — new since U2 step 1 — an item's stage 4 id (the extraction repeats an item
   id in 107 of 30,957 texts of kg-generator's new build, e.g. 740619_RC1_GERMANY segment 8 `INS_001`) go to their first
   occurrence only. `UnitPage` builds each part's view once, passes `plan` through `SectionCtx`; `Questions` reads
   `c.plan.q[i]`, the item boxes `c.plan.items[list][i]`. Copy-link still points at the first occurrence.
2. A text of one part (a verse, a letter) has no part h2, so its section headings ("In brief", "Key points" …) are now
   h2 (same `.label` look); under a part's h2 ("Segment 3") they stay h3.
Checked: your `audit.cjs` on /knowledge/unit/l/660219_BG_UNKNOWN_NEW_YORK and /knowledge/unit/v/BG_2_13 at 1440 px —
axe none; at 375 px only the 8 "partially obscured" part-head links you noted; `duplicate-id` and `heading-order` 0 at
both widths. My `qa/dupid_check.cjs`: no id twice and no skipped heading level on those two pages and on
740619_RC1_GERMANY, with today's digest and with kg-generator's scratch digest (347 / 357 anchored rows). You mark A9b-22.
