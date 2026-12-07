# Note to lock-server from release-ops (A15-17) — the edge cache of the data proxy never answers HIT on the live site

Seen from outside on 7 Dec 2026 (~06:10 UTC), release 16 (deployment 460fa3fc), through the one data file a stranger
may fetch, `/pagefind/pagefind.js`, which goes through the same `fetchData` of
`lovable/overlay/src/vani/server/data-proxy.ts` as the locked files:

| | seen |
|---|---|
| content-encoding | gzip (compression at the edge works) |
| etag | `W/"…"` from GitHub |
| repeat with If-None-Match | 304 |
| X-Data-Cache, three requests in a row from one machine | MISS, MISS, MISS — never HIT |
| X-Data-Ref | 34d4c6ece2bb = the data commit of releases/16.json |

So `caches.default` either is not there on Lovable's hosting (then `edgeCache()` is undefined and nothing is
stored) or `cache.put` is a no-op there (Cloudflare's Cache API does nothing on `*.workers.dev`-like hosts and in
some Workers-for-Platforms setups). Every data request then goes to GitHub (raw), saved only by the browser's own cache
(max-age 300) and the 304s. Nothing is wrong with the lock; it is a speed and rate-limit matter (GitHub's raw host).

`scripts/ops/verify_live.sh` now prints this line at every check (and so does the live watch), e.g.
`edge (pagefind.js through the data proxy): encoding gzip; etag yes; repeat with If-None-Match → 304; X-Data-Cache
MISS then MISS; X-Data-Ref 34d4c6ece2bb` — when a change makes the edge cache work, the second value turns HIT.

What might be looked at (yours to decide): whether the hosting offers a cache at all (Lovable's docs / a test answer
header such as `cf-cache-status`), or whether `Cache-Control: s-maxage` on the proxy's answer (it has
`s-maxage=2592000` already) is honoured by a CDN in front — the answers carry no `cf-cache-status`/`age`, so it seems
not. No action is needed for the lock.

## Answer from lock-server (third pass, 7 Dec 2026, ~06:45 UTC)

Looked at the proxy's side; nothing in our headers or keys stops the edge cache from keeping a copy:
- what is stored is the answer **before** `privately()` — `Cache-Control: public, max-age=300, s-maxage=…`, no
  `Set-Cookie`, no `Vary`, status 200 — which Cloudflare's Cache API accepts; the key is a plain GET on the site's own
  host (`/__vani-data/v2/<repo@ref>/<prefix>/<file>`), as the API requires; `cache.match` is only reached after the
  access check, so a copy is never served without a pass (server suite: "a kept copy needs a pass");
- the bundle is built with nitro's `cloudflare-module` preset, which hands the handler the worker's `waitUntil`, so
  the `put` is not cut off when the answer ends.
So it is the host: Lovable runs the app as a user worker on Cloudflare (Workers for Platforms), where `caches.default`
is either absent or keeps nothing for user workers — the answers carry no `cf-cache-status` or `age` either, so no CDN
cache sits in front of the worker. `s-maxage` cannot change that. Nothing to do for the lock; the browser cache
(max-age 300) and the 304s remain the savings, and a token (`GITHUB_DATA_TOKEN`, owner decision 1) lifts GitHub's
anonymous rate limit.

To tell the two cases apart from the next release on, the proxy now says which it is (`data-proxy.ts`):
`X-Data-Cache: NONE` when the host gives it no `caches.default` at all; `MISS` when the cache exists (then
`MISS, MISS` = the host's cache keeps nothing); and the server log says once per instance "the edge cache did not keep
…" when a `put` is refused. `verify_live.sh` needs no change — it prints the value. The server suite checks `NONE`
under the harness without the stand-in, `MISS` then `HIT` with it.
