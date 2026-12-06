/**
 * "Save this book for offline" for the small scriptures (BG, ISO, NOI): fetches the chapter indexes and every
 * verse file of the book into a dedicated Cache ("vani-offline-<BOOK>"). The service worker (public/sw.js) reads
 * those caches and never trims them. The rest of the corpus is never bulk-cached.
 */
import { corpusUrl, indexUrl } from "@/lib/data";
import { rawPath, xrefShard } from "@/lib/refs";
import type { VerseChapter, VerseToc } from "@/lib/types";

export const OFFLINE_BOOKS = ["BG", "ISO", "NOI"] as const;
export type OfflineBook = (typeof OFFLINE_BOOKS)[number];
export interface OfflineInfo { files: number; bytes: number; savedAt: number }
const META_KEY = "vani-offline";
const cacheName = (book: string) => `vani-offline-${book}`;

export const offlineSupported = () => typeof window !== "undefined" && "caches" in window;
export function readOfflineMeta(): Partial<Record<OfflineBook, OfflineInfo>> {
  try { return JSON.parse(localStorage.getItem(META_KEY) ?? "{}") as Partial<Record<OfflineBook, OfflineInfo>>; } catch { return {}; }
}
function writeMeta(meta: Partial<Record<OfflineBook, OfflineInfo>>) {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* ignore */ }
}

export async function saveBookOffline(book: OfflineBook, onProgress: (done: number, total: number) => void, signal?: AbortSignal): Promise<OfflineInfo> {
  if (!offlineSupported()) throw new Error("Offline storage is not available in this browser.");
  const cache = await caches.open(cacheName(book));
  let files = 0; let bytes = 0;
  /** fetch → check it really is JSON (a missing file may come back as the app's HTML) → cache */
  const store = async <R,>(url: string): Promise<R> => {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    // the size is counted in bytes as stored, not in characters (Sanskrit and Bengali text is 2–3 bytes a letter)
    const body = await res.clone().arrayBuffer();
    const json = JSON.parse(new TextDecoder().decode(body)) as R; // throws on HTML
    await cache.put(url, res);
    files++; bytes += body.byteLength;
    return json;
  };
  let done = 0; let total = 1;
  const tick = () => onProgress(++done, total);
  onProgress(0, total);

  const toc = await store<VerseToc>(indexUrl(`verses/toc/${book}.json`));
  const keys = toc.groups.flatMap((g) => g.divisions.map((d) => d.key));
  total += keys.length; tick();
  const ids = new Set<string>();
  for (const key of keys) {
    const ch = await store<VerseChapter>(indexUrl(`verses/ch/${key}.json`));
    ch.verses.forEach((v) => ids.add(v.id));
    tick();
  }
  const queue = [...ids];
  const extras = [indexUrl(`xref/${xrefShard(queue[0] ?? book)}.json`), indexUrl("manifest.json"), indexUrl("citecounts.json")];
  total += queue.length + extras.length; onProgress(done, total);
  // verse files, six at a time
  let next = 0;
  const worker = async () => {
    while (next < queue.length) {
      const id = queue[next++];
      await store(corpusUrl(rawPath.verse(id)));
      tick();
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  // what the verse page shows beside the text (cross-references, counts): helpful, not essential
  for (const url of extras) { try { await store(url); } catch (e) { if (signal?.aborted) throw e; } tick(); }
  await warmAppShell().catch(() => undefined);
  try { void navigator.storage?.persist?.(); } catch { /* ignore */ }

  const info: OfflineInfo = { files, bytes, savedAt: Date.now() };
  writeMeta({ ...readOfflineMeta(), [book]: info });
  return info;
}

export async function removeBookOffline(book: OfflineBook): Promise<void> {
  if (offlineSupported()) await caches.delete(cacheName(book));
  const meta = readOfflineMeta(); delete meta[book]; writeMeta(meta);
}

/**
 * What is really on this device: the note in localStorage says a book was saved, but the browser may have dropped the
 * cache since (storage pressure, "clear site data"). A book whose cache is gone or empty is taken off the note, so the
 * page never claims a book it could not open offline.
 */
export async function verifyOffline(): Promise<Partial<Record<OfflineBook, OfflineInfo>>> {
  const meta = readOfflineMeta();
  if (!offlineSupported()) return meta;
  let changed = false;
  for (const book of OFFLINE_BOOKS) {
    if (!meta[book]) continue;
    try {
      const present = (await caches.has(cacheName(book))) && (await (await caches.open(cacheName(book))).keys()).length > 0;
      if (!present) { delete meta[book]; changed = true; await caches.delete(cacheName(book)).catch(() => undefined); }
    } catch { /* cannot look: leave the note as it is */ }
  }
  if (changed) writeMeta(meta);
  return meta;
}

/** the service worker's cache of texts that were opened (public/sw.js: CORPUS, at most CORPUS_MAX entries) */
const KEPT_CACHE = "vani-corpus-v1";
export const KEPT_MAX = 300;
export interface DeviceStorage {
  /** texts kept automatically because they were opened; null when it cannot be read */
  keptPages: number | null;
  /** bytes this site uses on the device (texts, the app itself, your reading record), as the browser reports it */
  usage: number | null;
}
/**
 * Forget what the service worker kept for reading: the texts that were opened and the lists, search files and
 * knowledge-layer files that came with them — together they tell what was read. The app's own code and the books
 * saved for offline stay. Used by "Delete my data", by a change of account on this device (./sync) and by My Atlas.
 */
export async function clearKept(): Promise<void> {
  if (!offlineSupported()) return;
  try {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith("vani-") && !/^vani-(shell|assets|offline)-/.test(n)).map((n) => caches.delete(n)));
  } catch { /* private mode, or the browser refused */ }
}

