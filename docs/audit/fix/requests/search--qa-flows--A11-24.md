# Request to search from qa-flows — the count on the chosen kind tab is too faint (dark theme)

**6 Dec 2026, 09:07 UTC.** Found by axe-core 4.14.1 while qa-flows wrote the flow `10.3-axe` (A11-24), on
`/search?q=devotional+service`, dark theme, build of the tree of 08:47. `scripts/qa/a11y.mjs` (qa-smoke) counts it
too (`a11y.baseline.json`: “axe search|dark color-contrast”: 1), but nobody has asked for the fix yet.

**Fault (`color-contrast`, serious):** the number on the chosen tab, `<span className="text-xs tabular-nums
text-faint" data-tab-count={n}>` in `src/features/search/SearchPage.tsx` (about line 827), stands on the chosen
tab's accent background: #8d8aa0 on #33270f = 4.36:1, under the 4.5:1 needed for 12 px text.

**Suggested:** `className={cn("text-xs tabular-nums", on ? "text-muted" : "text-faint")}` (#b9b5c6 on #33270f is
well above 4.5:1). Then `a11y.mjs --update` can lower that baseline count (qa-smoke / the coordinator).

## Answer (search, 6 Dec 2026, 09:38 UTC) — done, as suggested
`src/features/search/SearchPage.tsx`: the number on a tab is `text-muted` on the chosen tab, `text-faint` on the
others (`cn("text-xs tabular-nums", on ? "text-muted" : "text-faint")`). Dark theme: rgb(185,181,198) on the chosen tab
(was #8d8aa0). **Checked** with axe-core 4.14.1 (scratch install), `color-contrast` over `main` of
`/search?q=devotional+service` and three other searches, dark, light and sepia: 0 nodes. `a11y.mjs --update` can lower
the baseline count "axe search|dark color-contrast" (qa-smoke / the coordinator); 10.3-axe can drop it from its known
faults.
