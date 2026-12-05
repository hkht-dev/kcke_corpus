/**
 * Vāṇī Atlas data proxy — SERVER ONLY (the folder name `server/` is protected: the build fails if client code imports it).
 *
 * The ~1 GB of corpus data is NOT stored in the Lovable project. The browser asks this site for
 *   /index/**   /corpus/**   /kg/**   /pagefind/**
 * and the server routes in src/routes/{index,corpus,kg,pagefind}/$.ts stream each file from the data repository:
 *   https://raw.githubusercontent.com/<DATA_REPO>/<DATA_REF>/public/<prefix>/<path>
 *
 * Environment (all optional; read from process.env AND from the Cloudflare env binding, whichever exists):
 *   DATA_REPO          owner/name of the data repository          default  hkht-dev/kcke_corpus
 *   DATA_REF           branch, tag or commit SHA                  default  main
 *   GITHUB_DATA_TOKEN  read-only token (secret). Required while the repository is private; recommended anyway
 *                      (anonymous raw.githubusercontent.com is heavily rate-limited). Only ever sent to
 *                      raw.githubusercontent.com — never to DATA_ORIGIN and never to the browser.
 *   DATA_ORIGIN        replaces GitHub altogether: a base URL that serves index/, corpus/, kg/ and pagefind/ directly
 *                      (a CDN / bucket, or `npx serve public` on localhost for tests), e.g. http://127.0.0.1:9123
 *
 * Caching: every 200 carries
 *   Cache-Control: public, max-age=300, s-maxage=86400, stale-while-revalidate=604800
 * and is stored in the Workers Cache API (caches.default) when that exists, so GitHub is only asked on a cache miss.
 * The cache key contains DATA_REPO and DATA_REF: point DATA_REF at a new tag / commit and every file is fresh at once.
 * Hosting compresses responses at the edge — never set Content-Encoding here.
 */

const PREFIXES = ["index", "corpus", "kg", "pagefind"] as const;
export type DataPrefix = (typeof PREFIXES)[number];

const CACHE_OK = "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800";
const CACHE_MISSING = "public, max-age=60";
const EDGE_TTL = 86_400;
const NEGATIVE_TTL_MS = 60_000; // a path GitHub answered 404 for is not asked again for a minute
const NEGATIVE_MAX = 5_000;
const BREAKER_MS = 30_000; // after 401 / 403 / 429 from upstream, stop asking for half a minute
const UPSTREAM_TIMEOUT_MS = 25_000;
const MAX_PATH = 1_024;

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

type Bag = Record<string, unknown> | undefined;
type RuntimeRequest = Request & {
  runtime?: { cloudflare?: { env?: Bag; context?: { waitUntil?: (p: Promise<unknown>) => void } } };
  waitUntil?: (p: Promise<unknown>) => void;
};

