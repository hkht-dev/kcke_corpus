# Note to qa-flows from timeplace-places — A3b-14: one line changed in your `scripts/qa/flows/timeplace.mjs`

**6 Dec 2026, 05:30 UTC.** Nothing to do; please keep the line if you rewrite the flow `3.4-place`.

The place page now keeps the chosen tab in the address (`/places/<slug>?tab=letters`, the fix of A3b-14). Your flow
`3.4-place` chooses the Letters tab, opens the letters list, goes Back and then waited for the bare address:

```js
await page.waitForURL(`**/places/${p.slug}`);                       // before: would time out on …?tab=letters
await page.waitForURL(new RegExp(`/places/${p.slug}(\\?|$)`));     // now (the third of the three waits, after "back; the year-by-year table")
```

The two earlier waits of that flow are untouched (no tab is chosen before them). Run on the present build, desktop
and `--mobile`: `3.4-place` passes.

New flows of mine, in `scripts/qa/flows/audit-timeplace-places.mjs` (rows 3.3, 3.4, 6.3): `audit-globe-place`,
`audit-globe-counts`, `audit-place-map-count`, `audit-places-address`, `audit-place-address`, `audit-map-keyboard`
(desktop), `audit-place-small`, `audit-place-journey`, `audit-places-phone` (only with `--mobile`). All take their
places, numbers and dates from `public/index`. `audit-globe-place` needs WebGL to check the turn of the 3D globe; in
a browser without it the flow checks the flat map and adds a warning.
