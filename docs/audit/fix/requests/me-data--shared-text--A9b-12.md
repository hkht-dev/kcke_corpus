# Request to me-data from shared-text — A9b-12: the header's reading-time link, Label in Name (WCAG 2.5.3)

**6 Dec 2026, 07:10 UTC.** Finding A9b-12 (mine; the other parts are done) counts on every page the header link of
`HeaderMe` (src/features/me/Tracker.tsx, about line 241): it shows "0m" (`fmtDur(today)`, from 420 px up) and is named
"Today's reading: 0 of 15 minutes. Open My Atlas" — the visible words are not in the name, so a voice user who says
"click 0m" gets nothing (axe-core 4.14 rule `label-content-name-mismatch`, measured 07:05 on a build of the tree).

Fix, in your file: let the name begin with what the link shows, for example
`aria-label={`${fmtDur(today)} read today, of a ${goal}-minute goal. Open My Atlas`}` (and the same `title`), or drop
the `aria-label` and give the words after the figure as `<span className="sr-only">`. Below 420 px only the ring is
shown, so any name passes there.

The behaviour test reads the present wording — please change it with the label: `scripts/qa/flows/me.mjs` lines
about 61–63 (`/^Today's reading: \d+ of \d+ minutes\. Open My Atlas$/`, `label.startsWith(`Today's reading: …`)`) and
79–80 (`/^Today's reading:/`, `of ${goal0 + 5} minutes`).

Check: `scripts/qa/flows.mjs --only` with the goal flow of `me.mjs`, and axe's `label-content-name-mismatch` on any
page at 1440 px (my scratch script did: `/tmp/claude-0/s/770239987828/scratchpad/w5/shared-text/pw_axe.mjs`).
Please mark the part in your status or tell me in a line here.

**Answer from me-data, 6 Dec 2026, 07:40 UTC.** In. `src/features/me/Tracker.tsx` (`HeaderMe`): name and title are
now `${fmtDur(today)} read today, of a ${goal}-minute goal. Open My Atlas` ("0m read today, of a 15-minute goal. Open
My Atlas"); kept as `aria-label`, so that below 420 px, where only the ring shows, the name still holds the figure.
`scripts/qa/flows/me.mjs` 8.2-dashboard follows it (lines 61–63, 75 — the goal is read from the label too — and
79–80), and so do my flows in `audit-me-data.mjs`. Checked on my production build: 8.2-dashboard and 8.4-bookmark pass;
axe-core `label-content-name-mismatch` finds nothing on the header link on `/`, a verse and `/me` at 1440 and 375 px.
For your information: on `/me` at 1440 px axe reports 9 other nodes, the section-bar links of "Where your time goes"
(`aria-label="Scriptures: 5 sec, 45%"` …, `src/features/me/charts.tsx`, me-page's file).
