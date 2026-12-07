#!/usr/bin/env node
/* The links the app DRAWS lead somewhere (audit A10a-02; release stage "rendered links", scripts/release/release.sh).
 *
 *   node scripts/qa/crawl_links.mjs --base http://127.0.0.1:4173 [--out DIR] [--per 2] [--concurrency 2]
 *                                   [--ready-ms 30000] [--src DIR] [--data DIR] [--only /a,/b]
 *
 * scripts/qa/links.py checks every reference inside the DATA; this checks what a reader can click. It
 *   1. opens every address of the page test (scripts/qa/smoke.mjs --list: one or more per route pattern of the app)
 *      and reads every in-app link on it once it has settled (a[href] of this site; the shell's menus are closed, so
 *      their entries are not read — they are fixed lists in code);
 *   2. checks EVERY distinct link target against the route patterns of the app (the patterns smoke.mjs reads from
 *      the route tables; the catch-all "*" does not count): a target no route takes is a dead link;
 *   3. a target that is a data file (/corpus/, /index/, /kg/, /data/, /pagefind/, or a path with a file extension) is
 *      requested: it must answer 200;
 *   4. opens a sample of the targets — per route pattern the first, the middle and the last (--per, spread over the
 *      sorted targets), and per pattern and kind of #anchor (digits removed: #S04 and #S12 are one kind) the same —
 *      and requires the page itself: not the not-found screen (which every page shows for an id it does not know),
 *      not the error screen, a heading, no failed request; and for a #anchor, an element with that id or name — or,
 *      for the places a page resolves itself (a chapter's passage #S04, a letter's paragraph #b2), that it scrolled
 *      there or marks it. The page test's addresses for unknown ids and the address that does not exist are not read.
 * Exit 0 = nothing dead, 1 = a dead link (each printed with the page it was found on), 2 = could not run. The last
 * line is the summary. <out>/report.json holds every target and what was found (default $TMPDIR/vani-crawl).
 * Needs Playwright (preinstalled in the build environment; not a dependency of the site). */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) continue;
  const k = a.slice(2), v = argv[i + 1];
  if (v === undefined || v.startsWith("--")) args[k] = true; else { args[k] = v; i++; }
}
const bail = (msg) => { console.log(`COULD NOT RUN — crawl: ${msg}`); process.exit(2); };
if (args.help) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0]); process.exit(0); }
const BASE = String(args.base || "http://127.0.0.1:4173").replace(/\/$/, "");
const OUT = path.resolve(String(args.out || path.join(os.tmpdir(), "vani-crawl")));
const PER = Math.max(1, Number(args.per || 2));
const CONC = Math.max(1, Number(args.concurrency || 2));
const READY_MS = Number(args["ready-ms"] || 30000);
const ONLY = args.only ? String(args.only).split(",").filter(Boolean) : null;

/* ---------------------------------------------------------------- the addresses and the route patterns */
let listing;
try {
  const extra = [];
  if (args.src) extra.push("--src", String(args.src));
  if (args.data) extra.push("--data", String(args.data));
  listing = execFileSync(process.execPath, [path.join(HERE, "smoke.mjs"), "--list", ...extra], { encoding: "utf8", maxBuffer: 1 << 24 });
} catch (e) { bail(`smoke.mjs --list failed: ${String(e.message || e).split("\n")[0]}`); }
const START = [], PATTERNS = new Set();
for (const line of listing.split("\n")) {
  if (!line.startsWith("/")) continue;
  const cols = line.trim().split(/\s+/);
  const route = cols[0], pattern = cols[cols.length - 1];
  const expect = cols.length >= 4 ? cols[2] : "page";
  if (pattern.startsWith("/")) PATTERNS.add(pattern);
  if (!ONLY || ONLY.some((p) => route.startsWith(p))) START.push({ route, expect });
}
if (!START.length) bail("no address to start from (smoke.mjs --list)");
if (PATTERNS.size < 10) bail(`only ${PATTERNS.size} route patterns read from smoke.mjs --list`);
const compiled = [...PATTERNS].map((p) => ({ p, stat: !/[:*]/.test(p), re: new RegExp("^" + p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\/\*$/, "/.+").replace(/:[A-Za-z]+/g, "[^/]+") + "/?$") }));
const patternOf = (pathname) => (compiled.find((c) => c.stat && c.re.test(pathname)) || compiled.find((c) => c.re.test(pathname)) || {}).p || null;
const FILE_RE = /^\/(corpus|index|kg|data|pagefind|assets|fonts|icons)\/|\.[a-z0-9]{2,5}$/i;