export async function deviceStorage(): Promise<DeviceStorage> {
  let keptPages: number | null = null; let usage: number | null = null;
  if (offlineSupported()) {
    try { keptPages = (await caches.has(KEPT_CACHE)) ? (await (await caches.open(KEPT_CACHE)).keys()).length : 0; } catch { /* unreadable */ }
  }
  try {
    const est = await navigator.storage?.estimate?.();
    if (est && typeof est.usage === "number") usage = est.usage;
  } catch { /* not offered */ }
  return { keptPages, usage };
}

/**
 * Production only: make sure the app's own code (the hashed JS/CSS chunks, including the reader pages that may
 * not have been opened yet, and the fonts already in use) is in the service worker's asset cache, so a saved
 * book can actually be opened offline. Walks the chunk graph starting from the files this page has loaded.
 */
async function warmAppShell(): Promise<void> {
  if (!import.meta.env.PROD || !offlineSupported()) return;
  const cache = await caches.open("vani-assets-v1");
  const seen = new Set<string>(); const queue: string[] = [];
  const push = (ref: string, base: string) => {
    let u: URL;
    try { u = new URL(ref, base); } catch { return; }
    if (u.origin !== location.origin || !u.pathname.startsWith("/assets/") || seen.has(u.pathname)) return;
    seen.add(u.pathname); queue.push(u.pathname);
  };
  (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).forEach((e) => push(e.name, location.href));
  document.querySelectorAll<HTMLElement>("script[src], link[href]").forEach((el) => push(el.getAttribute("src") ?? el.getAttribute("href") ?? "", location.href));
  while (queue.length && seen.size < 400) {
    const path = queue.shift()!;
    let res = await cache.match(path);
    if (!res) {
      const fresh = await fetch(path).catch(() => null);
      if (!fresh || !fresh.ok) continue;
      await cache.put(path, fresh.clone());
      res = fresh;
    }
    if (!/\.js$/.test(path)) continue;
    const text = await res.text();
    // lazy chunks are referenced as "assets/Name-hash.js" (preload map) or "./Name-hash.js" (dynamic import)
    for (const m of text.matchAll(/["'`]((?:\.\/|\/?assets\/)[\w.@~-]+\.(?:js|css))["'`]/g)) {
      const ref = m[1];
      push(ref.startsWith("./") ? ref : `/${ref.replace(/^\//, "")}`, `${location.origin}/assets/`);
    }
  }
}

export const fmtBytes = (n: number) => (n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
