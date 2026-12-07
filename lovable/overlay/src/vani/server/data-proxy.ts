/**
 * Vāṇī Atlas data proxy — SERVER ONLY (the folder name `server/` is protected: the build fails if client code imports it).
 *
 * The ~1 GB of corpus data is NOT stored in the Lovable project. The browser asks this site for
 *   /index/**   /corpus/**   /kg/**   /pagefind/**
 * and the server routes in src/routes/{index,corpus,kg,pagefind}/$.ts stream each file from the data repository:
 *
 *   /corpus/stage4/<path>   ->  <repo>/data/stage4/<path>          (the raw stage-4 mirror lives outside public/)
 *   /<prefix>/<path>        ->  <repo>/public/<prefix>/<path>      (everything else: /index, /corpus/stage3, /kg, /pagefind, …)
 *
 *   https://raw.githubusercontent.com/<DATA_REPO>/<DATA_REF>/<path in the repository>
 *
 * Runtime configuration — all optional. It is read INSIDE the request handler, never at module scope: on the edge
 * runtime secrets are injected per request. `process.env["NAME"]` is what Lovable guarantees; the Cloudflare env
 * binding (nitro: request.runtime.cloudflare.env / globalThis.__env__) is accepted as well.
 *   DATA_REPO           owner/name of the data repository         default  hkht-dev/kcke_corpus
 *   DATA_REF            branch, tag or commit SHA                 default  the commit this release was synced with
 *                                                                           (../data-ref.ts, written by apply_overlay.sh);
 *                                                                           without one, the branch claude/compassionate-bohr-3mtvzb
 *   GITHUB_DATA_TOKEN   SECRET. Read-only token for the data repository. Required while it is private; recommended
 *                       anyway (anonymous raw.githubusercontent.com is heavily rate-limited). Only ever sent to
 *                       raw.githubusercontent.com (as  Authorization: Bearer <token>) — never to DATA_ORIGIN and never
 *                       to the browser. Setting it also keeps the lock on (access.ts). A private repository answers
 *                       404 — not 401 — to a request without a working token: the server log then says so
 *                       ("[data-proxy] the data repository answered 404 …").
 *   DATA_ORIGIN         replaces GitHub: a base URL that serves the SITE layout (index/, corpus/stage3/, kg/, pagefind/),
 *                       e.g. a CDN / bucket, or for a local test  `python3 -m http.server 9123 -d kcke_corpus/public`
 *                       → DATA_ORIGIN=http://127.0.0.1:9123
 *   DATA_ORIGIN_STAGE4  with DATA_ORIGIN only: base URL for /corpus/stage4/** (a server over kcke_corpus/data/stage4).
 *                       Without it stage 4 is read from <DATA_ORIGIN>/corpus/stage4/.
 *
 * Access: the site is closed. Before anything is fetched the request must carry a valid access pass (./access.ts);
 * guarded answers are sent with Cache-Control: private so no shared cache keeps them.
 *
 * Caching: every 200 carries
 *   Cache-Control: public, max-age=300, s-maxage=86400, stale-while-revalidate=604800
 * and is stored in the Workers Cache API (caches.default) when that exists, so GitHub is only asked on a cache miss.
 * The cache key contains DATA_REPO and DATA_REF, so a new ref means every file is fresh at once, and EDGE_CACHE_VERSION,
 * so that copies stored by an older proxy (before a change to what it serves) are never found again. A release is pinned
 * to a commit (see ../data-ref.ts): its files can never change, so the edge keeps them for 30 days instead of one;
 * only a moving ref (a branch, set through DATA_REF or when no commit was recorded) uses the one-day lifetime, and
 * may then serve a file for up to a day after it changed. Every data answer names its snapshot in X-Data-Ref.
 * Hosting compresses responses at the edge — never set Content-Encoding here.
 *
 * Personal data: a few hundred stage 4 files name the e-mail address of the person who supplied an input file. The
 * mirror keeps the files byte for byte (kcke_corpus CLAUDE.md rule 1); a reader never gets the address: a stage 4 .json
 * answer with an at sign in it is sent through the raw-file viewer's own redaction (src/features/pipeline/redact.ts,
 * audit A8b-02 — `node scripts/check_stage4_privacy.mjs` proves that module), and loses its Content-Length and ETag.
 * Every other file is streamed exactly as the source has it.
 */

