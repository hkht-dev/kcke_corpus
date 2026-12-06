/*
 * Vāṇī Atlas service worker — small and hand-written on purpose.
 * The data is large, so nothing of it is precached. Only what a reader actually opens is kept:
 *   navigations            network-first, falling back to the kept app shell (the last page document) when offline
 *   /assets/** and fonts   cache-first (file names are content-hashed, so they never change). Besides what is fetched
 *                          through this worker: on install, the code the shell names (entry script, style sheet,
 *                          preloaded modules); and the code a page reports it loaded before this worker controlled it
 *                          (message "vani-keep-code"), so the app also starts offline after a single visit
 *   /index/**              stale-while-revalidate, capped at INDEX_MAX entries (least recently used out)
 *   /corpus/stage3/**      stale-while-revalidate into a runtime cache capped at CORPUS_MAX entries (least recently
 *                          used out); /corpus/stage4/** and /kg/** the same, each with its own cap
 *   /pagefind/**           files named by their content: cache-first; the entry file (asked for with a new "?ts=" each
 *                          time) network-first, one copy kept for when there is no connection; the others
 *                          stale-while-revalidate; capped
 *   /api/**                never touched: the access server always answers for itself
 * Books saved from /me ("Save this book for offline") live in separate "vani-offline-<BOOK>" caches written by
 * the page itself; they are read here and never trimmed.
 *
 * On the locked site the data files are handed out only with a reader's pass (request header X-Vani-Pass; a new
 * one about every quarter of an hour and on every page load), and the answers say `Vary: Cookie, X-Vani-Pass`.
 * Two things follow, for every data cache here (index, texts, knowledge layer, stage 4, search):
 *   1. Every lookup ignores Vary. A copy kept under one pass has to be found under the next one, or nothing
 *      kept here could be read again once the pass was renewed — and offline reading would not work at all.
 *   2. A kept copy is therefore readable whatever the pass is, and this worker cannot tell a good pass from a
 *      bad one. Who may read is decided elsewhere:
 *        - the page empties these caches the moment access ends, and again at every later check that finds
 *          the reader signed out, waiting or blocked (lockDevice in src/features/me/access.ts: every "vani-"
 *          cache except the shell and the code);
 *        - a copy the server gave out under a pass goes straight back only to a request that carries a pass.
 *          A request without one (a signed-out visitor, an address typed into the browser, a web worker that
 *          sends only the cookie) is always answered by the server — with its 401 when that is the answer — and
 *          gets the kept copy only when the server cannot be reached at all (no connection);
 *        - an answer that was fetched without a pass header is not kept, and an answer that is not a plain
 *          200 (401, 403, 503 …) is never kept, so it cannot replace a good copy.
 * The code caches (shell, assets) hold no text of the library and are never filled from a data address.
 */
const SHELL = "vani-shell-v1";
const ASSETS = "vani-assets-v1";
const INDEX = "vani-index-v1";
const CORPUS = "vani-corpus-v1";
const KG = "vani-kg-v1";
const STAGE4 = "vani-stage4-v1";
const SEARCH = "vani-search-v1";
const KEEP = [SHELL, ASSETS, INDEX, CORPUS, KG, STAGE4, SEARCH];
const INDEX_MAX = 400; // the index is about 100 MB in 4,400 files (19 KB on average); a reader uses a few per page
const CORPUS_MAX = 300;
const KG_MAX = 400;
const STAGE4_MAX = 50; // the stage 4 files are large (about 120 KB each)
const SEARCH_MAX = 400;
const ASSETS_MAX = 400; // a release has 220–320 code files
const REVALIDATE_AFTER = 10 * 60 * 1000;
const SHELL_URL = "/";
const SHELL_FILES = [SHELL_URL, "/manifest.webmanifest", "/favicon.svg", "/icons/icon-192.png"];
/** Look a file up by its address alone, whatever headers (the pass above all) it was fetched with. */
const ANY = { ignoreVary: true };
const FONT = /\.(?:woff2?|ttf|otf)$/;
/** Search-index files whose names carry their content's hash (fragment/, index/, filter/, the .pf_meta file). */
const HASHED_SEARCH = /^\/pagefind\/(?:(?:fragment|index|filter)\/|[^/]+\.pf_meta$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL)
      .then((cache) => Promise.all(SHELL_FILES.map((u) => cache.add(new Request(u, { cache: "reload" })).catch(() => undefined))).then(() => cache))
      .then((cache) => keepShellCode(cache).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names
        .filter((n) => n.startsWith("vani-") && !n.startsWith("vani-offline-") && !KEEP.includes(n))
        .map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

const isJsonLike = (res) => !(res.headers.get("content-type") || "").includes("text/html");
const cacheable = (res) => res && res.ok && res.type === "basic";
/** True for an answer the server gives only to a reader's pass — it says so itself, in Vary. */
const guarded = (res) => /(?:^|,)\s*x-vani-pass\s*(?:,|$)/i.test(res.headers.get("vary") || "");
/** The app's own code and fonts: the only addresses the code caches are ever filled from. */
const isCode = (path) => path.startsWith("/assets/") || FONT.test(path);

/** Drop the oldest entries beyond `max` (Cache keys are returned in insertion order). */
async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function cacheFirst(request, cacheName, max) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request, ANY);
  if (hit) return hit;
  const res = await fetch(request);
  // (never a page: a host that answers a file of an older release with the app's page must not have it kept as code)
  if (cacheable(res) && isJsonLike(res)) {
    // keeping a copy is a convenience: when it fails (storage full) the answer itself is still good
    try { await cache.put(request, res.clone()); if (max) trim(cacheName, max).catch(() => undefined); } catch { /* not kept */ }
  }
  return res;
}

