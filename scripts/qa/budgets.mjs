#!/usr/bin/env node
/* Speed budgets (roadmap U14; audit findings A9c-16, A9c-18): what the first visit of each kind of page costs, held to
 * the figures in scripts/qa/budgets.json. Fails when a page's first load has grown past its budget.
 *
 *   node scripts/qa/budgets.mjs --base http://127.0.0.1:4780 [--out DIR] [--only verse,talks] [--no-phone]
 *                               [--concurrency 1] [--ready-ms 30000] [--write] [--help]
 *
 * For every route of budgets.json, in a fresh browser (empty cache) at 1440 × 900:
 *   kb        everything the page fetched until it settled, compressed (gzip level 6, computed here from each file:
 *             the QA server sends raw bytes, a real host compresses; fonts and images count as they are)
 *   scriptKb · cssKb · fontKb · dataKb (index, knowledge, corpus files, search index) · requests
 *   drawnMs   time until the page's heading is on screen (on this machine: a sanity limit, not a speed finding)
 *   cls       layout shift during the load; clsPhone: the same at 375 × 812 (a second load; --no-phone skips it)
 * "Settled" = the heading is there, no loading sign on screen, no request open, the text unchanged for 0.75 s (30 s at
 * most, --ready-ms); a route that only ran out of time is measured again at the end with twice the time (a busy
 * machine). A route over any of its budgets fails (exit 1). The goals of the design rules (goals in budgets.json, from
 * the review's proposal: e.g. 700 KB for a reading page, layout shift 0.05) are printed beside them, not enforced:
 * a budget is today's figure plus a margin, so that the pages can only get lighter; lower it when a page improves.
 *   --write   measure and write the budgets anew (today's figure + 10 % and at least 5 KB for sizes, + 5 or 20 % for requests, layout
 *             shift + 0.05 and at least 0.1; times ×3 and at least 10 s; a route that did not settle keeps its
 *             earlier budget). Say in the commit why a budget went up.
 * Needs Playwright (preinstalled in the build environment). Writes <out>/budgets-report.json. */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FILE = path.join(ROOT, "scripts/qa/budgets.json");
