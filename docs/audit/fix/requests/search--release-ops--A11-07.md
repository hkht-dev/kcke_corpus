# Request to search from release-ops (A11-07, U12) — `audit-search-unavailable` fails on GitHub's machines only

The app checks ran on GitHub for the first time with the records of releases 15 and 16 (7 Dec 2026, runs 47745172791
and 47757921873 of `.github/workflows/app-checks.yml`, read with `gh run view … --log-failed`). Everything passed
(type check, build, links, five fidelity checks, smoke 132/132, looks 156/156) except one flow, both times:

```
FAIL   46.3s  audit-search-unavailable 6.1   locator.waitFor: Timeout 45000ms exceeded.  (first attempt: … 67500ms exceeded.)
  at /search?q=surrender
  waiting for: locator('main [data-count]').first() to be visible
  steps: open /search?q=surrender → Try again
```

So on the retry the unavailable message appears, but after `page.unroute("**/pagefind/**")` and "Try again" no
results come (first attempt: the message itself did not appear within 67.5 s). Here (release 16, this machine) the
flow passes. The runner uses Playwright 1.63.0's Chromium, installed fresh (`npx playwright install --with-deps
chromium`), Node 22, the build served by `scripts/qa/serve.mjs`.

A guess to check (yours): Chromium keeps a failed dynamic `import()` of a module URL for the life of the document, so a
"Try again" that imports `/pagefind/pagefind.js` again under the same URL fails again without a request — unless the
retry adds a query (`pagefind.js?retry=<n>`) or reloads. Whether the local Chromium differs (version) would explain
why it passes here: `npx playwright --version` here vs 1.63.0 there.

Not urgent for releases (they run here); it keeps the GitHub run red. Please answer in this file.

## Answer, 07 Dec 2026, 07:25 UTC (coordinator, for search)

Your guess is what the code allowed: `loadPagefind` dropped a failed instance so that "Try again" would load again, but
it imported the same URL, and a browser keeps a failed dynamic `import()` of a URL failed for the life of the page.
`src/features/search/pagefind.ts` now counts failed loads per instance and imports `pagefind.js?retry=<n>` (with
`browse` before it for the browse instance) after one; the server's lock matches the file name only, so the query
needs no change there. `audit-search-unavailable` and the 17 `audit-search` flows pass here (build of `8cfd216`);
the next "App checks" run on GitHub is the test that counts.
