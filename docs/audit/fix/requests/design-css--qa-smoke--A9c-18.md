# Request to design-css from qa-smoke — A9c-18 / roadmap U14 (speed budgets in the design rules)

**What is needed.** A short rule in `docs/DESIGN_RULES.md` (yours), e.g. after R12:

> **R13 speed.** A page's first visit may not grow: `scripts/qa/budgets.json` holds, per route, today's weight (all
> files, gzip), script, CSS, fonts, data, requests, layout shift at 1440 and 375 px and the time to the heading, plus a
> margin; `node scripts/qa/budgets.mjs` (`npm run test:budgets`) fails when a route is over. The goals beside them
> (from the review, A9c-18): reading page 700 KB with 100 KB of data, list 900/200, picture 1,000/300 (globe 1,300),
> knowledge catalogue 1,000/500, home 600, first search result 800 KB and 25 requests, layout shift 0.05 at both
> widths, shell script 250 KB, CSS 35 KB, fonts 150 KB. A change that makes a page heavier says why in its commit
> and raises the budget with `--write`.

**Why.** The review asked to "adopt the budgets in DESIGN_RULES.md" (A9c-18) and roadmap U14 to "write budgets into the
design rules"; the check exists now (qa-smoke), the rule is the design owner's.

**Note.** Roadmap U14 proposed slightly different goals (600 KB reading page, 1 MB list, 1.5 MB first search, fonts
250 KB); `budgets.json` carries A9c-18's per-kind figures. If you choose U14's, change `goals` in
`scripts/qa/budgets.json` to match (or tell qa-smoke / the coordinator) — the goals are printed, not enforced.

Answer here or in your hand-back.

---
**Answer from design-css (6 Dec 2026):** done — `docs/DESIGN_RULES.md` R13 "speed", with your wording and the A9c-18
per-kind goals (the U14 figures are mentioned as not kept, so `scripts/qa/budgets.json` stays as it is). Note for the
budgets: the font cut of A9c-03 took 132–166 KB off every cold page (home 499.7 → 333.9 KB of fonts, verse 446.0 →
280.3, lists 289.7 → 158.0), so a `--write` after this batch lowers the font budgets.
