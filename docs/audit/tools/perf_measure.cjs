#!/usr/bin/env node
/* perf_measure.cjs — speed measurements of Vāṇī Atlas (review agent A9c).  READ-ONLY: it only loads pages.
 *
 *   node perf_measure.cjs <base> <out.json> [--phases weight,cls,search,throttle] [--only /a,/b] [--concurrency 1]
 *                                           [--cls-runs 3] [--cls-net none|fast4g|slow4g] [--search-runs 3]
 *                                           [--throttle-runs 1] [--proto h2|h1|raw] [--resume]
 *
 *   <base>      the QA server (scripts/qa/serve.mjs), e.g. http://127.0.0.1:4919 — it sends files uncompressed, no-store
 *   <out.json>  result file; rewritten after every route, so a stopped run still leaves what it measured
 *
 * Phases (default: all four, in this order)
 *   weight    every route once, cold (fresh browser context, empty cache), 1440×900: every request by type, with the
 *             raw size and the gzip (level 6) and brotli (quality 5) size this script computes itself from the file;
 *             FCP, LCP + its element, layout shift with the elements that moved, long tasks, time to "usable".
 *   cls       every route again until there are --cls-runs loads at 1440×900 and at 375×812 (phone): median CLS, the
 *             shifting elements of the worst run. (--concurrency N loads N pages at once in THIS phase only: CLS does
 *             not depend on speed much; use 3 on a quiet 4-core machine, 1 on a shared one.) On a local server a
 *             loading state can be gone before it is ever painted, and its shift then reads 0: --cls-net fast4g runs
 *             these loads on the DevTools "Fast 4G" network (through the compressing proxy) to show what a reader on
 *             a real connection gets; the throttled phase reports CLS on Slow 4G for its six routes as well.
 *   search    /search?q=surrender cold, --search-runs times, unthrottled, 1440×900, through the compressing proxy:
 *             requests and bytes until the first result is on screen, and the time.
 *   throttle  six key routes at 375×812 with the DevTools "Slow 4G" preset (latency 562.5 ms, download 180 kB/s =
 *             1.44 Mbit/s, upload 84.375 kB/s) and CPU throttling 4×: first content (FCP), LCP, time until usable.
 *
 * The compressing proxy: the QA server sends raw bytes, a real host does not. For the timed phases (search, throttle)
 * this script puts a small server of its own in front of <base> that compresses text files with brotli (quality 5,
 * kept in memory) and, with --proto h2 (the default when `openssl` can make a throw-away certificate), speaks
 * HTTP/2 as the real host does (one connection, no six-at-a-time queue). --proto h1 = compressed HTTP/1.1;
 * --proto raw = no proxy (raw bytes, pessimistic).
 *
 * --resume keeps what <out.json> already holds (e.g. run the phases one at a time into one file).
 * Total on a quiet machine: about 6–8 minutes with --concurrency 3. Timings taken on a busy machine are not speed
 * findings; sizes, request counts and CLS are.
 */
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const http2 = require("node:http2");
const zlib = require("node:zlib");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright");

const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf(`--${n}`); return i > -1 ? (argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true) : d; };
const pos = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && argv[i - 1].startsWith("--")));
if (pos.length < 2) { console.error("usage: node perf_measure.cjs <base> <out.json> [--phases weight,cls,search,throttle] [--only /a,/b] [--concurrency 1] [--cls-runs 3] [--search-runs 3] [--throttle-runs 1] [--proto h2|h1|raw]"); process.exit(2); }
const BASE = pos[0].replace(/\/$/, "");
const OUT = path.resolve(pos[1]);
const PHASES = String(flag("phases", "weight,cls,search,throttle")).split(",");
const ONLY = flag("only", null) ? String(flag("only")).split(",") : null;
const CONC = Math.max(1, Number(flag("concurrency", 1)));
const CLS_RUNS = Math.max(1, Number(flag("cls-runs", 3)));
const SEARCH_RUNS = Math.max(1, Number(flag("search-runs", 3)));
const THROTTLE_RUNS = Math.max(1, Number(flag("throttle-runs", 1)));
let PROTO = String(flag("proto", "h2"));
const NAV_TIMEOUT = Number(flag("nav-timeout", 90000));

const VIEW = { desktop: { width: 1440, height: 900 }, phone: { width: 375, height: 812 } };
const SLOW_4G = { offline: false, latency: 562.5, downloadThroughput: 180000, uploadThroughput: 84375 }; // bytes/s
const FAST_4G = { offline: false, latency: 165, downloadThroughput: 1012500, uploadThroughput: 168750 }; // DevTools "Fast 4G"
const CLS_NET = String(flag("cls-net", "none")); // none | fast4g | slow4g — the network the CLS loads run on
const CPU_RATE = 4;

/* Routes. `ready` = a selector that is on screen once the page can be used for what it is for; the generic marks
 * (h1, contentReady = h1 there and no skeleton/spinner left in <main>) are taken for every route as well. */
