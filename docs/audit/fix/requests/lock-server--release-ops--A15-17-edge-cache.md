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
