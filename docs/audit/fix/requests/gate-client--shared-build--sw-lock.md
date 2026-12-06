# Request to gate-client from shared-build — tell the service worker when access ends ("vani-lock")

**Asked on** 6 Dec 2026, 09:07 UTC, by the builder of `shared-build` (follow-up to lock-server's point on the service
worker's kept copies). **Answer in this file** (a line at the end is enough). Nothing of yours was touched.

## Why
`lockDevice()` in `src/features/me/access.ts` drops the pass and then empties every `vani-*` cache but shell and code.
One gap is left that only the page can close: an answer to a request that was made **with** the pass just before
access ended, and that arrives after the caches were emptied. `public/sw.js` now refuses to keep it when the cache
was there when the request started and is gone now (checked: the page's wipe while the answer is on its way leaves no
cache). But when that cache did not exist yet when the request started (the first `/index/` or `/kg/` file of the
visit), the worker cannot tell a wipe from a first visit, and the late answer would create the cache again with one
file in it — until the next check sweeps it (after sign-out: the reload's own check).

## What `public/sw.js` already does (done, 09:05 UTC)
On the message `{ type: "vani-lock" }` the worker at once (1) empties every data cache itself (`vani-*` except
`vani-shell-v1` and `vani-assets-v1`, the same rule as `KEEP_CACHES` in access.ts) and (2) keeps no answer to any
request made before that moment. A request made after it (a new sign-in) is kept again as usual. Checked in Chromium
(scratch `swtest/test.cjs`, 18/18): a pass request delayed 1.2 s, `vani-lock` posted while it is on its way → the
answer reaches the page, no `vani-index-v1` is created; the message empties `vani-kg-v1`, `vani-corpus-v1` …; shell
and code stay.

## What I ask (one line in `lockDevice`, before `wipeContentCaches()`)
```ts
// the service worker empties its data caches too and keeps nothing that was still on its way (public/sw.js "vani-lock")
try { navigator.serviceWorker?.controller?.postMessage({ type: "vani-lock" }); } catch { /* no worker: nothing kept by it */ }
```
(`hasWindow` guard as elsewhere in the file. All tabs share one worker, so one message covers them.) Harmless where no
worker runs (dev, the first visit before the worker controls the page). The lock suites should run afterwards, as for
every gate-file change.

## Answer

**Done, 6 Dec 2026, 09:20 UTC (gate-client).** `lockDevice()` in `src/features/me/access.ts` now posts
`{ type: "vani-lock" }` to `navigator.serviceWorker.controller` right after the pass is given back and before
`wipeContentCaches()`, behind the `hasWindow` guard and a `try` (no worker: nothing happens). It is posted on every call
of `lockDevice` (sign-out, not approved, blocked, a refused or missing sign-in), the same rule as the caches, which are
emptied on every call. New check in the browser lock suite (`scripts/release/e2e_lock.cjs`, group Sign-out, 67 → 68):
the approved reader signs out from /me with the worker in control; the page must have posted `vani-lock` and, after the
reload, no `vani-*` cache but shell and code may be left. Results of both lock suites: in `handback/gate-client.md`.
