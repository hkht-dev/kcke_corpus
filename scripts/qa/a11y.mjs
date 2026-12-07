#!/usr/bin/env node
/* Accessibility gate (audit finding A9b-30; tracker row 10.3), with a baseline that may only shrink.
 *
 *   node scripts/qa/a11y.mjs --base http://127.0.0.1:4780 [--themes dark,light,sepia] [--only verse,talks]
 *                            [--no-axe] [--no-keys] [--update] [--out DIR] [--concurrency 1]
 *
 * Two parts, on the tier-1 pages of scripts/qa/design_routes.cjs, each judged once drawn:
 *   axe      axe-core (WCAG 2.0/2.1/2.2 A and AA) in every theme given: violations per rule and page.
 *            axe-core is a dev dependency only (package.json devDependencies, never shipped with the site; the Lovable
 *            overlay does not take it): the script takes node_modules/axe-core/axe.min.js, or the file named by AXE_PATH;
 *            without either, this part is skipped and the run says so.
 *   keys     a Tab walk in the first theme (25 stops per page): a stop without a visible focus indicator (no outline,
 *            no ring) and a stop entirely covered (the header, the tab bar) are counted; on the home page the command
 *            palette is opened (Control+K) and focus must stay inside it for 15 Tabs and leave with Escape.
 * A page not drawn in 30 s is opened once more with 60 s; then it counts as not drawn (and is never baselined).
 * scripts/qa/a11y.baseline.json holds today's counts; a count above it fails (exit 1), a lower one is reported —
 * --update writes the new counts (after fixes, so that they can only go down); with --only / --themes it replaces
 * only the pages and themes it measured and keeps the rest. */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BASELINE = path.join(ROOT, "scripts/qa/a11y.baseline.json");
const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf(`--${n}`); return i > -1 ? (argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true) : d; };
const BASE = String(flag("base", "http://127.0.0.1:4780")).replace(/\/$/, "");
const THEMES = String(flag("themes", "dark,light,sepia")).split(",").filter(Boolean);
const ONLY = flag("only") ? String(flag("only")).split(",") : null;
const OUT = path.resolve(String(flag("out", path.join(process.env.TMPDIR || "/tmp", "vani-a11y"))));
const CONC = Math.max(1, Number(flag("concurrency", 1)));
const AXE = flag("no-axe") ? null : [process.env.AXE_PATH, path.join(ROOT, "node_modules/axe-core/axe.min.js")].find((p) => p && fs.existsSync(p)) || null;
const KEYS = !flag("no-keys");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const routes = require(path.join(ROOT, "scripts/qa/design_routes.cjs")).filter((r) => (ONLY ? ONLY.includes(r.name) || ONLY.includes(r.route) : r.tier === 1));

function drawn() {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const on = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  const main = document.querySelector("main");
  const h1 = [...document.querySelectorAll(main ? "main h1" : "h1")].some((h) => vis(h) && h.textContent.trim());
  const loading = [...document.querySelectorAll('[aria-busy="true"], .skeleton, .animate-spin')].some((el) => vis(el) && on(el) && !el.closest("button"));
  return h1 && !loading;
}
/** the focused element: does it show a focus indicator, and can it be seen at all? (runs in the page) */
function focusState() {
  const el = document.activeElement;
  if (!el || el === document.body) return { none: true };
  const s = getComputedStyle(el);
  const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none");
  // a child that draws the ring (e.g. a styled span inside a link)
  const childRing = [...el.querySelectorAll("*")].slice(0, 20).some((c) => { const cs = getComputedStyle(c); return (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== "none"); });
  const r = el.getBoundingClientRect();
  const pts = [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]].map(([x, y]) => [r.left + r.width * x, r.top + r.height * y]);
  const seen = pts.some(([x, y]) => { if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return false; const top = document.elementFromPoint(x, y); return !!top && (top === el || el.contains(top) || top.contains(el)); });
  const label = (el.getAttribute("aria-label") || el.textContent || el.tagName).replace(/\s+/g, " ").trim().slice(0, 50);
  return { tag: el.tagName.toLowerCase(), label, indicator: !!(ring || childRing), covered: r.width > 0 && r.height > 0 && !seen };
}

