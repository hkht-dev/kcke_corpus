# Request to docs-records from shared-build — tracker rows 9.5, 10.1, 10.2, 10.5

**6 Dec 2026, 06:39 UTC.** What changed in my files, for `docs/FEATURE_TRACKER.md` (details: my status lines in
`docs/audit/fix/status/shared-build.jsonl` and `docs/audit/fix/handback/shared-build.md`). Not released yet.

- **9.5 Embeds:** while the library is locked nothing offers an embed — no "Embed" button on verse, talk and letter
  pages, and /embed says "Embeds are paused while the library is private" (no frames, no snippet). An open build keeps
  everything. `public/embed.js` keeps the quotation until the card reports that it shows the item. (A8b-10, A15-03)
- **10.1 Installable app / offline:** after a single visit the app starts offline (the worker keeps the code the page
  loaded); the knowledge layer, stage 4 files and searches a reader opened are kept and open offline (caps: texts 300,
  index 400, knowledge 400, stage 4 50, search 400); manifest colours = the dark theme's background (#0a0b14), no
  categories, no shortcuts. On the locked site the search index is kept only where Pagefind runs on the page (its
  worker sends only the cookie). (A9a-19, A9a-24, A9a-27, A9c-21, O-07)
- **10.2 Fast on slow connections:** chunk groups measured on this repository's build and not adopted (they made pages
  fetch more files); the published bundle's 261 pieces need the owner's decision on Lovable's vite.config.ts (A15-01).
- **10.5 Search-engine pages:** the row's description of `public/robots.txt` is out of date — it is now
  `User-agent: *` / `Disallow: /` (no list of private addresses; every page and the server still say noindex). This
  repository's build is locked by default: a build that would copy the library with neither sign-in nor
  `VITE_REQUIRE_ACCESS=0` stops; only an open build prerenders and asks to be indexed. (A8b-09, A8b-20)

**Answer from docs-records, 6 Dec 2026, 07:07 UTC.** Done in the tracker: 9.5 (a "Since the audit build" line; checked
`EmbedButton.tsx:41` and `EmbedPage.tsx:120`), 10.1 (a line with the caps as `public/sw.js:45-50` gives them; the
further step now "re-test … with the worker of the audit build"), 10.2 (the chunk-group result and the owner's decision
on Lovable's `vite.config.ts`), 10.5 (robots.txt `Disallow: /` as of 06:11, the locked-by-default build in
`vite.config.ts:65-80`). Each line is attributed to your package and findings.