const LONG_TALK = "770111_CONV_INDIA";            // the longest talk: 20,848 words, 36 parts
const LETTER = "LTR_19470712_MAHATMA_GANDHI_001"; // the letter the smoke test uses
const SONG = "SONG_A_GLIMPSE_INTO_THE_PATH_OF_LOVING_ATTACHMENT";
const ROUTES = [
  { name: "home", route: "/", ready: "main h1" },
  { name: "library", route: "/read", ready: 'main a[href^="/read/"]' },
  { name: "chapter", route: "/read/BG/BG_2", ready: 'main a[href^="/verse/BG_2_"]' },
  { name: "verse", route: "/verse/BG_2_13", ready: "main h1" },
  { name: "verse-cc", route: "/verse/CC_ADI_01_001", ready: "main h1" },
  { name: "talks", route: "/lectures", ready: 'main a[href^="/lectures/"]' },
  { name: "talk-long", route: `/lectures/${LONG_TALK}`, ready: "main h1" },
  { name: "letters", route: "/letters", ready: 'main a[href^="/letters/"]' },
  { name: "letter", route: `/letters/${LETTER}`, ready: "main h1" },
  { name: "people", route: "/people", ready: 'main a[href^="/people/"]' },
  { name: "search", route: "/search?q=surrender", ready: "a[data-hit]" },
  { name: "timeline", route: "/timeline", ready: "main h1" },
  { name: "globe", route: "/globe", ready: "main canvas" },
  { name: "places", route: "/places", ready: 'main a[href^="/places/"]' },
  { name: "explore", route: "/explore", ready: 'main a[href^="/explore/"]' },
  { name: "explore-atlas", route: "/explore/atlas", ready: "main svg, main canvas" },
  { name: "knowledge", route: "/knowledge", ready: 'main a[href^="/knowledge/"]' },
  { name: "kg-atlas", route: "/knowledge/atlas", ready: "main svg, main canvas" },
  { name: "kg-asked", route: "/knowledge/asked", ready: "main h1" },
  { name: "kg-questions", route: "/knowledge/questions", ready: "main h1" },
  { name: "pipeline", route: "/pipeline", ready: "main h1" },
  { name: "songs", route: "/songs", ready: 'main a[href^="/songs/"]' },
  { name: "song", route: `/songs/${SONG}`, ready: "main h1" },
  { name: "me", route: "/me", ready: "main h1" },
  { name: "dictionary", route: "/dictionary", ready: "main h1" },
  { name: "meaning", route: "/meaning?q=pleasure%20and%20pain%20come%20and%20go", ready: 'main a[href^="/verse/"], main a[href^="/lectures/"], main a[href^="/letters/"], main a[href^="/books/"]' },
].filter((r) => !ONLY || ONLY.some((p) => r.route === p || r.name === p || (p !== "/" && r.route.startsWith(p))));
const KEY = ["home", "verse", "talks", "search", "knowledge", "globe"]; // the six routes of the throttled phase

/* ------------------------------------------------------------------ sizes: every file once, compressed here */
const COMPRESSIBLE = /\.(js|mjs|css|html|json|svg|txt|xml|webmanifest|wasm|map)$/i;
const sizeCache = new Map();
function fetchBuffer(url) {
  return new Promise((resolve) => {
    const req = http.get(url, { headers: { "accept-encoding": "identity" } }, (res) => {
      const chunks = []; res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode, type: String(res.headers["content-type"] || ""), body: Buffer.concat(chunks) }));
      res.on("error", () => resolve(null));
    });
    req.on("error", () => resolve(null));
    req.setTimeout(120000, () => { req.destroy(); resolve(null); });
  });
}
const gzipP = (b) => new Promise((res) => zlib.gzip(b, { level: 6 }, (e, o) => res(e ? b.length : o.length)));
const brotliP = (b, q = 5) => new Promise((res) => zlib.brotliCompress(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: q, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: b.length } }, (e, o) => res(e ? b.length : o.length)));
/** raw / gzip / brotli bytes of the file behind a URL of the QA server (pages: index.html). Files that are already
 *  compressed (fonts, images, Pagefind's .pf_* pieces, other binary) count with their raw size, as a host sends them. */