const { chromium } = require("playwright");
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const result = { axe: {}, keys: {}, palette: null };
async function open(route, theme, readyMs = 30000) {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { try { const k = "vani-prefs"; const cur = JSON.parse(localStorage.getItem(k) || "{}"); cur.state = { ...(cur.state || {}), theme: t }; cur.version = cur.version ?? 0; localStorage.setItem(k, JSON.stringify(cur)); } catch {} }, theme);
  const page = await ctx.newPage();
  await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
  const ok = await page.waitForFunction(drawn, null, { timeout: readyMs, polling: 250 }).then(() => true, () => false);
  await page.waitForTimeout(500);
  return { ctx, page, ok };
}
const jobs = [];
for (const r of routes) for (const theme of THEMES) jobs.push({ r, theme });
console.log(`a11y: ${routes.length} pages × ${THEMES.join(",")} against ${BASE}; axe ${AXE ? `from ${path.relative(ROOT, AXE) || AXE}` : "SKIPPED (no axe-core: install it as a devDependency or set AXE_PATH)"}; Tab walk ${KEYS ? "on" : "off"}`);
await Promise.all(Array.from({ length: CONC }, async () => {
  while (jobs.length) {
    const { r, theme } = jobs.shift();
    let { ctx, page, ok } = await open(r.route, theme);
    // not drawn in 30 s: once more with twice the time (a busy machine), then it counts as not drawn
    if (!ok) { await ctx.close(); ({ ctx, page, ok } = await open(r.route, theme, 60000)); }
    const key = `${r.name}|${theme}`;
    try {
      if (!ok) { result.axe[key] = { notDrawn: 1 }; console.log(`FAIL ${key} not drawn within 30 s, nor within 60 s on a second try`); continue; }
      if (AXE) {
        await page.addScriptTag({ path: AXE });
        const v = await page.evaluate(async (tags) => { const res = await window.axe.run(document, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations"] }); return res.violations.map((x) => [x.id, x.nodes.length, x.impact]); }, TAGS);
        result.axe[key] = Object.fromEntries(v.map(([id, n]) => [id, n]));
        console.log(`axe  ${key.padEnd(28)} ${v.length ? v.map(([id, n, imp]) => `${id}×${n} (${imp})`).join(", ") : "no violations"}`);
      }
      if (KEYS && theme === THEMES[0]) {
        const stops = [];
        for (let i = 0; i < 25; i++) { await page.keyboard.press("Tab"); stops.push(await page.evaluate(focusState)); }
        const noInd = stops.filter((s) => !s.none && !s.indicator), covered = stops.filter((s) => !s.none && s.covered);
        result.keys[r.name] = { noIndicator: noInd.length, covered: covered.length };
        console.log(`keys ${r.name.padEnd(28)} ${noInd.length} stop(s) without a focus indicator${noInd.length ? ` (${noInd.slice(0, 3).map((s) => `${s.tag} "${s.label}"`).join(", ")})` : ""}; ${covered.length} entirely covered${covered.length ? ` (${covered.slice(0, 3).map((s) => `${s.tag} "${s.label}"`).join(", ")})` : ""}`);
      }
    } catch (e) { result.axe[key] = { ...(result.axe[key] || {}), error: 1 }; console.log(`FAIL ${key} ${String(e.message || e).slice(0, 160)}`); }
    finally { await ctx.close(); }
  }
}));
// the command palette keeps focus while open
if (KEYS && (!ONLY || ONLY.includes("home"))) {
  const { ctx, page, ok } = await open("/", THEMES[0]);
  let escaped = 0, opened = false, closed = false;
  if (ok) {
    await page.keyboard.press("Control+k");
    opened = await page.waitForSelector('[role="dialog"]', { timeout: 5000 }).then(() => true, () => false);
    if (opened) {
      for (let i = 0; i < 15; i++) { await page.keyboard.press("Tab"); if (!(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]')))) escaped++; }
      await page.keyboard.press("Escape");
      closed = await page.waitForSelector('[role="dialog"]', { state: "detached", timeout: 5000 }).then(() => true, () => false);
    }
  }
  result.palette = { opened, escaped, closed };
  console.log(`keys command palette: ${opened ? `opened; focus left it on ${escaped} of 15 Tabs; Escape ${closed ? "closed it" : "did NOT close it"}` : "did not open with Control+K"}`);
  await ctx.close();
}
await browser.close();

/* ---------------------------------------------------------------- against the baseline */
const counts = {};
for (const [key, rules] of Object.entries(result.axe)) for (const [rule, n] of Object.entries(rules)) counts[`axe ${key} ${rule}`] = n;
for (const [name, k] of Object.entries(result.keys)) { counts[`keys ${name} noIndicator`] = k.noIndicator; counts[`keys ${name} covered`] = k.covered; }
if (result.palette) { counts["palette not opened"] = result.palette.opened ? 0 : 1; counts["palette focus escaped"] = result.palette.escaped; counts["palette Escape failed"] = result.palette.opened && !result.palette.closed ? 1 : 0; }
fs.writeFileSync(path.join(OUT, "a11y-report.json"), JSON.stringify({ base: BASE, at: new Date().toISOString(), axe: AXE ? "on" : "skipped", result, counts }, null, 1));
const broken = Object.entries(result.axe).filter(([, v]) => v.notDrawn || v.error).map(([k]) => k);
if (flag("update") && broken.length) { console.log(`a11y: baseline NOT written — not measured: ${broken.join(", ")} (a page that was not drawn is never part of the baseline)`); process.exit(1); }
if (flag("update")) {
  let prev = {}; try { prev = JSON.parse(fs.readFileSync(BASELINE, "utf8")).counts || {}; } catch { /* first */ }
  // keep what this run did not measure: the axe part when axe was skipped, the pages and themes left out by --only /
  // --themes (so that a few pages can be measured again and merged)
  const measuredNow = [...(AXE ? Object.keys(result.axe).map((k) => `axe ${k} `) : []), ...Object.keys(result.keys).map((n) => `keys ${n} `), ...(result.palette ? ["palette "] : [])];
  const keep = Object.fromEntries(Object.entries(prev).filter(([k]) => !measuredNow.some((m) => k.startsWith(m))));
  fs.writeFileSync(BASELINE, JSON.stringify({ note: "counts of scripts/qa/a11y.mjs (axe-core violations per page, theme and rule; Tab-walk stops without a focus indicator or covered; the command palette); may only go down", at: new Date().toISOString().slice(0, 10), counts: Object.fromEntries(Object.entries({ ...keep, ...counts }).sort()) }, null, 1) + "\n");
  console.log(`a11y: baseline written (${Object.keys(counts).length} counts)`);
  process.exit(0);
}
let base = {}; try { base = JSON.parse(fs.readFileSync(BASELINE, "utf8")).counts || {}; } catch { console.log("a11y: no baseline yet — run with --update once"); process.exit(2); }
const worse = Object.entries(counts).filter(([k, n]) => n > (base[k] ?? 0)).map(([k, n]) => `${k}: ${base[k] ?? 0} → ${n}`);
// lower counts, among the parts measured in this run (a rule that is gone counts 0)
const measured = [...(AXE ? Object.keys(result.axe).map((k) => `axe ${k} `) : []), ...Object.keys(result.keys).map((n) => `keys ${n} `), ...(result.palette ? ["palette "] : [])];
const better = Object.entries(base).filter(([k, n]) => measured.some((m) => k.startsWith(m)) && (counts[k] ?? 0) < n).map(([k, n]) => `${k}: ${n} → ${counts[k] ?? 0}`);
if (better.length) console.log(`  fewer than the baseline (run --update to keep it so): ${better.length}\n${better.slice(0, 15).map((s) => "    " + s).join("\n")}`);
if (worse.length) { console.log(`FAIL more than the baseline in ${worse.length} place(s):\n${worse.slice(0, 40).map((s) => "    " + s).join("\n")}`); process.exit(1); }
console.log(`a11y: nothing above the baseline${AXE ? "" : " (axe-core part skipped)"}`);