/** process.env (Node, Workers with nodejs_compat, Lovable) and the Cloudflare env binding (nitro: request.runtime / globalThis.__env__). */
function readEnv(request: Request, name: string): string | undefined {
  const g = globalThis as unknown as { __env__?: Bag; process?: { env?: Bag } };
  const bags: Bag[] = [(request as RuntimeRequest).runtime?.cloudflare?.env, g.__env__, g.process?.env];
  for (const bag of bags) {
    const v = bag?.[name];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return undefined;
}

interface Source { repo: string; ref: string; origin: string | undefined; token: string | undefined }
function source(request: Request): Source {
  const repo = readEnv(request, "DATA_REPO") ?? "hkht-dev/kcke_corpus";
  const ref = readEnv(request, "DATA_REF") ?? "main";
  return {
    repo: /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : "hkht-dev/kcke_corpus",
    ref: /^[\w.\-/]+$/.test(ref) && !ref.includes("..") ? ref : "main",
    origin: readEnv(request, "DATA_ORIGIN")?.replace(/\/+$/, ""),
    token: readEnv(request, "GITHUB_DATA_TOKEN"),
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

/* ---- small in-memory safeguards (per isolate) ---- */
const negative = new Map<string, number>(); // key -> expiry
let breakerUntil = 0;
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

type EdgeCache = { match(key: Request): Promise<Response | undefined>; put(key: Request, res: Response): Promise<void> };
const edgeCache = () => (globalThis as unknown as { caches?: { default?: EdgeCache } }).caches?.default;

/** Fetch one data file and stream it to the client. */
export async function proxyData(request: Request, prefix: DataPrefix): Promise<Response> {
  const head = request.method === "HEAD";
  if (request.method !== "GET" && !head) return plain(405, "Method not allowed", { Allow: "GET, HEAD" });

  const url = new URL(request.url);
  const segs = segments(url.pathname, prefix);
  if (!segs) return plain(404, "Not found", { "Cache-Control": CACHE_MISSING });

  const src = source(request);
  const file = segs.map(encodeURIComponent).join("/");
  const key = `${src.origin ?? `${src.repo}@${src.ref}`}/${prefix}/${file}`;
  if (knownMissing(key)) return plain(404, "Not found", { "Cache-Control": CACHE_MISSING, "X-Data-Cache": "NEGATIVE" });

  // 1. edge cache (Cloudflare Workers). The key is synthetic: same host, repo + ref + path, no query string.
  const cache = edgeCache();
  const cacheKey = new Request(`${url.origin}/__vani-data/${encodeURIComponent(src.origin ?? src.repo)}/${encodeURIComponent(src.ref)}/${prefix}/${file}`);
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

  if (Date.now() < breakerUntil) return plain(503, "Data source temporarily unavailable", { "Cache-Control": "no-store", "Retry-After": "30" });

  // 2. upstream
  const upstreamUrl = src.origin
    ? `${src.origin}/${prefix}/${file}`
    : `https://raw.githubusercontent.com/${src.repo}/${src.ref}/public/${prefix}/${file}`;
  const headers = new Headers({ Accept: "*/*", "User-Agent": "vani-atlas-data-proxy" });
  if (!src.origin && src.token) headers.set("Authorization", `Bearer ${src.token}`);
  const inm = request.headers.get("if-none-match");
  if (inm) headers.set("If-None-Match", inm);

  let up: Response;
  try {
    up = await fetch(upstreamUrl, {
      method: head ? "HEAD" : "GET",
      headers,
      redirect: "follow",
      signal: typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) : undefined,
      // Cloudflare only (ignored elsewhere): let the edge keep the upstream response as well.
      cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": EDGE_TTL, "404": 60, "500-599": 0 } },
    } as RequestInit);
  } catch (err) {
    console.error(`[data-proxy] upstream fetch failed for /${prefix}/${file}: ${err instanceof Error ? err.message : String(err)}`);
    return plain(502, "Data source unreachable", { "Cache-Control": "no-store" });
  }

  if (up.status === 304) return notModified(new Headers({ etag: up.headers.get("etag") ?? inm ?? "", "cache-control": CACHE_OK }));
  if (up.status === 404) {
    rememberMissing(key);
    return plain(404, "Not found", { "Cache-Control": CACHE_MISSING, "X-Data-Cache": "MISS" });
  }
  if (up.status === 401 || up.status === 403 || up.status === 429) {
    breakerUntil = Date.now() + BREAKER_MS;
    console.error(`[data-proxy] upstream answered ${up.status} for ${src.origin ?? `${src.repo}@${src.ref}`} — check GITHUB_DATA_TOKEN / rate limits`);
    return plain(503, "Data source refused the request", { "Cache-Control": "no-store", "Retry-After": "30" });
  }
  if (!up.ok) {
    console.error(`[data-proxy] upstream answered ${up.status} for /${prefix}/${file}`);
    return plain(502, "Data source error", { "Cache-Control": "no-store" });
  }

  const out = new Headers({
    "Content-Type": contentType(segs[segs.length - 1] ?? ""),
    "Cache-Control": CACHE_OK,
    "X-Content-Type-Options": "nosniff",
    "X-Data-Cache": "MISS",
  });
  for (const k of ["etag", "last-modified"]) { const v = up.headers.get(k); if (v) out.set(k, v); }
  // fetch() hands back a decoded body: the upstream length is only right when nothing was compressed
  const length = up.headers.get("content-length");
  if (length && !up.headers.get("content-encoding")) out.set("Content-Length", length);

  if (head) return new Response(null, { status: 200, headers: out });
  const res = new Response(up.body, { status: 200, headers: out });
  if (cache) {
    try {
      const stored = cache.put(cacheKey, res.clone()).catch(() => undefined);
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
  return { GET: handle, HEAD: handle };
}