async function sizesOf(url) {
  if (sizeCache.has(url)) return sizeCache.get(url);
  const p = (async () => {
    const r = await fetchBuffer(url);
    if (!r || r.status !== 200) return { raw: 0, gzip: 0, br: 0, status: r ? r.status : 0 };
    const pathname = new URL(url).pathname;
    const isPage = /text\/html/.test(r.type);
    const compressible = isPage || COMPRESSIBLE.test(pathname) || /json|javascript|text\/|svg|xml|wasm/.test(r.type);
    const raw = r.body.length;
    if (!compressible || raw < 150) return { raw, gzip: raw, br: raw, status: 200, compressed: false };
    const [gz, br] = await Promise.all([gzipP(r.body), brotliP(r.body)]);
    return { raw, gzip: Math.min(raw, gz), br: Math.min(raw, br), status: 200, compressed: true };
  })();
  sizeCache.set(url, p);
  return p;
}
function kindOf(pathname, resourceType) {
  if (/^\/pagefind\//.test(pathname)) return "pagefind";                 // its script, wasm and index pieces
  if (/\.(woff2?|ttf|otf)$/i.test(pathname)) return "font";
  if (/\.css$/i.test(pathname)) return "css";
  if (/\.(m?js)$/i.test(pathname)) return "js";
  if (/^\/index\/sem\//.test(pathname)) return "sem";                     // search by meaning: vectors and vocabulary
  if (/\.json$/i.test(pathname)) return "json";
  if (/\.(png|jpe?g|webp|gif|svg|ico|avif)$/i.test(pathname)) return "image";
  if (/\.(bin|dat|wasm|f32|u8|i8|npy)$/i.test(pathname)) return "binary";
  if (resourceType === "document") return "html";
  return /^\/(index|kg|corpus)\//.test(pathname) ? "binary" : "other";
}

/* ------------------------------------------------------------------ the compressing proxy (timed phases) */
/** A throw-away certificate for the HTTP/2 proxy, and the hash of its public key: Chromium is started with
 *  --ignore-certificate-errors-spki-list=<hash>, which accepts exactly this key. (Merely ignoring certificate errors
 *  would work too, but Chromium keeps nothing in its cache from a connection with a certificate error — and the three
 *  Pagefind instances ask for the same 554 KB file: with a working cache it travels once, as on the real host.) */
function makeCertificate() {
  try {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "perf-cert-"));
    const k = path.join(dir, "k.pem"), c = path.join(dir, "c.pem");
    execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", k, "-out", c, "-days", "2", "-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1"], { stdio: "ignore" });
    const pub = execFileSync("openssl", ["x509", "-in", c, "-pubkey", "-noout"]);
    const der = execFileSync("openssl", ["pkey", "-pubin", "-outform", "der"], { input: pub });
    const out = { key: fs.readFileSync(k), cert: fs.readFileSync(c), spki: require("node:crypto").createHash("sha256").update(der).digest("base64") };
    fs.rmSync(dir, { recursive: true, force: true });
    return out;
  } catch (e) { console.error("  (no certificate: " + String(e.message || e).slice(0, 100) + " — the proxy will speak compressed HTTP/1.1)"); return null; }
}
const TIMED = PHASES.includes("search") || PHASES.includes("throttle") || String(flag("cls-net", "none")) !== "none";
const CERT = TIMED && PROTO === "h2" ? makeCertificate() : null;
if (TIMED && PROTO === "h2" && !CERT) PROTO = "h1";

async function startProxy() {
  if (PROTO === "raw") return { base: BASE, proto: "raw (no proxy: uncompressed HTTP/1.1)", close: async () => {} };
  const cache = new Map(); // url → { status, headers, body }
  const answer = async (reqPath, acceptsBr) => {
    const key = reqPath;
    if (!cache.has(key)) {
      cache.set(key, (async () => {
        const r = await fetchBuffer(BASE + reqPath);
        if (!r) return { status: 502, type: "text/plain", raw: Buffer.from("upstream error"), br: null };
        const pathname = reqPath.split("?")[0];
        const compressible = /text\/html/.test(r.type) || COMPRESSIBLE.test(pathname) || /json|javascript|text\/|svg|xml|wasm/.test(r.type);
        let br = null;
        if (r.status === 200 && compressible && r.body.length >= 150) br = await new Promise((res) => zlib.brotliCompress(r.body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }, (e, o) => res(e ? null : o)));
        return { status: r.status, type: r.type || "application/octet-stream", raw: r.body, br };
      })());
    }
    const e = await cache.get(key);
    const useBr = acceptsBr && e.br && e.br.length < e.raw.length;
    const body = useBr ? e.br : e.raw;
    // cache headers as on the real host: hashed assets immutable (v-atlas public/_headers), data files five minutes
    // in the reader's own browser (lovable/overlay/src/vani/server/data-proxy.ts + access.ts privately()), pages not kept
    const pathOnly = reqPath.split("?")[0];
    const cc = e.status !== 200 ? "no-store" : /^\/assets\//.test(pathOnly) ? "public, max-age=31536000, immutable" : /^\/(index|corpus|kg|pagefind)\//.test(pathOnly) ? "private, max-age=300" : "no-cache";
    const headers = { "content-type": e.type, "content-length": String(body.length), "cache-control": cc, vary: "Accept-Encoding" };
    if (useBr) headers["content-encoding"] = "br";
    return { status: e.status, headers, body };
  };
  let server; let proto = PROTO;
  if (PROTO === "h2") {
    try {
      server = http2.createSecureServer({ key: CERT.key, cert: CERT.cert, allowHTTP1: true });
      server.on("request", async (req, res) => {
        try {
          const a = await answer(req.url, /\bbr\b/.test(String(req.headers["accept-encoding"] || "")));
          res.writeHead(a.status, a.headers); if (req.method === "HEAD") res.end(); else res.end(a.body);
        } catch { try { res.writeHead(500); res.end(); } catch {} }
      });
    } catch (e) { console.error("  (no HTTP/2 proxy: " + String(e.message || e).slice(0, 120) + " — falling back to compressed HTTP/1.1)"); proto = "h1"; server = null; }
  }
  if (!server) {
    proto = "h1";
    server = http.createServer(async (req, res) => {
      try {
        const a = await answer(req.url, /\bbr\b/.test(String(req.headers["accept-encoding"] || "")));
        res.writeHead(a.status, a.headers); if (req.method === "HEAD") res.end(); else res.end(a.body);
      } catch { try { res.writeHead(500); res.end(); } catch {} }
    });
  }
  await new Promise((res) => server.listen(0, "127.0.0.1", res));
  const port = server.address().port;
  return {
    base: `${proto === "h2" ? "https" : "http"}://127.0.0.1:${port}`,
    proto: (proto === "h2" ? "brotli-5 over HTTP/2 (self-signed, in-process proxy)" : "brotli-5 over HTTP/1.1 (in-process proxy)") + "; cache headers as on the real host (assets immutable, data private max-age=300)",
    warm: async (paths) => { for (const p of paths) await answer(p, true).catch(() => {}); },
    close: () => new Promise((res) => { server.close(() => res()); setTimeout(res, 1500).unref(); }),
  };
}