/**
 * Keep code files (same-origin /assets/** and fonts only — never a data address) that are not kept yet: the ones the
 * shell names at install, and the ones a page reports it loaded before this worker controlled it.
 */
async function keepCode(list) {
  const paths = [];
  for (const raw of list.slice(0, ASSETS_MAX)) {
    let u;
    try { u = new URL(String(raw), self.location.href); } catch { continue; }
    if (u.origin === self.location.origin && isCode(u.pathname) && !paths.includes(u.pathname)) paths.push(u.pathname);
  }
  if (!paths.length) return;
  const cache = await caches.open(ASSETS);
  let added = 0;
  for (const p of paths) {
    if (await cache.match(p)) continue;
    try {
      const res = await fetch(p);
      if (cacheable(res) && isJsonLike(res)) { await cache.put(p, res); added++; }
    } catch { /* no connection, or the file is gone with an older release: not kept */ }
  }
  if (added) await trim(ASSETS, ASSETS_MAX);
}
/** The entry script, style sheet and preloaded modules named by the kept shell: with them the app can start offline. */
async function keepShellCode(shellCache) {
  const res = await shellCache.match(SHELL_URL);
  if (!res) return;
  const html = await res.text();
  await keepCode([...html.matchAll(/["'(](\/assets\/[^"'()\s]+)/g)].map((m) => m[1]));
}

/**
 * Answer from cache at once and refresh in the background; `max` turns the cache into an LRU.
 * A copy the server gave out under a pass is answered that way only to a request that carries a pass; any other
 * request waits for the server and falls back to the copy only when the server cannot be reached (see the top).
 */
async function staleWhileRevalidate(event, request, cacheName, max) {
  const cache = await caches.open(cacheName);
  // own cache first, then any other (e.g. a book saved for offline)
  const hit = (await cache.match(request, ANY)) || (await caches.match(request, ANY));
  const withPass = request.headers.has("x-vani-pass");
  const open = hit && (!guarded(hit) || withPass);
  if (open && isFresh(hit, REVALIDATE_AFTER)) return hit;
  const refresh = fetch(request).then(async (res) => {
    if (cacheable(res) && isJsonLike(res) && (!guarded(res) || withPass)) {
      try {
        // one copy per address, whichever pass it was kept under; re-inserting also moves the entry to the
        // end of the key list = most recently used
        await cache.delete(request, ANY);
        await cache.put(request, res.clone());
        if (max) await trim(cacheName, max);
      } catch { /* storage full, or the page emptied the cache meanwhile: the answer itself is still good */ }
    }
    return res;
  });
  if (open) { event.waitUntil(refresh.catch(() => undefined)); return hit; }
  // no pass: the server's answer, whatever it is; the kept copy only when there is no connection
  if (hit) return refresh.catch(() => hit);
  return refresh;
}

/** For data files named by their content (the search index): a kept copy never goes stale, so it is answered without
 *  asking the server — under the same pass rule as above; everything else goes the stale-while-revalidate way. */
async function keptFirst(event, request, cacheName, max) {
  const hit = await (await caches.open(cacheName)).match(request, ANY);
  if (hit && (!guarded(hit) || request.headers.has("x-vani-pass"))) return hit;
  return staleWhileRevalidate(event, request, cacheName, max);
}

/**
 * Ask the server first; keep one copy under `key` (an address without its query) and answer it only when the server
 * cannot be reached — for a file asked for under a new address every time (Pagefind's entry file, "?ts=…"), which
 * would otherwise never be found again offline. The same pass rule as above: only an answer the server gave to a
 * pass (or that needs none) is kept, and the kept copy goes out only when there is no connection.
 */
async function networkFirst(request, cacheName, key, max) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (cacheable(res) && isJsonLike(res) && (!guarded(res) || request.headers.has("x-vani-pass"))) {
      try { await cache.delete(key, ANY); await cache.put(key, res.clone()); if (max) await trim(cacheName, max); } catch { /* not kept */ }
    }
    return res;
  } catch (err) {
    const hit = await cache.match(key, ANY);
    if (hit) return hit;
    throw err;
  }
}

/** A cached copy fetched less than `ms` ago is served as is, without another background request. */
function isFresh(res, ms) {
  const t = Date.parse(res.headers.get("date") || "");
  return Number.isFinite(t) && Date.now() - t < ms;
}

async function navigate(request) {
  const cache = await caches.open(SHELL);
  try {
    const res = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 6000)),
    ]);
    // every route of the single-page app is the same document: keep the newest copy as the offline shell
    if (cacheable(res) && (res.headers.get("content-type") || "").includes("text/html")) cache.put(SHELL_URL, res.clone());
    return res;
  } catch (err) {
    const shell = await cache.match(SHELL_URL);
    if (shell) return shell;
    return new Response("<!doctype html><meta charset=utf-8><title>Offline</title><body style=\"font-family:system-ui;padding:2rem\"><h1>You are offline</h1><p>Vāṇī Atlas has not been opened on this device yet, so nothing is saved for offline reading.</p>", {
      status: 503, headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // the login service, CDNs: straight to the network
  const path = url.pathname;
  // the access server (/api/access/session) and anything else under /api/: straight to the network, always —
  // nothing of it is kept, replayed, or replaced by the offline shell
  if (path.startsWith("/api/")) return;

  if (path.startsWith("/corpus/stage3/")) { event.respondWith(staleWhileRevalidate(event, request, CORPUS, CORPUS_MAX)); return; }
  if (path.startsWith("/corpus/stage4/")) { event.respondWith(staleWhileRevalidate(event, request, STAGE4, STAGE4_MAX)); return; }
  if (path.startsWith("/index/")) { event.respondWith(staleWhileRevalidate(event, request, INDEX, INDEX_MAX)); return; }
  if (path.startsWith("/kg/")) { event.respondWith(staleWhileRevalidate(event, request, KG, KG_MAX)); return; }
  if (path.startsWith("/pagefind/")) {
    event.respondWith(path === "/pagefind/pagefind-entry.json" ? networkFirst(request, SEARCH, path, SEARCH_MAX)
      : HASHED_SEARCH.test(path) ? keptFirst(event, request, SEARCH, SEARCH_MAX)
      : staleWhileRevalidate(event, request, SEARCH, SEARCH_MAX));
    return;
  }
  if (isCode(path)) { event.respondWith(cacheFirst(request, ASSETS, ASSETS_MAX)); return; }
  if (path.startsWith("/icons/") || path === "/favicon.svg" || path === "/manifest.webmanifest") { event.respondWith(staleWhileRevalidate(event, request, SHELL)); return; }
  // page navigations to app routes (not to raw files such as /something.json)
  if (request.mode === "navigate" && !/\.[a-z0-9]{2,5}$/i.test(path)) { event.respondWith(navigate(request)); return; }
  // everything else: default network behaviour
});

self.addEventListener("message", (event) => {
  const d = event.data;
  if (d === "skipWaiting") { self.skipWaiting(); return; }
  // a page lists the files it loaded before this worker controlled it (src/features/me/Tracker.tsx): keep its code
  if (d && d.type === "vani-keep-code" && Array.isArray(d.urls)) event.waitUntil(keepCode(d.urls).catch(() => undefined));
});
