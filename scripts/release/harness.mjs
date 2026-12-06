// Runs the built Lovable server bundle (<Lovable clone>/.output, a Cloudflare-Worker-style module) under Node, the
// way the host calls it: fetch(request, env, ctx). Files in .output/public are served directly, as the host does.
//
//   node scripts/release/harness.mjs <path to .output> [port=4853]
//
// The bundle reads its settings from the environment of this process (see harness.env.example — test values only):
//   SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY   the login backend (here: mock_login_backend.mjs)
//   DATA_ORIGIN                                                         where the data files are read from
//   STRIP_COOKIES=1   imitates a browser that drops the pass cookie (an embedded preview without third-party cookies)
//   GITHUB_RAW_STANDIN=<base address>   TEST ONLY: what the bundle asks of https://raw.githubusercontent.com/ goes to
//                     <base address>/<same path> instead, with the same method and headers — so the data proxy's GitHub
//                     path (a private repository read with GITHUB_DATA_TOKEN) runs against mock_login_backend.mjs
//                     (/__github), never against GitHub. Without it nothing is redirected.
//   EDGE_CACHE_STANDIN=1   TEST ONLY: imitates the host's edge cache (Cloudflare's caches.default, which Node does not
//                     have) in memory, so the data proxy's cache path runs here. Like the host it keeps no answer that
//                     says private or no-store. GET /__harness/edge-cache → {"keys":[…]} (the addresses stored);
//                     POST /__harness/edge-cache {"url","body","headers"} stores an entry as it is — for example a copy
//                     an older release left under its own key. Without it there is no edge cache and no such address.
// The bundle is loaded ONCE, when the harness starts: after a rebuild, stop the harness and start it again, or it keeps
// answering with the old code. locktest.sh and test_server_lock.sh start a fresh one every time.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
if (!process.argv[2]) { console.error("usage: node harness.mjs <path to .output> [port]"); process.exit(2); }
const OUT = path.resolve(process.argv[2]);
const PORT = Number(process.argv[3] || 4853);
const PUB = path.join(OUT, "public");
const STRIP_COOKIES = process.env.STRIP_COOKIES === "1";
const ENTRY = path.join(OUT, "server/index.mjs");
if (!fs.existsSync(ENTRY)) { console.error(`harness: ${ENTRY} does not exist — build the Lovable clone first (bunx vite build)`); process.exit(2); }
const RAW = "https://raw.githubusercontent.com/";
const STANDIN = process.env.GITHUB_RAW_STANDIN?.trim().replace(/\/+$/, "");
if (STANDIN) {   // installed before the bundle is loaded, so every fetch() it makes passes through here
  const realFetch = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!href.startsWith(RAW)) return realFetch(input, init);
    const to = `${STANDIN}/${href.slice(RAW.length)}`;
    return realFetch(input instanceof Request ? new Request(to, input) : to, init);
  };
  console.log(`harness: requests for ${RAW}… go to ${STANDIN}/…`);
}
const EDGE = process.env.EDGE_CACHE_STANDIN === "1" ? new Map() : null;
if (EDGE) {   // installed before the bundle is loaded; the bundle looks for globalThis.caches.default at each request
  const keyOf = (req) => (typeof req === "string" ? req : req.url);
  globalThis.caches = {
    default: {
      async match(req) {
        const e = EDGE.get(keyOf(req));
        return e ? new Response(e.body.slice(), { status: e.status, headers: e.headers }) : undefined;
      },
      async put(req, res) {
        if (res.status !== 200 || /\b(?:private|no-store)\b/i.test(res.headers.get("cache-control") ?? "")) return;
        EDGE.set(keyOf(req), { status: res.status, headers: [...res.headers], body: new Uint8Array(await res.arrayBuffer()) });
      },
    },
  };
  console.log("harness: an edge cache stand-in (caches.default) is installed");
}
const worker = (await import(pathToFileURL(ENTRY).href)).default;
const TYPES = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".txt": "text/plain" };
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (EDGE && url.pathname === "/__harness/edge-cache") {
      if (req.method === "POST") {
        const chunks = []; for await (const c of req) chunks.push(c);
        const d = JSON.parse(Buffer.concat(chunks).toString() || "{}");
        EDGE.set(String(d.url), { status: 200, headers: Object.entries(d.headers ?? {}), body: new TextEncoder().encode(String(d.body ?? "")) });
        res.writeHead(204); res.end(); return;
      }
      res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ keys: [...EDGE.keys()] })); return;
    }
    let rel = ""; try { rel = decodeURIComponent(url.pathname); } catch {}
    const f = path.join(PUB, rel);
    if (rel && rel !== "/" && f.startsWith(PUB + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile()) {
      res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] ?? "application/octet-stream" });
      fs.createReadStream(f).pipe(res); return;
    }
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) { if (STRIP_COOKIES && k === "cookie") continue; for (const one of Array.isArray(v) ? v : [v]) if (one != null) headers.append(k, one); }
    let body;
    if (req.method !== "GET" && req.method !== "HEAD") { const chunks = []; for await (const c of req) chunks.push(c); body = Buffer.concat(chunks); }
    const request = new Request(url, { method: req.method, headers, body });
    const response = await worker.fetch(request, process.env, { waitUntil() {}, passThroughOnException() {} });
    const out = {};
    response.headers.forEach((v, k) => { if (k !== "set-cookie") out[k] = v; });
    const cookies = response.headers.getSetCookie?.() ?? [];
    if (cookies.length) out["set-cookie"] = cookies;
    res.writeHead(response.status, out);
    if (response.body && req.method !== "HEAD") for await (const chunk of response.body) res.write(chunk);
    res.end();
  } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(String(e)); }
}).listen(PORT, "127.0.0.1", () => console.log(`worker harness on http://127.0.0.1:${PORT}`));
