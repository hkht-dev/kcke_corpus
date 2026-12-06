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
