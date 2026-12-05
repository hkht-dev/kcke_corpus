/*
 * Vāṇī Atlas service worker — small and hand-written on purpose.
 * The corpus is ~676 MB, so NOTHING from it is precached. Only what a reader actually opens is kept:
 *   navigations            network-first, falling back to the cached app shell (index.html) when offline
 *   /assets/** and fonts   cache-first (file names are content-hashed, so they never change)
 *   /index/**              stale-while-revalidate
 *   /corpus/stage3/**      stale-while-revalidate into a runtime cache capped at ~300 entries (least recently used out)
 * Books saved from /me ("Save this book for offline") live in separate "vani-offline-<BOOK>" caches written by
 * the page itself; they are read here and never trimmed.
 */
const SHELL = "vani-shell-v1";
const ASSETS = "vani-assets-v1";
const INDEX = "vani-index-v1";
const CORPUS = "vani-corpus-v1";
const KEEP = [SHELL, ASSETS, INDEX, CORPUS];
const CORPUS_MAX = 300;
const ASSETS_MAX = 250;
const REVALIDATE_AFTER = 10 * 60 * 1000;
const SHELL_URL = "/";
const SHELL_FILES = [SHELL_URL, "/manifest.webmanifest", "/favicon.svg", "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL)
      .then((cache) => Promise.all(SHELL_FILES.map((u) => cache.add(new Request(u, { cache: "reload" })).catch(() => undefined))))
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

/** Drop the oldest entries beyond `max` (Cache keys are returned in insertion order). */
async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function cacheFirst(request, cacheName, max) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (cacheable(res)) { await cache.put(request, res.clone()); if (max) trim(cacheName, max); }
  return res;
}

/** Answer from cache at once and refresh in the background; `max` turns the cache into an LRU. */
async function staleWhileRevalidate(event, request, cacheName, max) {
  const cache = await caches.open(cacheName);
  // own cache first, then any other (e.g. a book saved for offline)
  const hit = (await cache.match(request)) || (await caches.match(request));
  if (hit && isFresh(hit, REVALIDATE_AFTER)) return hit;
  const refresh = fetch(request).then(async (res) => {
    if (cacheable(res) && isJsonLike(res)) {
      // re-inserting moves the entry to the end of the key list = most recently used
      await cache.delete(request);
      await cache.put(request, res.clone());
      if (max) await trim(cacheName, max);
    }
    return res;
  });
  if (hit) { event.waitUntil(refresh.catch(() => undefined)); return hit; }
  return refresh;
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
  if (url.origin !== self.location.origin) return; // Supabase, CDNs: straight to the network
  const path = url.pathname;

  if (path.startsWith("/corpus/stage3/")) { event.respondWith(staleWhileRevalidate(event, request, CORPUS, CORPUS_MAX)); return; }
  if (path.startsWith("/index/")) { event.respondWith(staleWhileRevalidate(event, request, INDEX)); return; }
  if (path.startsWith("/assets/") || /\.(?:woff2?|ttf|otf)$/.test(path)) { event.respondWith(cacheFirst(request, ASSETS, ASSETS_MAX)); return; }
  if (path.startsWith("/icons/") || path === "/favicon.svg" || path === "/manifest.webmanifest") { event.respondWith(staleWhileRevalidate(event, request, SHELL)); return; }
  // page navigations to app routes (not to raw files such as /something.json)
  if (request.mode === "navigate" && !/\.[a-z0-9]{2,5}$/i.test(path)) { event.respondWith(navigate(request)); return; }
  // everything else (search index, etc.): default network behaviour
});

self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") self.skipWaiting();
});