const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf(`--${n}`); return i > -1 ? (argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true) : d; };
if (flag("help")) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0].replace(/^#!.*\n\/\* ?/, "")); process.exit(0); }
const BASE = String(flag("base", "http://127.0.0.1:4780")).replace(/\/$/, "");
const OUT = path.resolve(String(flag("out", path.join(process.env.TMPDIR || "/tmp", "vani-budgets"))));
const CONC = Math.max(1, Number(flag("concurrency", 1)));
const PHONE = !flag("no-phone");
const WRITE = !!flag("write");
const ONLY = flag("only") ? String(flag("only")).split(",") : null;
const READY_MS = Math.max(5000, Number(flag("ready-ms", 30000)));

const conf = JSON.parse(fs.readFileSync(FILE, "utf8"));
const routes = Object.entries(conf.routes).map(([name, r]) => ({ name, ...r })).filter((r) => !ONLY || ONLY.includes(r.name) || ONLY.includes(r.route));
if (!routes.length) { console.error(`budgets: --only ${ONLY} matches no route of ${path.relative(ROOT, FILE)}`); process.exit(2); }

/* ---------------------------------------------------------------- sizes */
const gzCache = new Map();
const gz = (url, buf, compressible) => {
  if (!gzCache.has(url)) gzCache.set(url, compressible && buf.length >= 150 ? Math.min(buf.length, zlib.gzipSync(buf, { level: 6 }).length) : buf.length);
  return gzCache.get(url);
};
const kindOf = (p, type) => {
  if (/^\/pagefind\//.test(p) || /^\/(index|kg|corpus)\//.test(p)) return "data";
  if (/\.(woff2?|ttf|otf)$/i.test(p)) return "font";
  if (/\.css$/i.test(p)) return "css";
  if (/\.m?js$/i.test(p)) return "script";
  if (/\.(png|jpe?g|webp|gif|svg|ico|avif)$/i.test(p)) return "image";
  return type === "document" ? "html" : "other";
};
const COMPRESSIBLE = (p, ct) => /\.(m?js|css|html|json|svg|txt|xml|webmanifest|wasm|map)$/i.test(p) || /json|javascript|text\/|svg|xml|wasm/.test(ct) || /^\/(index|kg)\//.test(p);

/* ---------------------------------------------------------------- one load */
function probe() {
  const B = (window.__b = { cls: 0, h1: null, longest: 0 });
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) B.cls += e.value; }).observe({ type: "layout-shift", buffered: true }); } catch { /* not supported */ }
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) B.longest = Math.max(B.longest, e.duration); }).observe({ type: "longtask", buffered: true }); } catch { /* not supported */ }
  const tick = () => {
    const h = document.querySelector("main h1, h1");
    if (h && h.getBoundingClientRect().height > 0 && h.textContent.trim()) { B.h1 = Math.round(performance.now()); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function look() {
  const vis = (el) => { const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const s = getComputedStyle(el); return s.visibility !== "hidden" && s.display !== "none"; };
  const on = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  const main = document.querySelector("main");
  const h1 = [...document.querySelectorAll(main ? "main h1" : "h1")].some((h) => vis(h) && h.textContent.trim());
  const loading = [...document.querySelectorAll('[aria-busy="true"], .skeleton, .animate-spin')].some((el) => vis(el) && on(el) && !el.closest("button"));
  const t = (main || document.body).innerText || ""; let hash = 0; for (let i = 0; i < t.length; i++) hash = (hash * 31 + t.charCodeAt(i)) | 0;
  return { h1, loading, hash };
}
async function load(browser, r, phone, readyMs = READY_MS) {
  const ctx = await browser.newContext({ viewport: phone ? { width: 375, height: 812 } : { width: 1440, height: 900 }, deviceScaleFactor: 1, serviceWorkers: "block" });
  await ctx.addInitScript(probe);
  const page = await ctx.newPage();
  const files = []; let open = 0; const errors = [];
  page.on("request", () => { open++; });
  page.on("requestfailed", () => { open--; });
  page.on("pageerror", (e) => errors.push(String(e.message || e).slice(0, 160)));
  page.on("requestfinished", async (q) => {
    try {
      const res = await q.response(); const u = new URL(q.url());
      if (res && u.protocol.startsWith("http")) {
        const body = await res.body().catch(() => Buffer.alloc(0));
        files.push({ p: u.pathname, kind: kindOf(u.pathname, q.resourceType()), status: res.status(), raw: body.length, gz: gz(u.pathname + u.search, body, COMPRESSIBLE(u.pathname, res.headers()["content-type"] || "")) });
      }
    } catch { /* gone */ }
    open--;
  });
  const t0 = Date.now(); let settled = false;
  try {
    await page.goto(BASE + r.route, { waitUntil: "domcontentloaded", timeout: 60000 });
    let still = 0, prev = null;
    while (Date.now() - t0 < readyMs) {
      const s = await page.evaluate(look).catch(() => null);
      if (s && s.h1 && !s.loading && open <= 0 && prev && prev.hash === s.hash) still++; else still = 0;
      if (still >= 3) { settled = true; break; }
      prev = s; await page.waitForTimeout(250);
    }
  } catch (e) { errors.push("navigation: " + String(e.message || e).slice(0, 160)); }
  await page.waitForTimeout(300);
  const b = await page.evaluate(() => window.__b).catch(() => ({}));
  await ctx.close();
  const sum = (k) => Math.round(files.filter((f) => !k || f.kind === k).reduce((a, f) => a + f.gz, 0) / 102.4) / 10;
  return { settled, errors, requests: files.length, kb: sum(), scriptKb: sum("script"), cssKb: sum("css"), fontKb: sum("font"), dataKb: sum("data"),
    cls: Math.round((b?.cls || 0) * 1000) / 1000, drawnMs: b?.h1 ?? null, longestTaskMs: Math.round(b?.longest || 0), ms: Date.now() - t0,
    heaviest: files.sort((x, y) => y.gz - x.gz).slice(0, 4).map((f) => `${f.p} ${Math.round(f.gz / 1024)} KB`) };
}

/* ---------------------------------------------------------------- run */
const { chromium } = require("playwright");
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const results = {};
const queue = [...routes];
console.log(`budgets: ${routes.length} routes against ${BASE}${PHONE ? " (layout shift at both widths)" : ""}`);
const measure = async (r, readyMs) => {
  const d = await load(browser, r, false, readyMs);
  const p = PHONE ? await load(browser, r, true, readyMs) : null;
  return { ...d, clsPhone: p ? p.cls : null, phoneSettled: p ? p.settled : null };
};
// a page that only ran out of time (a busy machine) is measured again at the end, alone, with twice the time
const late = [];
const slowOnly = (r, m) => !m.settled || (r.drawnMs !== undefined && m.drawnMs !== null && m.drawnMs > r.drawnMs);
await Promise.all(Array.from({ length: CONC }, async () => {
  while (queue.length) {
    const r = queue.shift();
    results[r.name] = await measure(r, READY_MS);
    if (slowOnly(r, results[r.name])) late.push(r);
  }
}));
for (const r of late) { console.log(`budgets: ${r.name} was slow (${results[r.name].settled ? `heading after ${results[r.name].drawnMs} ms` : "did not settle"}) — measured again`); results[r.name] = { ...(await measure(r, READY_MS * 2)), secondTry: true }; }
await browser.close();

const goals = conf.goals || {};
const KEYS = ["kb", "scriptKb", "cssKb", "fontKb", "dataKb", "requests", "cls", "clsPhone", "drawnMs"];
let fails = 0;
const lines = [];
const pad = (s, n) => String(s).padStart(n);
lines.push(`${"route".padEnd(16)} ${"kind".padEnd(9)} ${pad("KB", 7)} ${pad("script", 7)} ${pad("css", 5)} ${pad("font", 6)} ${pad("data", 7)} ${pad("req", 4)} ${pad("CLS", 6)} ${pad("phone", 6)} ${pad("drawn", 7)}  verdict`);
for (const r of routes) {
  const m = results[r.name]; const over = []; const goal = [];
  if (!m.settled) over.push(`did not settle within ${(m.secondTry ? 2 * READY_MS : READY_MS) / 1000} s`);
  if (m.errors.length) over.push(`error: ${m.errors[0]}`);
  for (const k of KEYS) if (r[k] !== undefined && m[k] !== null && m[k] > r[k]) over.push(`${k} ${m[k]} > ${r[k]}`);
  const g = goals[r.kind] || {};
  if (g.kb && m.kb > g.kb) goal.push(`goal ${g.kb} KB`);
  if (g.dataKb && m.dataKb > g.dataKb) goal.push(`data goal ${g.dataKb} KB`);
  if (g.requests && m.requests > g.requests) goal.push(`goal ${g.requests} requests`);
  if (goals.cls !== undefined && Math.max(m.cls, m.clsPhone ?? 0) > goals.cls) goal.push(`layout-shift goal ${goals.cls}`);
  m.over = over; m.goal = goal;
  if (over.length && !WRITE) fails++;
  lines.push(`${r.name.padEnd(16)} ${String(r.kind).padEnd(9)} ${pad(m.kb, 7)} ${pad(m.scriptKb, 7)} ${pad(m.cssKb, 5)} ${pad(m.fontKb, 6)} ${pad(m.dataKb, 7)} ${pad(m.requests, 4)} ${pad(m.cls, 6)} ${pad(m.clsPhone ?? "-", 6)} ${pad(m.drawnMs ?? "-", 7)}  ${over.length && !WRITE ? "FAIL " + over.join("; ") : "ok"}${goal.length ? `  (over the design goal: ${goal.join(", ")})` : ""}`);
}
const shell = results.home || Object.values(results)[0];
if (shell && goals.shell) lines.push(`\nshell (home): script ${shell.scriptKb} KB (goal ${goals.shell.scriptKb}), css ${shell.cssKb} KB (goal ${goals.shell.cssKb}), fonts ${shell.fontKb} KB (goal ${goals.shell.fontKb})`);
console.log(lines.join("\n"));

if (WRITE) {
  const up = (x) => Math.ceil(Math.max(x * 1.1, x + 5));        // + 10 %, and at least 5 KB (a small file may grow a little)
  for (const r of routes) {
    const m = results[r.name];
    const prev = conf.routes[r.name];
    if (!m.settled || m.errors.length) { console.log(`budgets: ${r.name} kept its earlier budget — the page did not settle or had an error`); continue; }
    conf.routes[r.name] = { route: prev.route, kind: prev.kind, kb: up(m.kb), scriptKb: up(m.scriptKb), cssKb: up(m.cssKb), fontKb: up(m.fontKb), dataKb: up(m.dataKb),
      requests: m.requests + Math.max(5, Math.ceil(m.requests * 0.2)), cls: Math.max(0.1, Math.ceil((m.cls + 0.05) * 100) / 100),
      ...(m.clsPhone !== null ? { clsPhone: Math.max(0.1, Math.ceil((m.clsPhone + 0.05) * 100) / 100) } : prev.clsPhone !== undefined ? { clsPhone: prev.clsPhone } : {}),
      drawnMs: Math.max(10000, Math.ceil(((m.drawnMs ?? 3000) * 3) / 1000) * 1000) };
  }
  conf.measured = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(FILE, JSON.stringify(conf, null, 1) + "\n");
  console.log(`\nbudgets: written to ${path.relative(ROOT, FILE)} (today's figures + margin)`);
}
fs.writeFileSync(path.join(OUT, "budgets-report.json"), JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 1));
console.log(`\n${routes.length - fails}/${routes.length} routes within budget → ${path.join(OUT, "budgets-report.json")}`);
process.exit(fails ? 1 : 0);
