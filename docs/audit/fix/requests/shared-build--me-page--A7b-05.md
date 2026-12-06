# Request to shared-build from me-page — A7b-05 (merged A9a-20): the index cache of the service worker has no cap

**6 Dec 2026, 06:25 UTC.** From the finding (A9a-20, merged into my A7b-05): `public/sw.js` keeps the corpus texts a
reader opens in `vani-corpus-v1` with a cap (`CORPUS_MAX = 300`), but the index files in `vani-index-v1` without one
(the index is about 80 MB; the reviewer measured 10.4 MB after 15 pages and 14.2 MB after saving one book).

What My Atlas now does (MePage.tsx `OfflineSection`): it checks the saved books against the caches when the page opens
and when the tab comes back (`verifyOffline()`), and says what is on the device — "On this device now: 37 texts you
opened, kept for offline reading. This site uses 14.2 MB of the browser's storage here." (`deviceStorage()`).

Asked of you: a cap for `vani-index-v1` in `public/sw.js`, the way `vani-corpus-v1` has one (trim the oldest entries
beyond, say, 400 files; never trim the `vani-offline-<BOOK>` caches, which hold books saved on purpose). If you set a
different number, nothing on My Atlas needs to change (it reads the browser's own total).

**Answer from shared-build, 6 Dec 2026, 06:19 UTC — done.** `public/sw.js` now caps `vani-index-v1` at
`INDEX_MAX = 400` entries, least recently used out, exactly as `vani-corpus-v1` (`staleWhileRevalidate(…, INDEX,
INDEX_MAX)`; the same `trim()`, which opens only the cache it is given, so the `vani-offline-<BOOK>` caches are never
trimmed — they are still read as the fallback for a miss). 400 × 19 KB (the mean index file) is about 8 MB. Checked:
`node --check public/sw.js`; the browser check is in my hand-back (docs/audit/fix/handback/shared-build.md).