/* ------------------------------------------------------------------ what runs inside every page, before its scripts */
function pageProbe(readySel) {
  const P = (window.__perf = { cls: 0, shifts: [], lcp: null, longTasks: [], fcp: null, marks: {}, lastMutation: 0, mutations: 0 });
  const desc = (n) => {
    try {
      if (!n) return "(removed node)";
      if (n.nodeType !== 1) n = n.parentElement; if (!n) return "(text)";
      const one = (el) => { let s = el.tagName.toLowerCase(); if (el.id) s += "#" + el.id; const c = (el.getAttribute("class") || "").split(/\s+/).filter(Boolean).slice(0, 3).join("."); if (c) s += "." + c; return s.slice(0, 70); };
      const chain = []; let el = n; let hops = 0;
      while (el && el !== document.body && hops < 4) { chain.unshift(one(el)); el = el.parentElement; hops++; }
      const label = n.getAttribute("aria-label") || (n.querySelector && (n.querySelector("h1,h2,h3") || {}).textContent) || n.textContent || "";
      return chain.join(" > ") + " «" + String(label).replace(/\s+/g, " ").trim().slice(0, 60) + "»";
    } catch { return "(unknown)"; }
  };
  const rect = (r) => (r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] : null);
  const ob = (type, fn) => { try { new PerformanceObserver((l) => { for (const e of l.getEntries()) fn(e); }).observe({ type, buffered: true }); } catch {} };
  ob("layout-shift", (e) => {
    if (e.hadRecentInput) return;
    P.cls += e.value;
    if (P.shifts.length < 60) P.shifts.push({ t: Math.round(e.startTime), v: Math.round(e.value * 10000) / 10000, sources: (e.sources || []).slice(0, 4).map((s) => ({ node: desc(s.node), from: rect(s.previousRect), to: rect(s.currentRect) })) });
  });
  ob("largest-contentful-paint", (e) => { P.lcp = { t: Math.round(e.startTime), size: Math.round(e.size), element: desc(e.element), tag: e.element ? e.element.tagName.toLowerCase() : null, url: (e.url || "").slice(0, 160) }; });
  ob("longtask", (e) => { if (P.longTasks.length < 400) P.longTasks.push([Math.round(e.startTime), Math.round(e.duration)]); });
  ob("paint", (e) => { if (e.name === "first-contentful-paint") P.fcp = Math.round(e.startTime); });
  const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const check = () => {
    const now = Math.round(performance.now());
    try {
      const main = document.querySelector("main");
      if (!("shell" in P.marks) && document.querySelector("header") && main) P.marks.shell = now;
      if (!("h1" in P.marks) && visible(document.querySelector("main h1, h1"))) P.marks.h1 = now;
      if (readySel && !("ready" in P.marks)) { for (const el of document.querySelectorAll(readySel)) if (visible(el)) { P.marks.ready = now; break; } }
      // content ready: a heading is there and nothing in <main> is still a skeleton, a spinner or marked busy
      if (main && "h1" in P.marks) {
        const busy = [...main.querySelectorAll('.animate-pulse, .animate-spin, [aria-busy="true"]')].some(visible);
        if (!busy) { if (!("contentReady" in P.marks)) P.marks.contentReady = now; } else { delete P.marks.contentReady; P.marks.lastBusy = now; }
      }
    } catch {}
  };
  let scheduled = false;
  const start = () => {
    new MutationObserver(() => {
      P.lastMutation = Math.round(performance.now()); P.mutations++;
      if (!scheduled) { scheduled = true; requestAnimationFrame(() => { scheduled = false; check(); }); }
    }).observe(document, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["aria-busy", "class", "hidden"] });
  };
  start();
  window.__perfCheck = check;
}