import { BUILD_DATA_REF } from "../data-ref";
import { s4MaskEmails, s4Redact } from "../../features/pipeline/redact";
import { dataAccess, privately } from "./access";

const PREFIXES = ["index", "corpus", "kg", "pagefind"] as const;
export type DataPrefix = (typeof PREFIXES)[number];

const CACHE_OK = "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800";
const CACHE_PINNED = "public, max-age=300, s-maxage=2592000, stale-while-revalidate=604800"; // a commit never changes
const CACHE_MISSING = "public, max-age=60";
const EDGE_TTL = 86_400;
const EDGE_TTL_PINNED = 2_592_000;
const NEGATIVE_TTL_MS = 60_000; // a path the source answered 404 for is not asked again for a minute
const NEGATIVE_MAX = 5_000;
const BREAKER_MS = 30_000; // after BREAKER_AFTER refusals in a row (401 / 403 / 429) from one data source, stop asking it for half a minute
const BREAKER_AFTER = 3;
const HINT_EVERY_MS = 60_000; // the "repository answered 404" hint is logged at most once a minute
const UPSTREAM_TIMEOUT_MS = 25_000;
const MAX_PATH = 1_024;
/**
 * Part of every edge-cache key. RAISE IT whenever this proxy changes what it stores for a file (its bytes or its
 * headers): copies kept by older code are then never served again — the key also names the data commit, but the next
 * release may read the same commit. 2 = from the release that withholds e-mail addresses in stage 4 (audit A8b-02):
 * copies stored before it, unredacted, are kept up to 30 days under the old keys and must not be found.
 */
const EDGE_CACHE_VERSION = 2;
const DEFAULT_REPO = "hkht-dev/kcke_corpus";
const DEFAULT_BRANCH = "claude/compassionate-bohr-3mtvzb"; // the corpus repository's one branch (7 Dec 2026); only a fallback when no data commit is pinned (set DATA_REF to override)
/** The commit recorded at sync time when there is one — otherwise the branch. */
const DEFAULT_REF = typeof BUILD_DATA_REF === "string" && /^[0-9a-f]{40}$/.test(BUILD_DATA_REF) ? BUILD_DATA_REF : DEFAULT_BRANCH;
/** A full commit id names content that can never change. */
const isCommit = (ref: string) => /^[0-9a-f]{40}$/.test(ref);

const TYPES: Record<string, string> = {
  json: "application/json; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  xml: "application/xml; charset=utf-8",
  wasm: "application/wasm",
  // Pagefind's own files (.pf_meta .pf_index .pf_fragment .pf_filter .pagefind) are opaque compressed blobs:
  // they, and anything unknown, are served as application/octet-stream.
};
const contentType = (file: string) => TYPES[file.slice(file.lastIndexOf(".") + 1).toLowerCase()] ?? "application/octet-stream";

/** An at sign in raw JSON text, written out or as a \u escape (the same test as redact.ts): without one, no address. */
const AT_IN_RAW = /[@＠﹫]|\\u(?:0040|ff20|fe6b)/i;
/** A stage 4 file as a reader may have it: every e-mail address withheld (see the header). */
function withoutAddresses(text: string): string {
  if (!AT_IN_RAW.test(text)) return text;
  try {
    return s4Redact(text).text;
  } catch {
    return s4MaskEmails(text); // not JSON: mask whatever looks like an address, never pass it on
  }
}

type Bag = Record<string, unknown> | undefined;
type RuntimeRequest = Request & {
  runtime?: { cloudflare?: { env?: Bag; context?: { waitUntil?: (p: Promise<unknown>) => void } } };
  waitUntil?: (p: Promise<unknown>) => void;
};

interface Source { repo: string; ref: string; origin: string | undefined; originStage4: string | undefined; token: string | undefined }
/** Cache lifetimes for a source: thirty days for a pinned commit on GitHub, one day for anything that can move. */
const lifetime = (src: Source, github: boolean) => (github && isCommit(src.ref) ? { header: CACHE_PINNED, edge: EDGE_TTL_PINNED } : { header: CACHE_OK, edge: EDGE_TTL });

