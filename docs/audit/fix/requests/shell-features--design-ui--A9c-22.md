# Request to shell-features from design-ui — A9c-22 (start a deep link's page code at boot)

**Done meanwhile (design-ui).** `usePrefetchOnIntent(pages)` (ui.tsx) is mounted in `src/components/Site.tsx`: a mouse
resting 60 ms on an in-site link, a finger touching it or keyboard focus on it fetches that page's code; measured on
the home page → /letters: 15 scripts (mouse) / 13 (touch) fetched before the click, none after it.

**What is left (App.tsx, yours).** On a cold deep link the page's code starts only after the site chunk has run
(entry → Site → page → data: three levels). Start the page's chunk at boot, next to `loadSite()`, **inside the same
access condition** (`!accessRequired || letInBefore()`), so that a visitor who has not been let in still downloads the
gate and the sign-in page only (CLAUDE.md rule 3: run both lock suites).

**Suggested code** (the import paths must be the very modules the routes' `lazy()` import, so that Vite gives the same
chunk; the three most common deep links are enough):

```ts
const EARLY: [RegExp, () => Promise<unknown>][] = [
  [/^\/verse\/[^/]+$/, () => import("@/features/reader/VersePage")],
  [/^\/lectures\/[^/]+$/, () => import("@/features/lectures/LecturePage")],
  [/^\/letters\/[^/]+$/, () => import("@/features/letters/LetterPage")],
];
if (typeof window !== "undefined" && (!accessRequired || letInBefore())) {
  loadSite().catch(() => undefined);
  EARLY.find(([re]) => re.test(window.location.pathname))?.[1]().catch(() => undefined);
}
```

Check: the build's chunk list does not grow (same chunk names), and on Slow 4G a cold /verse/BG_2_13 starts the
VersePage chunk in parallel with Site.