/* ------------------------------------------------------------------ one load */
async function loadOnce(browser, { base, route, view = "desktop", ready, throttle = false, net = null, settleMs = 1000, idleTimeout = 30000, readyTimeout = 45000, waitReady = false }) {
  const vp = VIEW[view];
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: view === "phone", hasTouch: view === "phone" });
  const rec = { route, view, throttled: !!throttle, requests: [], consoleErrors: [], pageErrors: [], failed: [] };
  try {
    await ctx.addInitScript(pageProbe, ready || "");
    const page = await ctx.newPage();
    page.setDefaultTimeout(30000);
    const reqs = new Map();
    ctx.on("request", (r) => { reqs.set(r, { url: r.url(), type: r.resourceType(), sw: !!(r.serviceWorker && r.serviceWorker()) }); });
    ctx.on("requestfinished", async (r) => {
      const e = reqs.get(r); if (!e) return;
      try { const t = r.timing(); e.start = t.startTime; e.end = t.startTime + (t.responseEnd > 0 ? t.responseEnd : 0); } catch {}
      try { const res = await r.response(); if (res) e.status = res.status(); } catch {}
      try { const s = await r.sizes(); e.wire = s.responseBodySize; e.wireHeaders = s.responseHeadersSize; } catch {}
      e.done = true;
    });
    ctx.on("requestfailed", (r) => { const e = reqs.get(r); if (e) { e.failed = (r.failure() && r.failure().errorText) || "failed"; } });
    page.on("console", (m) => { if (m.type() === "error") rec.consoleErrors.push(m.text().slice(0, 300)); });
    page.on("pageerror", (e) => rec.pageErrors.push(String(e.message || e).slice(0, 300)));
    if (throttle || net) {
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", net || SLOW_4G);
      if (throttle) await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_RATE });
    }
    const t0 = Date.now();
    await page.goto(base + route, { waitUntil: "commit", timeout: NAV_TIMEOUT });
    if (waitReady && ready) await page.waitForFunction(() => window.__perf && "ready" in window.__perf.marks, null, { timeout: readyTimeout, polling: 100 }).catch(() => { rec.readyTimedOut = true; });
    await page.waitForLoadState("networkidle", { timeout: idleTimeout }).catch(() => { rec.networkIdleTimedOut = true; });
    await page.waitForTimeout(settleMs);
    rec.wallMs = Date.now() - t0;
    const inPage = await page.evaluate(() => {
      const P = window.__perf; if (window.__perfCheck) window.__perfCheck();
      const nav = performance.getEntriesByType("navigation")[0];
      const lt = P.longTasks;
      const imgs = [...document.querySelectorAll("img")].filter((i) => { const r = i.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
      return {
        timeOrigin: performance.timeOrigin, now: Math.round(performance.now()),
        cls: Math.round(P.cls * 10000) / 10000, shifts: P.shifts, lcp: P.lcp, fcp: P.fcp, marks: P.marks, lastMutation: P.lastMutation,
        longTasks: { count: lt.length, totalMs: lt.reduce((a, x) => a + x[1], 0), maxMs: lt.reduce((a, x) => Math.max(a, x[1]), 0), tbtMs: lt.reduce((a, x) => a + Math.max(0, x[1] - 50), 0), lastEndMs: lt.reduce((a, x) => Math.max(a, x[0] + x[1]), 0) },
        domContentLoaded: nav ? Math.round(nav.domContentLoadedEventEnd) : null, loadEvent: nav ? Math.round(nav.loadEventEnd) : null, responseStart: nav ? Math.round(nav.responseStart) : null,
        h1: (document.querySelector("main h1, h1") || {}).textContent || null,
        title: document.title, textLength: document.body.innerText.length, domNodes: document.getElementsByTagName("*").length,
        images: imgs.length, imagesWithoutDimensions: imgs.filter((i) => !(i.getAttribute("width") && i.getAttribute("height")) && !/aspect-ratio/.test(i.getAttribute("style") || "")).map((i) => (i.getAttribute("src") || "").slice(0, 100)).slice(0, 10),
        fontsLoaded: [...document.fonts].filter((f) => f.status === "loaded").map((f) => `${f.family.replace(/["']/g, "")} ${f.weight} ${f.style}${f.unicodeRange && f.unicodeRange !== "U+0-10FFFF" ? " [" + f.unicodeRange.slice(0, 28) + "…]" : ""}`),
        fontFacesDeclared: [...document.fonts].length,
      };
    }).catch((e) => ({ evalError: String(e.message || e).slice(0, 200) }));
    Object.assign(rec, inPage);
    // usable = the latest of: the route's own marker, no skeleton left, a heading on screen
    const m = rec.marks || {};
    rec.usableMs = Math.max(m.ready || 0, m.contentReady || 0, m.h1 || 0) || null;
    rec.requests = [...reqs.values()].filter((e) => !/^data:|^blob:/.test(e.url));
    await ctx.close();
  } catch (e) { rec.error = String(e.message || e).slice(0, 300); await ctx.close().catch(() => {}); }
  return rec;
}

/** Adds sizes to a load's request list (from the QA server's own files) and totals by kind. `until` (epoch ms) keeps
 *  only the requests that had finished by then. */
async function weigh(rec, baseUsed, until) {
  const byKind = {}; const files = [];
  const add = (k, s) => { const b = (byKind[k] ||= { requests: 0, raw: 0, gzip: 0, br: 0 }); b.requests++; b.raw += s.raw; b.gzip += s.gzip; b.br += s.br; };
  for (const e of rec.requests) {
    if (until && !(e.done && e.end && e.end <= until)) continue;
    let u; try { u = new URL(e.url); } catch { continue; }
    if (u.origin !== new URL(baseUsed).origin) { add("external", { raw: 0, gzip: 0, br: 0 }); files.push({ path: e.url.slice(0, 120), kind: "external" }); continue; }
    const s = await sizesOf(BASE + u.pathname + u.search);
    const kind = kindOf(u.pathname, e.type);
    add(e.sw ? "serviceWorker" : kind, s);
    files.push({ path: u.pathname + u.search, kind, sw: e.sw || undefined, status: e.status, raw: s.raw, gzip: s.gzip, br: s.br, wire: e.wire, failed: e.failed });
  }
  const tot = { requests: 0, raw: 0, gzip: 0, br: 0 };
  for (const [k, b] of Object.entries(byKind)) { if (k === "serviceWorker") continue; tot.requests += b.requests; tot.raw += b.raw; tot.gzip += b.gzip; tot.br += b.br; }
  // The QA server says no-store, so a file asked for twice travels twice. `unique` counts every address once: what a
  // host that lets the browser keep files would send at the least. `repeated` lists the files fetched more than once.
  const seen = new Map(); const unique = { requests: 0, raw: 0, gzip: 0, br: 0 };
  for (const f of files) { if (f.sw || f.kind === "external") continue; const n = seen.get(f.path) || 0; seen.set(f.path, n + 1); if (!n) { unique.requests++; unique.raw += f.raw || 0; unique.gzip += f.gzip || 0; unique.br += f.br || 0; } }
  const repeated = [...seen.entries()].filter(([, n]) => n > 1).map(([p, n]) => { const f = files.find((x) => x.path === p); return { path: p, times: n, gzipEach: f.gzip }; });
  return { byKind, total: tot, unique, repeated, files };
}

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const kb = (n) => Math.round((n / 1024) * 10) / 10;
function topShifts(rec, n = 3) {
  return [...(rec.shifts || [])].sort((a, b) => b.v - a.v).slice(0, n).map((s) => ({ atMs: s.t, value: s.v, moved: s.sources.map((x) => `${x.node} ${JSON.stringify(x.from)}→${JSON.stringify(x.to)}`) }));
}
function slim(rec) { // what is kept of a load in the result file
  return { view: rec.view, error: rec.error, wallMs: rec.wallMs, fcp: rec.fcp, lcp: rec.lcp, cls: rec.cls, marks: rec.marks, usableMs: rec.usableMs, lastMutation: rec.lastMutation, longTasks: rec.longTasks,
    domContentLoaded: rec.domContentLoaded, loadEvent: rec.loadEvent, h1: rec.h1 ? String(rec.h1).trim().slice(0, 80) : null, textLength: rec.textLength, domNodes: rec.domNodes,
    consoleErrors: rec.consoleErrors, pageErrors: rec.pageErrors, networkIdleTimedOut: rec.networkIdleTimedOut, readyTimedOut: rec.readyTimedOut,
    failedRequests: (rec.requests || []).filter((e) => e.failed || (e.status && e.status >= 400)).map((e) => `${e.status || e.failed} ${e.url.replace(/^https?:\/\/[^/]+/, "")}`.slice(0, 160)) };
}

