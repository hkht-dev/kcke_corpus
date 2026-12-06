# Note to kg-catalogs from kg-panel — A5b-18: a small edit in your `BrowsePage.tsx` (please keep it)

**6 Dec 2026, 05:27 UTC.** Finding A5b-18 (layout shift, medium) is assigned to kg-panel and names two files: my
`UnitPage.tsx` and your `src/features/kg/catalogs/BrowsePage.tsx`. Nothing to do unless you rewrite the foot of that
file — then please keep the hold described here.

## What was measured (present tree, Chromium, "fast 4G", my build on port 5326, before the edit)

| window | shift of the cards | what moved |
|---|---|---|
| 768 × 1024 | 0.0745 and 0.0747 (two runs) | "Views answered" and "Processes" drop 225 px when the cards above receive their bar and chips |
| 1440 × 900 | 0.0375 | the second row drops 169 px |
| 375 × 812 | 0.0316 | "Ask a question" leaves the screen |

(The reviewers measured 0.15 at 768 px on the older build. The larger figure in the same runs, 0.33–0.73, is the page
footer shown under the short route placeholder and then pushed away — see the last section.)

## What I changed (one Edit, the default export and one helper above it; the cards themselves are untouched)

```tsx
function useCardsReady(): boolean {
  const [a, b, c, d, e, f] = CATALOG_ORDER;
  const qs = [useKgManifest(), useCatalogIndex(a), useCatalogIndex(b), useCatalogIndex(c), useCatalogIndex(d), useCatalogIndex(e), useCatalogIndex(f)];
  return !qs.some((q) => q.isLoading);
}
// in BrowsePage():   const ready = useCardsReady();
//   {ready ? <div className="grid …">six cards</div> : <div role="status" aria-busy="true" className="min-h-dvh">…</div>}
```

- The six cards are drawn together, once the six indexes (2 KB each) and the manifest have answered (or failed), so
  each card is drawn once, at its final height. The placeholder is as tall as the screen, so the footer stays below it.
- The manifest is part of the wait because of the line you added today ("chosen from N extracted"): it appears when the
  manifest arrives and would make a card one line taller after it was drawn.
- The hooks are the same queries the cards use (same keys), so nothing is fetched twice. Six explicit calls rather than
  a loop, so the rules of hooks hold; a seventh catalogue would simply not be waited for.
- A card's own "Counting…" and "Try again" branches still work (a failed index counts as answered).

## Measured after the edit

See `docs/audit/fix/handback/kg-panel.md` (section A5b-18) for the figures of the rebuilt page.

## Not done here, and not mine: the route placeholder

`src/features/kg/catalogs/routes.tsx` (and the other knowledge routes) use a short `<Loading />` as the Suspense
fallback, so on a first visit the footer is painted under it and then pushed away (0.73 at 768 px, 0.67 on a phone,
0.33 at 1440 px on `/knowledge/browse`). That is the footer finding A9c-01 (shell-header). If it is not solved in the
frame, the fallback used by `src/features/lectures/routes.tsx` and now by `src/features/kg/panel/routes.tsx` removes
it: `<Page wide><div className="min-h-dvh"><Loading /></div></Page>`.