/** Call per request, inside the handler (see the header comment). */
function source(request: Request): Source {
  const hasProcess = typeof process !== "undefined" && !!process.env;
  const binding: Bag = (request as RuntimeRequest).runtime?.cloudflare?.env ?? (globalThis as unknown as { __env__?: Bag }).__env__;
  const pick = (fromProcess: unknown, name: string) => {
    for (const v of [fromProcess, binding?.[name]]) if (typeof v === "string" && v.trim()) return v.trim();
    return undefined;
  };
  const repo = pick(hasProcess ? process.env["DATA_REPO"] : undefined, "DATA_REPO") ?? DEFAULT_REPO;
  const ref = pick(hasProcess ? process.env["DATA_REF"] : undefined, "DATA_REF") ?? DEFAULT_REF;
  return {
    repo: /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : DEFAULT_REPO,
    ref: /^[\w.\-/]+$/.test(ref) && !ref.includes("..") ? ref : DEFAULT_REF,
    origin: pick(hasProcess ? process.env["DATA_ORIGIN"] : undefined, "DATA_ORIGIN")?.replace(/\/+$/, ""),
    originStage4: pick(hasProcess ? process.env["DATA_ORIGIN_STAGE4"] : undefined, "DATA_ORIGIN_STAGE4")?.replace(/\/+$/, ""),
    token: pick(hasProcess ? process.env["GITHUB_DATA_TOKEN"] : undefined, "GITHUB_DATA_TOKEN"),
  };
}

/** Decoded, validated path segments below the prefix — or null when the path must not be proxied. */
function segments(pathname: string, prefix: DataPrefix): string[] | null {
  const base = `/${prefix}/`;
  if (!pathname.startsWith(base) || pathname.length > MAX_PATH) return null;
  const out: string[] = [];
  for (const raw of pathname.slice(base.length).split("/")) {
    let seg: string;
    try { seg = decodeURIComponent(raw); } catch { return null; }
    // no empty / dot / hidden segments, no separators or control characters smuggled in by encoding
    // eslint-disable-next-line no-control-regex
    if (!seg || seg.startsWith(".") || /[\u0000-\u001f\u007f\\/]/.test(seg)) return null;
    out.push(seg);
  }
  return out.length ? out : null;
}

/** Where a request path lives: the URL to fetch, whether it is GitHub (the only place the token may go), and which
 *  data source answers it (each source has its own breaker). */
function upstream(src: Source, prefix: DataPrefix, segs: string[]): { url: string; github: boolean; source: string } {
  const enc = (parts: string[]) => parts.map(encodeURIComponent).join("/");
  const stage4 = prefix === "corpus" && segs[0] === "stage4";
  if (src.origin) {
    if (stage4 && src.originStage4) return { url: `${src.originStage4}/${enc(segs.slice(1))}`, github: false, source: src.originStage4 };
    return { url: `${src.origin}/${prefix}/${enc(segs)}`, github: false, source: src.origin };
  }
  const inRepo = stage4 ? `data/stage4/${enc(segs.slice(1))}` : `public/${prefix}/${enc(segs)}`;
  return { url: `https://raw.githubusercontent.com/${src.repo}/${src.ref}/${inRepo}`, github: true, source: `github:${src.repo}` };
}

/* ---- small in-memory safeguards (per isolate) ---- */
const negative = new Map<string, number>(); // key -> expiry
/** Per data source: refusals in a row, and until when it is not asked at all. One refused file does not close the
 *  others: only BREAKER_AFTER refusals in a row (an expired token, a rate limit) open the breaker. */
const breakers = new Map<string, { refusals: number; until: number }>();
function breakerOpen(source: string, now = Date.now()) {
  const b = breakers.get(source);
  return !!b && b.until > now;
}
/** A refusal from `source`; true when it has now opened that source's breaker. */
function refusedBy(source: string, now = Date.now()): boolean {
  const b = breakers.get(source) ?? { refusals: 0, until: 0 };
  b.refusals++;
  if (b.refusals >= BREAKER_AFTER) { b.refusals = 0; b.until = now + BREAKER_MS; }
  breakers.set(source, b);
  return b.until > now;
}
/** Any answer that is not a refusal (a file, 304, 404, an error) ends a run of refusals. */
function answeredBy(source: string) {
  const b = breakers.get(source);
  if (b) b.refusals = 0;
}
let lastHint = 0;
function rememberMissing(key: string) {
  if (negative.size >= NEGATIVE_MAX) for (const k of negative.keys()) { negative.delete(k); if (negative.size < NEGATIVE_MAX * 0.9) break; }
  negative.set(key, Date.now() + NEGATIVE_TTL_MS);
}
function knownMissing(key: string) {
  const until = negative.get(key);
  if (!until) return false;
  if (until > Date.now()) return true;
  negative.delete(key);
  return false;
}