/* ------------------------------------------------------------------ main */
(async () => {
  const started = Date.now();
  const out = fs.existsSync(OUT) && flag("resume", false) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
  Object.assign(out, { base: BASE, startedAt: new Date().toISOString(), machine: { cpus: os.cpus().length, loadavgAtStart: os.loadavg().map((x) => Math.round(x * 100) / 100), node: process.version }, options: { phases: PHASES, concurrency: CONC, clsRuns: CLS_RUNS, searchRuns: SEARCH_RUNS, throttleRuns: THROTTLE_RUNS },
    method: { compression: "gzip = zlib level 6, br = brotli quality 5, computed by this script from the bytes the QA server sends; fonts, images and Pagefind index pieces count raw (already compressed)", coldLoad: "fresh browser context per load (empty cache, no service worker, empty localStorage, dark theme)", cls: "sum of layout-shift entries without recent input, from navigation until network idle + 1 s", usable: "max(route's own ready marker, heading on screen, no skeleton/spinner left in <main>) in ms after navigation start", slow4G: SLOW_4G, cpuThrottle: CPU_RATE } });
  out.routes ||= {};
  const save = () => { out.elapsedSec = Math.round((Date.now() - started) / 1000); out.loadavgNow = os.loadavg().map((x) => Math.round(x * 100) / 100); fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); };
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", ...(CERT ? [`--ignore-certificate-errors-spki-list=${CERT.spki}`] : [])] });
  let proxy = null;
  try {
    /* ---------- weight: one cold desktop load per route */
    if (PHASES.includes("weight")) {
      console.log(`# weight — ${ROUTES.length} routes, cold, 1440×900`);
      for (const r of ROUTES) {
        let rec = null;
        for (let attempt = 1; attempt <= 3; attempt++) { rec = await loadOnce(browser, { base: BASE, route: r.route, view: "desktop", ready: r.ready, waitReady: true }); if (!rec.error) break; }
        const w = await weigh(rec, BASE);
        const o = (out.routes[r.name] ||= { route: r.route });
        o.weight = { ...slim(rec), byKind: w.byKind, total: w.total, unique: w.unique, repeated: w.repeated, serviceWorkerRequests: (w.byKind.serviceWorker || {}).requests || 0, files: w.files, fontsLoaded: rec.fontsLoaded, fontFacesDeclared: rec.fontFacesDeclared, images: rec.images, imagesWithoutDimensions: rec.imagesWithoutDimensions, topShifts: topShifts(rec) };
        o.clsRuns ||= { desktop: [], phone: [] };
        o.clsRuns.desktop = [{ cls: rec.cls, topShifts: topShifts(rec, 2) }];
        const k = w.byKind; const g = (x) => kb((k[x] || {}).gzip || 0);
        console.log(`${r.route.padEnd(52)} req ${String(w.total.requests).padStart(3)}  gzip KB: js ${g("js")} css ${g("css")} font ${g("font")} json ${g("json")} pagefind ${g("pagefind")} sem ${g("sem")} bin ${g("binary")} | total ${kb(w.total.gzip)} (br ${kb(w.total.br)}, raw ${kb(w.total.raw)})  CLS ${rec.cls}  LCP ${rec.lcp ? rec.lcp.t + "ms " + rec.lcp.element.slice(0, 60) : "-"}${rec.error ? "  ERROR " + rec.error : ""}`);
        save();
      }
    }
    /* ---------- cls: more loads per route, both widths */
    if (PHASES.includes("cls")) {
      const clsNet = CLS_NET === "fast4g" ? FAST_4G : CLS_NET === "slow4g" ? SLOW_4G : null;
      if (clsNet && !proxy) { proxy = await startProxy(); out.timedPhasesServedAs = proxy.proto; }
      const clsBase = clsNet ? proxy.base : BASE;
      out.clsNetwork = clsNet ? `${CLS_NET} (latency ${clsNet.latency} ms, ${clsNet.downloadThroughput} B/s) through the compressing proxy` : "none (local server, as fast as the machine allows: a loading state that lasts only a few ms may never be painted, so a shift a real network shows can read 0 here — compare the throttled phase)";
      if (clsNet) for (const r of ROUTES) { const o = out.routes[r.name]; if (o && o.clsRuns) o.clsRuns = { desktop: [], phone: [] }; } // do not mix networks in one median
      console.log(`# cls — up to ${CLS_RUNS} loads per route at 1440 and at 375 (concurrency ${CONC}; network: ${CLS_NET})`);
      const jobs = [];
      for (const r of ROUTES) for (const view of ["desktop", "phone"]) {
        const o = (out.routes[r.name] ||= { route: r.route }); o.clsRuns ||= { desktop: [], phone: [] };
        for (let i = (o.clsRuns[view] || []).length; i < CLS_RUNS; i++) jobs.push({ r, view });
      }
      let next = 0;
      const worker = async () => {
        while (next < jobs.length) {
          const { r, view } = jobs[next++];
          let rec = null;
          for (let attempt = 1; attempt <= 3; attempt++) { rec = await loadOnce(browser, { base: clsBase, route: r.route, view, ready: r.ready, waitReady: true, net: clsNet }); if (!rec.error) break; }
          const o = out.routes[r.name];
          o.clsRuns[view].push({ cls: rec.error ? null : rec.cls, lcp: rec.lcp ? { t: rec.lcp.t, element: rec.lcp.element } : null, topShifts: topShifts(rec, 2), error: rec.error });
          const vals = o.clsRuns[view].map((x) => x.cls).filter((x) => x !== null);
          o.cls ||= {}; o.cls[view] = { median: median(vals), runs: vals, worst: [...o.clsRuns[view]].sort((a, b) => (b.cls || 0) - (a.cls || 0))[0].topShifts };
          console.log(`${view.padEnd(7)} ${r.route.padEnd(52)} CLS ${rec.cls}${rec.cls > 0.1 ? "  ← " + ((topShifts(rec, 1)[0] || {}).moved || []).slice(0, 2).join(" | ").slice(0, 200) : ""}${rec.error ? " ERROR " + rec.error : ""}`);
          save();
        }
      };
      await Promise.all(Array.from({ length: CONC }, worker));
      for (const r of ROUTES) { const o = out.routes[r.name]; if (!o || !o.clsRuns) continue; for (const view of ["desktop", "phone"]) { const vals = (o.clsRuns[view] || []).map((x) => x.cls).filter((x) => x !== null); if (vals.length) { o.cls ||= {}; o.cls[view] = { median: median(vals), runs: vals, worst: [...o.clsRuns[view]].sort((a, b) => (b.cls || 0) - (a.cls || 0))[0].topShifts }; } } }
      save();
    }
    /* ---------- timed phases go through the compressing proxy */
    if (PHASES.includes("search") || PHASES.includes("throttle")) {
      if (!proxy) proxy = await startProxy();
      out.timedPhasesServedAs = proxy.proto;
      console.log(`# timed phases served as: ${proxy.proto}`);
    }
    if (PHASES.includes("search")) {
      console.log(`# search — /search?q=surrender cold, ${SEARCH_RUNS} runs, unthrottled`);
      // a first load warms the proxy's compressed copies, so that compressing is not part of the measurement
      await loadOnce(browser, { base: proxy.base, route: "/search?q=surrender", ready: "a[data-hit]", waitReady: true });
      const runs = [];
      for (const variant of [{ name: "first", route: "/search?q=surrender" }, { name: "kind", route: "/search?q=surrender&kind=verse" }]) {
        for (let i = 0; i < SEARCH_RUNS; i++) {
          const rec = await loadOnce(browser, { base: proxy.base, route: variant.route, ready: "a[data-hit]", waitReady: true });
          const firstAt = rec.marks && rec.marks.ready;
          const until = firstAt ? rec.timeOrigin + firstAt : null;
          const before = until ? await weigh(rec, proxy.base, until) : null; const all = await weigh(rec, proxy.base);
          // what really travelled (the proxy sends brotli and the real host's cache headers): bytes on the wire, and how many answers came from the browser's own cache
          const wireOf = (list) => list.reduce((a, e) => a + (e.wire || 0), 0);
          const done = rec.requests.filter((e) => !e.sw && e.done), early = done.filter((e) => until && e.end && e.end <= until);
          runs.push({ variant: variant.name, route: variant.route, firstResultMs: firstAt || null, fcp: rec.fcp, usableMs: rec.usableMs, cls: rec.cls,
            untilFirstResult: before && { byKind: before.byKind, total: before.total, unique: before.unique, wireBytesSeen: wireOf(early), files: before.files.map((f) => `${f.kind} ${f.path} ${kb(f.br)}KB`) },
            wholeLoad: { byKind: all.byKind, total: all.total, unique: all.unique, repeated: all.repeated, wireBytesSeen: wireOf(done) }, error: rec.error });
          console.log(`${variant.route.padEnd(34)} first result ${String(firstAt || "-").padStart(5)} ms  until then: ${before ? before.total.requests + " requests, " + before.unique.requests + " different files = " + kb(before.unique.br) + " KB brotli" : "-"}  whole load: ${all.total.requests} requests, ${all.unique.requests} different files = ${kb(all.unique.br)} KB brotli (${all.repeated.length} files asked for more than once)`);
        }
      }
      const med = (name) => median(runs.filter((x) => x.variant === name && x.firstResultMs).map((x) => x.firstResultMs));
      out.search = { firstResultMsMedian: med("first"), kindLinkFirstResultMsMedian: med("kind"), claim: "HANDOFF §9: first results ≈ 0.6–0.9 s on a calm machine; ?kind= links 0.8–1.4 s", runs };
      save();
    }
    if (PHASES.includes("throttle")) {
      console.log(`# throttle — Slow 4G + CPU ×4, 375×812, ${THROTTLE_RUNS} run(s) per route`);
      out.throttled = { preset: SLOW_4G, cpuRate: CPU_RATE, servedAs: proxy.proto, routes: {} };
      for (const r of ROUTES.filter((x) => KEY.includes(x.name))) {
        const runs = [];
        for (let i = 0; i < THROTTLE_RUNS; i++) {
          // warm the proxy's compressed copies with one unthrottled load, then measure cold in a fresh context
          if (i === 0) await loadOnce(browser, { base: proxy.base, route: r.route, view: "phone", ready: r.ready, waitReady: true, settleMs: 300 });
          const rec = await loadOnce(browser, { base: proxy.base, route: r.route, view: "phone", ready: r.ready, throttle: true, waitReady: true, readyTimeout: 120000, idleTimeout: 120000, settleMs: 1500 });
          const w = await weigh(rec, proxy.base);
          const wire = rec.requests.reduce((a, e) => a + (e.wire || 0), 0);
          // transferKB: every different file once, brotli — what the page needs from a host that compresses and lets the browser keep files.
          // wireBytesSeen is what Playwright saw per request; it can miss bodies that arrived through the service worker.
          runs.push({ ...slim(rec), requests: w.total.requests, differentFiles: w.unique.requests, transferBytes: w.unique.br, wireBytesSeen: wire, firstContentMs: rec.fcp, lcpMs: rec.lcp ? rec.lcp.t : null, lcpElement: rec.lcp ? rec.lcp.element : null, readyMs: rec.marks ? rec.marks.ready : null, topShifts: topShifts(rec, 2) });
          console.log(`${r.route.padEnd(24)} first content ${rec.fcp} ms  LCP ${rec.lcp ? rec.lcp.t : "-"} ms  ${r.name === "search" ? "first result" : "ready"} ${rec.marks ? rec.marks.ready : "-"} ms  usable ${rec.usableMs} ms  CLS ${rec.cls}  (${w.total.requests} requests, ${kb(w.unique.br)} KB brotli; long tasks ${rec.longTasks ? rec.longTasks.totalMs : "-"} ms)${rec.error ? " ERROR " + rec.error : ""}`);
        }
        const pick = (f) => median(runs.map(f).filter((x) => typeof x === "number"));
        out.throttled.routes[r.name] = { route: r.route, firstContentMs: pick((x) => x.firstContentMs), lcpMs: pick((x) => x.lcpMs), readyMs: pick((x) => x.readyMs), usableMs: pick((x) => x.usableMs), cls: pick((x) => x.cls), requests: runs[0].requests, transferKB: kb(runs[0].transferBytes), runs };
        save();
      }
    }
  } finally {
    await browser.close().catch(() => {});
    if (proxy) await proxy.close().catch(() => {});
  }
  out.finishedAt = new Date().toISOString();
  save();
  /* ---------- a table for the eye */
  console.log("\nroute | requests | JS | CSS | fonts | data (json+pagefind+sem+binary) | total gzip KB | CLS 1440 | CLS 375 | LCP element");
  for (const r of ROUTES) {
    const o = out.routes[r.name]; if (!o || !o.weight) continue; const k = o.weight.byKind; const g = (x) => (k[x] || {}).gzip || 0;
    console.log([r.route, o.weight.total.requests, kb(g("js")), kb(g("css")), kb(g("font")), kb(g("json") + g("pagefind") + g("sem") + g("binary")), kb(o.weight.total.gzip), o.cls && o.cls.desktop ? o.cls.desktop.median : o.weight.cls, o.cls && o.cls.phone ? o.cls.phone.median : "-", o.weight.lcp ? o.weight.lcp.element.slice(0, 70) : "-"].join(" | "));
  }
  if (out.search) console.log(`\nfirst search, cold, unthrottled (${out.timedPhasesServedAs}): first result after ${out.search.firstResultMsMedian} ms (median of ${SEARCH_RUNS}); a ?kind= link ${out.search.kindLinkFirstResultMsMedian} ms.  Claim: ${out.search.claim}`);
  if (out.throttled) { console.log("\nSlow 4G + CPU ×4, 375 px: route | first content ms | LCP ms | ready ms | usable ms | requests | KB brotli | CLS"); for (const [k, v] of Object.entries(out.throttled.routes)) console.log([v.route, v.firstContentMs, v.lcpMs, v.readyMs, v.usableMs, v.requests, v.transferKB, v.cls].join(" | ")); }
  console.log(`\nwritten: ${OUT}   (${out.elapsedSec} s; load average at start ${out.machine.loadavgAtStart.join(" ")})`);
})().catch((e) => { console.error(e); process.exit(1); });