/* ---------------------------------------------------------------- the browser */
let chromium;
try { ({ chromium } = require("playwright")); } catch { bail("Playwright is not installed"); }
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch().catch((e) => bail(`the browser did not start: ${e.message}`));
const t00 = Date.now();

function look() {
  const vis = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const cs = getComputedStyle(el); return cs.visibility !== "hidden" && cs.display !== "none"; };
  const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth; };
  const main = document.querySelector("main");
  const h1 = [...document.querySelectorAll(main ? "main h1" : "h1")].find((h) => vis(h) && h.textContent.trim());
  const title = document.title;
  const notFound = !!document.querySelector('[data-page="not-found"]') || /^Page not found\b/.test(title);
  const error = !!document.querySelector('[data-page="error"], [data-error], [data-updating]') || /^(Something went wrong|The site was updated|You are offline|Updating…)/.test(title);
  const loading = [...document.querySelectorAll('[aria-busy="true"], .skeleton, .animate-spin, [data-loading]')].filter((el) => vis(el) && onScreen(el) && !el.closest("button")).length;
  const text = (main || document.body).innerText || "";
  let hash = 0; for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return { h1: h1 ? h1.textContent.replace(/\s+/g, " ").trim().slice(0, 90) : null, notFound, error, loading, hash };
}
function links() {
  const out = [];
  for (const a of document.querySelectorAll("a[href]")) {
    const raw = a.getAttribute("href");
    if (!raw || /^(mailto:|tel:|javascript:)/i.test(raw)) continue;
    let u; try { u = new URL(raw, location.href); } catch { continue; }
    if (u.origin !== location.origin) continue;
    if (a.hasAttribute("download")) { out.push({ href: u.pathname + u.search, text: "(download)" }); continue; }
    out.push({ href: u.pathname + u.search + u.hash, text: (a.textContent || a.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 50) });
  }
  return out;
}

async function visit(url, { collect = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const r = { url, failed: [], pageErrors: [] };
  let open = 0;
  page.on("request", () => { open++; });
  page.on("requestfinished", () => { open--; });
  page.on("requestfailed", () => { open--; });
  page.on("pageerror", (e) => r.pageErrors.push(String(e.message || e).slice(0, 200)));
  page.on("response", (res) => { if (res.status() >= 400 && !/favicon|\.pf_meta/.test(res.url())) r.failed.push(`${res.status()} ${res.url().replace(BASE, "")}`.slice(0, 160)); });
  const t0 = Date.now();
  let s = null;
  try {
    await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 60000 });
    let still = 0, prev = null;
    for (;;) {
      s = await page.evaluate(look).catch(() => s);
      const drawn = s && (s.notFound || s.error || s.h1);
      if (drawn && !s.loading && open <= 0 && prev && prev.hash === s.hash) still++; else still = 0;
      if (still >= 3 || (s && s.error)) break;
      if (Date.now() - t0 > READY_MS) { r.timedOut = true; break; }
      prev = s;
      await page.waitForTimeout(250);
    }
    const hash = new URL(BASE + url).hash;
    if (hash.length > 1) {
      const id = decodeURIComponent(hash.slice(1));
      // the page may draw the anchored part a moment after the rest (it scrolls to it): look for up to 5 s
      const until = Date.now() + 5000;
      for (;;) {
        // an element with that id or name; or a place the page itself resolves (a chapter's passage #S04, a letter's
        // paragraph #b2 / #ps): then it has scrolled there or marks it ("Marked below …"); #S01/#S1 is the very top
        r.anchor = await page.evaluate((x) => !!(document.getElementById(x) || document.getElementsByName(x).length)
          || window.scrollY > 40 || /^S0*1$/.test(x) || /Marked below/.test(document.body.innerText), id).catch(() => false);
        if (r.anchor || Date.now() > until) break;
        await page.waitForTimeout(250);
      }
    }
    if (collect) r.links = await page.evaluate(links).catch(() => []);
  } catch (e) { r.pageErrors.push("NAVIGATION: " + String(e.message || e).slice(0, 160)); }
  r.ms = Date.now() - t0;
  Object.assign(r, s ? { h1: s.h1, notFound: s.notFound, errorScreen: s.error } : {});
  await ctx.close();
  return r;
}
async function pool(items, fn) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(CONC, items.length) }, async () => { while (next < items.length) { const it = items[next++]; await fn(it); } }));
}

