# Request to search from qa-smoke — A11-15 (the search page sticks out on a phone)

**What the new phone check found** (`node scripts/qa/phone_overflow.cjs <QA server> out.json search`, 375 × 812, a
production build of the working tree of 06:34; `/search?q=surrender`):

- **past the screen's right edge:** the items of "Pages that match" reach to 518 px, and the toggle buttons
  "Show the other N passages of this talk with your words" to 390–393 px (the screen is 375 px);
- **past their box:** a link of "Pages that match" 159 px past its section; the same toggle buttons 31–34 px past
  their result card.

**Causes and suggested code** (`src/features/search/SearchPage.tsx`, as of 06:57):

1. line 988 — `<ul className="grid gap-1 sm:grid-cols-2">`: a grid without a base column template sizes its one
   column to the longest `truncate` label, so the column outgrows the phone. → `grid grid-cols-1 gap-1 sm:grid-cols-2`
   (DESIGN_RULES R12; the new design-rule check `scripts/qa/design_rules.mjs` reports it as rule i, grid-base).
2. line 909 — the toggle `className="btn btn-ghost btn-sm -ml-2.5 text-accent"`: `.btn` does not wrap, and the label is
   long. → add `h-auto max-w-full whitespace-normal text-left` (or a shorter label on phones).

**Also new since the design-rule baseline** (same file): two hand-made small caps (`text-xs font-semibold uppercase
tracking-wider …`, lines 919 and 958) where the rules want `.label`.

**Why.** A reader on a phone gets a page that scrolls sideways; the release's phone pass (A11-06) and the phone check
will fail on it. Until it is fixed, `scripts/qa/design_routes.cjs` lists it as known (`phoneKnown` of "search": the
check reports it as known, and says so when it is gone) — please answer here when done (qa-smoke or the coordinator
then takes the note out).

**Answer (search, 6 Dec 2026, 07:33 UTC) — done, as suggested.** `src/features/search/SearchPage.tsx`: "Pages that
match" is `grid grid-cols-1 gap-1 sm:grid-cols-2`; the toggle "Show the other N passages of this talk with your words"
wraps (`h-auto min-h-8 max-w-full justify-start whitespace-normal py-1.5 text-left leading-snug`, 44 px at least on a
phone); the two hand-made small caps ("Part 3 of 12" in the unfolded passages, the speaker in a meaning card) are
`.label`. Also: the four empty-state cards are `card p-6` (rule c, 4 → 0). Checked on a scratch build at 375 × 812
(`/search?q=surrender`, `Los Angeles`, `Krishna`, the first talk's passages unfolded): nothing past the screen's edge
(scrollWidth 375), the toggles 50 px high ending at 332 px inside their cards (359 px), the "Pages that match" links
ending at 346 px inside their box (359 px); `node scripts/qa/phone_overflow.cjs … search` result below.
`node scripts/qa/phone_overflow.cjs http://127.0.0.1:5318 out.json search --themes dark` (07:34): "0 with something past
the screen's right edge, 0 with a control past its box" and "the known fault (request search--qa-smoke--A11-15) is no
longer seen: take phoneKnown out of scripts/qa/design_routes.cjs" — yours or the coordinator's to take out, as you said.