function plain(status: number, message: string, headers: Record<string, string> = {}) {
  return new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff", ...headers } });
}
function etagMatches(request: Request, etag: string | null) {
  const inm = request.headers.get("if-none-match");
  if (!inm || !etag) return false;
  const bare = (s: string) => s.trim().replace(/^W\//, "");
  return inm.split(",").some((t) => t.trim() === "*" || bare(t) === bare(etag));
}
function notModified(headers: Headers) {
  const h = new Headers();
  for (const k of ["etag", "last-modified", "cache-control"]) { const v = headers.get(k); if (v) h.set(k, v); }
  return new Response(null, { status: 304, headers: h });
}

let putRefusalSaid = false;
type EdgeCache = { match(key: Request): Promise<Response | undefined>; put(key: Request, res: Response): Promise<void> };
const edgeCache = () => (globalThis as unknown as { caches?: { default?: EdgeCache } }).caches?.default;

/** Fetch one data file and stream it to the client. */
export async function proxyData(request: Request, prefix: DataPrefix): Promise<Response> {
  const head = request.method === "HEAD";
  if (request.method !== "GET" && !head) return plain(405, "Method not allowed", { Allow: "GET, HEAD" });

  const url = new URL(request.url);
  const segs = segments(url.pathname, prefix);
  if (!segs) return plain(404, "Not found", { "Cache-Control": CACHE_MISSING });

  // The site is closed: without a valid access pass nothing below runs (see ./access.ts). When the guard is
  // active the answer is marked private, so only the reader's own browser may keep it.
  const access = await dataAccess(request, prefix, segs);
  if (access.denied) return access.denied;
  const res = await fetchData(request, prefix, segs, url, head);
  return access.guarded ? privately(res) : res;
}

/** The proxy proper: edge cache → upstream. Only reached once the access guard has let the request through. */
async function fetchData(request: Request, prefix: DataPrefix, segs: string[], url: URL, head: boolean): Promise<Response> {
  const src = source(request);
  const target = upstream(src, prefix, segs);
  const file = segs.map(encodeURIComponent).join("/");
  const scope = target.github ? `${src.repo}@${src.ref}` : (src.origin ?? "");
  const life = lifetime(src, target.github);
  const snapshot = target.github ? src.ref.slice(0, 12) : "origin"; // which data this answer came from (for support)
  const key = `${scope}/${prefix}/${file}`;
  if (knownMissing(key)) return plain(404, "Not found", { "Cache-Control": CACHE_MISSING, "X-Data-Cache": "NEGATIVE" });

  // 1. edge cache (Cloudflare Workers). The key is synthetic: same host, the proxy's version, source + ref + path, no
  // query string (see EDGE_CACHE_VERSION).
  const cache = edgeCache();
  const cacheKey = new Request(`${url.origin}/__vani-data/v${EDGE_CACHE_VERSION}/${encodeURIComponent(scope)}/${prefix}/${file}`);
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        if (etagMatches(request, hit.headers.get("etag"))) return notModified(hit.headers);
        const h = new Headers(hit.headers);
        h.set("X-Data-Cache", "HIT");
        return new Response(head ? null : hit.body, { status: 200, headers: h });
      }
    } catch { /* a broken cache must never break the site */ }
  }

  if (breakerOpen(target.source)) return plain(503, "Data source temporarily unavailable", { "Cache-Control": "no-store", "Retry-After": "30" });

  // 2. upstream
  const headers = new Headers({ Accept: "*/*", "User-Agent": "vani-atlas-data-proxy" });
  if (target.github && src.token) headers.set("Authorization", `Bearer ${src.token}`);
  const inm = request.headers.get("if-none-match");
  if (inm) headers.set("If-None-Match", inm);

  let up: Response;
  // The deadline covers the wait for the response HEADERS only and is cleared as soon as they arrive. (A signal that
  // stays armed — AbortSignal.timeout() — also cuts a body that is still streaming when it fires: a large file on a
  // slow connection would arrive truncated.)
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    up = await fetch(target.url, {
      method: head ? "HEAD" : "GET",
      headers,
      redirect: "follow",
      signal: deadline.signal,
      // Cloudflare only (ignored elsewhere): let the edge keep the upstream response as well.
      cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": life.edge, "404": 60, "500-599": 0 } },
    } as RequestInit);
  } catch (err) {
    console.error(`[data-proxy] upstream fetch failed for /${prefix}/${file}: ${err instanceof Error ? err.message : String(err)}`);
    return plain(502, "Data source unreachable", { "Cache-Control": "no-store" });
  } finally {
    clearTimeout(timer);
  }

  if (up.status === 401 || up.status === 403 || up.status === 429) {
    const opened = refusedBy(target.source);
    console.error(`[data-proxy] upstream answered ${up.status} for ${scope} — check GITHUB_DATA_TOKEN (set: ${src.token ? "yes" : "no"}), DATA_REF and rate limits${opened ? `; not asked again for ${BREAKER_MS / 1000} s` : ""}`);
    return plain(503, "Data source refused the request", { "Cache-Control": "no-store", "Retry-After": "30" });
  }
  answeredBy(target.source);
  if (up.status === 304) return notModified(new Headers({ etag: up.headers.get("etag") ?? inm ?? "", "cache-control": life.header }));
  if (up.status === 404) {
    rememberMissing(key);
    if (target.github && Date.now() - lastHint > HINT_EVERY_MS) {
      lastHint = Date.now();
      console.error(`[data-proxy] the data repository answered 404 for /${prefix}/${file} (${scope}, token set: ${src.token ? "yes" : "no"}) — if every file is missing, the repository is private and cannot be read: GITHUB_DATA_TOKEN missing, expired, for another repository, or without "Contents: read-only"`);
    }
    return plain(404, "Not found", { "Cache-Control": CACHE_MISSING, "X-Data-Cache": "MISS" });
  }
  if (!up.ok) {
    console.error(`[data-proxy] upstream answered ${up.status} for /${prefix}/${file}`);
    return plain(502, "Data source error", { "Cache-Control": "no-store" });
  }

  const stage4Json = prefix === "corpus" && segs[0] === "stage4" && /\.json$/i.test(segs[segs.length - 1] ?? "");
  const out = new Headers({
    "Content-Type": contentType(segs[segs.length - 1] ?? ""),
    "Cache-Control": life.header,
    "X-Content-Type-Options": "nosniff",
    // MISS: the edge cache exists here and had no copy; NONE: this host gives the proxy no edge cache at all
    // (no caches.default) — verify_live.sh reads it (A15-17)
    "X-Data-Cache": cache ? "MISS" : "NONE",
    "X-Data-Ref": snapshot,
  });
  for (const k of ["etag", "last-modified"]) { const v = up.headers.get(k); if (v) out.set(k, v); }
  // fetch() hands back a decoded body: the upstream length is only right when nothing was compressed
  const length = up.headers.get("content-length");
  if (length && !up.headers.get("content-encoding") && !stage4Json) out.set("Content-Length", length);

  if (head) return new Response(null, { status: 200, headers: out });
  let res: Response;
  if (stage4Json) {
    const raw = await up.text();
    const text = withoutAddresses(raw);
    if (text !== raw) { out.delete("etag"); out.set("X-Data-Withheld", "e-mail"); }
    res = new Response(text, { status: 200, headers: out });
  } else {
    res = new Response(up.body, { status: 200, headers: out });
  }
  if (cache) {
    try {
      const stored = cache.put(cacheKey, res.clone()).catch((err) => {
        // said once per server instance: a host whose cache refuses every copy (the answers then never turn HIT)
        if (!putRefusalSaid) { putRefusalSaid = true; console.error(`[data-proxy] the edge cache did not keep /${prefix}/${file}: ${err instanceof Error ? err.message : String(err)}`); }
      });
      const r = request as RuntimeRequest;
      const waitUntil = r.waitUntil ?? r.runtime?.cloudflare?.context?.waitUntil?.bind(r.runtime.cloudflare.context);
      if (waitUntil) waitUntil(stored);
    } catch { /* ignore */ }
  }
  return res;
}

/** `server.handlers` for a TanStack Start route file: createFileRoute("/index/$")({ server: { handlers: dataHandlers("index") } }) */
export function dataHandlers(prefix: DataPrefix) {
  const handle = ({ request }: { request: Request }) => proxyData(request, prefix);
  // ANY: every other method reaches proxyData too and gets a 405 instead of falling through to the page renderer
  return { GET: handle, HEAD: handle, ANY: handle };
}