/* ---------------------------------------------------------------- 1. read the links of every address */
const targets = new Map();   // href → { href, from: [route…], text }
const startProblems = [];
await pool(START, async (s) => {
  if (s.expect !== "page") return;   // not-found / unknown-id addresses: nothing to follow
  const r = await visit(s.route, { collect: true });
  if (!r.links) { startProblems.push(`${s.route}: the page could not be read (${r.pageErrors[0] || "no links"})`); return; }
  for (const l of r.links) {
    const t = targets.get(l.href) || { href: l.href, from: [], text: l.text };
    if (t.from.length < 3 && !t.from.includes(s.route)) t.from.push(s.route);
    targets.set(l.href, t);
  }
});
console.log(`crawl: ${START.length} addresses read, ${targets.size} distinct link targets (${Math.round((Date.now() - t00) / 1000)} s)`);

/* ---------------------------------------------------------------- 2. every target has a route; 3. files answer */
const dead = [];
const pages = [], files = [];
for (const t of targets.values()) {
  const u = new URL(BASE + t.href);
  if (FILE_RE.test(u.pathname)) { files.push(t); continue; }
  t.pattern = patternOf(u.pathname);
  if (!t.pattern) { dead.push({ ...t, why: "no route of the app takes this address" }); continue; }
  pages.push(t);
}
await pool(files, async (t) => {
  try {
    const res = await fetch(BASE + new URL(BASE + t.href).pathname, { method: "GET" });
    t.status = res.status; await res.arrayBuffer().catch(() => null);
    if (res.status !== 200) dead.push({ ...t, why: `the file answers ${res.status}` });
  } catch (e) { dead.push({ ...t, why: `the file could not be fetched: ${e.message}` }); }
});

/* ---------------------------------------------------------------- 4. open a sample */
const groups = new Map();
for (const t of pages) {
  const u = new URL(BASE + t.href);
  const key = t.pattern + (u.hash ? " #" + u.hash.slice(1).replace(/[0-9]+/g, "") : "");
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(t);
}
const sample = [];
for (const [key, list] of groups) {
  list.sort((a, b) => a.href.localeCompare(b.href));
  const picks = new Set();
  for (let i = 0; i < Math.min(PER + (PER > 1 ? 1 : 0), list.length); i++) picks.add(Math.round((i * (list.length - 1)) / Math.max(1, PER)));
  for (const i of picks) if (list[i]) sample.push({ ...list[i], group: key });
}
const opened = [];
await pool(sample, async (t) => {
  const r = await visit(t.href);
  const why = [];
  if (r.pageErrors.length) why.push(`uncaught error: ${r.pageErrors[0]}`);
  if (r.notFound) why.push("the not-found screen is shown");
  if (r.errorScreen) why.push("the error screen is shown");
  if (!r.notFound && !r.errorScreen && !r.h1) why.push(r.timedOut ? `no heading after ${Math.round(READY_MS / 1000)} s` : "no heading");
  if (r.failed.length) why.push(`failed request: ${r.failed.slice(0, 2).join(" | ")}`);
  if (r.anchor === false) why.push(`no element with the id or name ${decodeURIComponent(new URL(BASE + t.href).hash)}`);
  opened.push({ href: t.href, group: t.group, from: t.from, ms: r.ms, h1: r.h1, ok: !why.length, why });
  if (why.length) dead.push({ ...t, why: why.join("; ") });
});
await browser.close();

for (const d of dead) console.log(`DEAD ${d.href}  ${d.why}  (on ${d.from.join(", ")}${d.text ? `; link "${d.text}"` : ""})`);
for (const p of startProblems) console.log(`FAIL ${p}`);
const secs = Math.round((Date.now() - t00) / 1000);
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ base: BASE, at: new Date().toISOString(), seconds: secs, addresses: START.length,
  patterns: PATTERNS.size, targets: targets.size, files: files.length, groups: groups.size, opened, dead, startProblems,
  byPattern: Object.fromEntries([...groups].map(([k, v]) => [k, v.length])) }, null, 1));
const bad = dead.length + startProblems.length;
const summary = `${START.length} pages read, ${targets.size.toLocaleString("en")} distinct link targets: every one checked against the ${PATTERNS.size} route patterns, ${files.length} file links requested, ${opened.length} pages opened (${groups.size} kinds of target × up to ${PER + (PER > 1 ? 1 : 0)}, #anchors included) — ${bad ? `${bad} dead` : "none dead"} (${secs} s)`;
console.log(`\n${bad ? "FAIL" : "PASS"} — crawl: ${summary} → ${path.join(OUT, "report.json")}`);
process.exit(bad ? 1 : 0);
