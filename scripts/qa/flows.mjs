#!/usr/bin/env node
/* Behaviour tests: uses each feature the way a reader would, in a real browser, against a production build, and
 * reports pass / fail per row of docs/FEATURE_TRACKER.md. The smoke test (smoke.mjs) checks that every address
 * renders; this suite checks that things WORK: a layer switches off and stays off, ⌘K jumps to a verse, the time lens
 * narrows the talks list, a bookmark survives a reload, a highlight can be found again, the coverage page shows the
 * numbers of the coverage tables. Run `node scripts/qa/flows.mjs --help` for the options. */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadIds } from "./flows/ids.mjs";
import { FlowError, SkipFlow, sleep } from "./flows/lib.mjs";
import reading from "./flows/reading.mjs";
import connections from "./flows/connections.mjs";
import timeplace from "./flows/timeplace.mjs";
import language from "./flows/language.mjs";
import discover from "./flows/discover.mjs";
import explore from "./flows/explore.mjs";
import me from "./flows/me.mjs";
import trust from "./flows/trust.mjs";
import lists from "./flows/lists.mjs";
import songs from "./flows/songs.mjs";
import knowledge from "./flows/knowledge.mjs";
import coverage from "./flows/coverage.mjs";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FLOWS = [...reading, ...connections, ...timeplace, ...language, ...discover, ...explore, ...me, ...trust, ...lists, ...songs, ...knowledge, ...coverage];
// Flow files named scripts/qa/flows/audit-<package>.mjs are picked up by their name, so that several builders can add
// tests at the same time without editing the list above (the audit build, docs/audit/fix/). A file that cannot be
// loaded becomes a failing flow: a broken test file must never pass unnoticed.
for (const name of fs.readdirSync(path.join(ROOT, "scripts/qa/flows")).filter((n) => /^audit-[\w-]+\.mjs$/.test(n)).sort()) {
  try {
    const mod = await import(pathToFileURL(path.join(ROOT, "scripts/qa/flows", name)).href);
    if (!Array.isArray(mod.default)) throw new Error("its default export is not a list of flows");
    FLOWS.push(...mod.default);
  } catch (e) {
    FLOWS.push({ id: `load-${name.replace(/\.mjs$/, "")}`, rows: [], title: `the flow file ${name} loads`,
      async run() { throw new FlowError(`scripts/qa/flows/${name} could not be loaded: ${String(e && e.message || e).split("\n")[0]}`); } });
  }
}

const HELP = `Behaviour tests of Vāṇī Atlas — each feature used as a reader would, pass / fail per feature-tracker row.

  node scripts/qa/flows.mjs [--base URL | --dist DIR [--port N]] [options]
  npm run test:flows -- [options]

Where the site comes from (one of):
  --base URL        a running QA server, e.g. http://127.0.0.1:4825 (scripts/qa/serve.mjs serving a production build)
  --dist DIR        a production build: the suite starts scripts/qa/serve.mjs on --port for itself and stops it
                    afterwards (default when --base is not given: <repo>/dist). Build it with
                    BUILD_COPY_PUBLIC=0 PRERENDER=0 npx vite build --outDir DIR --emptyOutDir
  --port N          port of that server (default 4825)

Options:
  --only LIST       comma-separated: flow ids ("1.3-jump"), tracker rows ("8.4"), sections ("8") or words ("lens")
  --out DIR         where report.json, summary.txt and the screenshots of failures go
                    (default: $TMPDIR/vani-flows, never inside the repository unless you ask)
  --mobile          run on a phone-sized screen (375 × 760, touch); flows that need a keyboard or a mouse are skipped
  --concurrency N   flows run side by side (default 3)
  --retries N       a failed flow is run again N times in a fresh browser context; passing on a retry is reported
                    as "flaky" (default 1)
  --timeout S       seconds one flow may take before it fails (default 60)
  --list            list the flows and the tracker rows they cover, and exit
  --help            this text

Ids (verses, talks, letters, people, days, songs, concepts) are taken from public/index and public/kg, never written
into the flows. Exit code: 0 all flows passed (skips allowed), 1 a flow failed, 2 the suite could not run.`;

/* ---------------------------------------------------------------- arguments */
const BOOL = new Set(["mobile", "list", "help"]);
const VALUE = new Set(["base", "dist", "port", "only", "out", "concurrency", "retries", "timeout"]);
const args = {};
{
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h") { args.help = true; continue; }
    if (!a.startsWith("--")) bail(`unexpected argument "${a}" (see --help)`);
    const [k, inline] = a.slice(2).split(/=(.*)/s);
    if (BOOL.has(k)) { args[k] = true; continue; }
    if (!VALUE.has(k)) bail(`unknown option --${k} (see --help)`);
    const v = inline ?? argv[++i];
    if (v == null || v.startsWith("--")) bail(`--${k} needs a value (see --help)`);
    args[k] = v;
  }
}
function bail(msg) { console.error(`flows: ${msg}`); process.exit(2); }
if (args.help) { console.log(HELP); process.exit(0); }

const MOBILE = !!args.mobile;
const CONC = Math.max(1, Number(args.concurrency ?? 3) || 3);
const RETRIES = Math.max(0, Number(args.retries ?? 1));
const TIMEOUT = Math.max(10, Number(args.timeout ?? 60)) * 1000;
const PORT = Number(args.port ?? 4825);
const OUT = path.resolve(args.out ?? path.join(process.env.TMPDIR || "/tmp", "vani-flows"));

/* ---------------------------------------------------------------- choosing flows */
{
  const seen = new Set();
  for (const f of FLOWS) { if (seen.has(f.id)) bail(`two flows share the id ${f.id}`); seen.add(f.id); }
}
const tokens = args.only ? String(args.only).split(",").map((s) => s.trim()).filter(Boolean) : null;
const picks = (f, tok) => f.id === tok || f.id.startsWith(`${tok}-`) || f.rows.includes(tok)
  || (/^\d+$/.test(tok) && f.rows.some((r) => r.split(".")[0] === tok)) || (/[a-z]/i.test(tok) && f.id.includes(tok.toLowerCase()));
const selected = tokens ? FLOWS.filter((f) => tokens.some((t) => picks(f, t))) : FLOWS;
if (args.list) {
  for (const f of FLOWS) console.log(`${f.id.padEnd(22)} ${f.rows.join(", ").padEnd(12)} ${f.title}${f.desktop ? "  (desktop)" : ""}`);
  console.log(`\n${FLOWS.length} flows covering ${new Set(FLOWS.flatMap((f) => f.rows)).size} tracker rows`);
  process.exit(0);
}
if (!selected.length) bail(`--only ${args.only} matches no flow (see --list)`);

/* ---------------------------------------------------------------- the site */
const get = (url, ms = 4000) => new Promise((resolve) => {
  const req = http.get(url, (res) => { res.resume(); resolve(res.statusCode); });
  req.setTimeout(ms, () => { req.destroy(); resolve(0); });
  req.on("error", () => resolve(0));
});
let server = null;
let BASE = args.base ? String(args.base).replace(/\/$/, "") : null;
if (!BASE) {
  const dist = path.resolve(args.dist ?? path.join(ROOT, "dist"));
  if (!fs.existsSync(path.join(dist, "index.html"))) bail(`no production build in ${dist} — build one (see --help) or pass --base`);
  BASE = `http://127.0.0.1:${PORT}`;
  if (await get(`${BASE}/`) !== 0) bail(`port ${PORT} is already in use — pass --port, or --base to test the server that is there`);
  server = spawn(process.execPath, [path.join(ROOT, "scripts/qa/serve.mjs"), "--dist", dist, "--port", String(PORT)], { stdio: ["ignore", "ignore", "pipe"] });
  let err = ""; server.stderr.on("data", (d) => { err += d; });
  const stop = () => { try { server?.kill(); } catch { /* gone */ } };
  process.on("exit", stop);
  for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { stop(); process.exit(2); });
  const t0 = Date.now();
  while (await get(`${BASE}/`) !== 200) {
    if (server.exitCode != null) bail(`the QA server stopped: ${err.trim().slice(0, 300)}`);
    if (Date.now() - t0 > 20_000) bail("the QA server did not answer within 20 s");
    await sleep(200);
  }
}
if (await get(`${BASE}/`) !== 200) bail(`${BASE}/ does not answer`);
if (await get(`${BASE}/index/lectures.json`) !== 200) bail(`${BASE} does not serve /index/lectures.json — a locked site cannot be tested; serve a QA build (scripts/qa/serve.mjs)`);

let commit = null;
try { commit = execFileSync("git", ["-C", ROOT, "rev-parse", "--short", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { /* not a checkout */ }
const IDS = loadIds(ROOT);

/* ---------------------------------------------------------------- running */
const { chromium } = require("playwright");
fs.mkdirSync(path.join(OUT, "shots"), { recursive: true });
for (const f of fs.readdirSync(path.join(OUT, "shots"))) if (f.endsWith(".png")) fs.rmSync(path.join(OUT, "shots", f));
const browser = await chromium.launch();
const VIEW = MOBILE ? { width: 375, height: 760 } : { width: 1360, height: 900 };
/* noise that says nothing about the feature under test */
const IGNORE_CONSOLE = [/ResizeObserver loop/i, /Download the React DevTools/i, /\[vite\]/i];
const IGNORE_FAILED = [/favicon/, /\/pagefind\/.*\.pf_meta/];
const IDX_CACHE = new Map();
const readIndex = (rel) => {
  if (!IDX_CACHE.has(rel)) { let v = null; try { v = JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8")); } catch { /* absent */ } IDX_CACHE.set(rel, v); }
  return IDX_CACHE.get(rel);
};

async function attempt(flow, n) {
  const ctx = await browser.newContext({
    viewport: VIEW, deviceScaleFactor: 1, isMobile: MOBILE, hasTouch: MOBILE, reducedMotion: "reduce",
    serviceWorkers: "block", timezoneId: "UTC", locale: "en-US", baseURL: BASE, permissions: flow.permissions ?? [],
  });
  ctx.setDefaultTimeout(10_000);
  ctx.setDefaultNavigationTimeout(30_000);
  const page = await ctx.newPage();
  const rec = { steps: [], warnings: [], metrics: {}, consoleErrors: [], pageErrors: [], failedRequests: [] };
  const allow = [...IGNORE_CONSOLE, ...(flow.allowConsole ?? [])];
  const watch = (p) => {
    p.on("console", (m) => { if (m.type() === "error" && !allow.some((re) => re.test(m.text()))) rec.consoleErrors.push(m.text().slice(0, 300)); });
    p.on("pageerror", (e) => { const s = String(e?.message ?? e); if (!allow.some((re) => re.test(s))) rec.pageErrors.push(s.slice(0, 300)); });
    p.on("response", (r) => { if (r.status() >= 400 && !IGNORE_FAILED.some((re) => re.test(r.url()))) rec.failedRequests.push(`${r.status()} ${r.url().replace(BASE, "")}`.slice(0, 200)); });
  };
  watch(page);
  ctx.on("page", (p) => { if (p !== page) watch(p); });
  const t = {
    page, ctx, base: BASE, ids: IDS, mobile: MOBILE, attempt: n,
    /** what the reader does, in order — shown with a failure as the steps to reproduce it */
    step: (s) => { rec.steps.push(s); },
    warn: (s) => { rec.warnings.push(s); },
    metric: (k, v) => { rec.metrics[k] = v; },
    need: (key, why) => { const v = IDS[key]; if (v == null || (Array.isArray(v) && !v.length)) throw new SkipFlow(why ?? `the index has no suitable ${key}`); return v; },
    index: readIndex,
    /** open an address and wait until the app has drawn it (an <h1>, or `wait`) */
    go: async (route, { wait = "main h1", state = "visible", timeout = 20_000 } = {}) => {
      rec.steps.push(`open ${route}`);
      await page.goto(route, { waitUntil: "domcontentloaded" });
      if (wait) await page.locator(wait).first().waitFor({ state, timeout });
    },
    expect: (ok, expected, actual, file) => { if (!ok) throw new FlowError(`expected ${expected}; got ${actual}`, { expected, actual: String(actual), file }); },
  };
  const t0 = Date.now();
  let status = "pass", error = null, timer;
  try {
    await Promise.race([
      flow.run(t),
      new Promise((_, rej) => { timer = setTimeout(() => rej(new FlowError(`did not finish within ${TIMEOUT / 1000} s`)), TIMEOUT); }),
    ]);
    if (rec.pageErrors.length && !flow.tolerateErrors) throw new FlowError(`the page threw: ${rec.pageErrors[0]}`, { expected: "no uncaught error", actual: rec.pageErrors[0] });
  } catch (e) {
    if (e instanceof SkipFlow) { status = "skip"; error = { message: e.message }; }
    else {
      status = "fail";
      const msg = String(e?.message ?? e).split("\n")[0].slice(0, 400);
      error = { message: msg, url: page.url().replace(BASE, ""), ...(e instanceof FlowError && e.detail && typeof e.detail === "object" ? e.detail : e?.detail ? { detail: String(e.detail).slice(0, 300) } : {}) };
      if (!(e instanceof FlowError)) {
        error.kind = e?.name ?? "Error";
        // Playwright's call log names the element it was waiting for: the most useful line of a timeout
        const w = String(e?.message ?? "").match(/waiting for (.+)/);
        if (w) error.waitingFor = w[1].replace(/\u001b\[[0-9;]*m/g, "").trim().slice(0, 300);
      }
      const shot = path.join(OUT, "shots", `${flow.id}${n ? `.try${n + 1}` : ""}.png`);
      try { await page.screenshot({ path: shot, timeout: 5000 }); error.screenshot = shot; } catch { /* page gone */ }
    }
  } finally { clearTimeout(timer); }
  await ctx.close().catch(() => {});
  return { status, ms: Date.now() - t0, error, ...rec, failedRequests: [...new Set(rec.failedRequests)].slice(0, 12), consoleErrors: [...new Set(rec.consoleErrors)].slice(0, 12) };
}

const results = [];
async function runFlow(flow) {
  const base = { id: flow.id, rows: flow.rows, title: flow.title };
  if (MOBILE && flow.desktop) { results.push({ ...base, status: "skip", ms: 0, attempts: 0, error: { message: "needs a keyboard or a mouse (desktop only)" } }); print(results.at(-1)); return; }
  const tries = [];
  for (let n = 0; n <= RETRIES; n++) {
    const r = await attempt(flow, n);
    tries.push(r);
    if (r.status !== "fail") break;
  }
  const last = tries.at(-1);
  const status = last.status === "pass" && tries.length > 1 ? "flaky" : last.status;
  const r = { ...base, status, attempts: tries.length, ...last };
  if (status === "flaky") r.earlier = tries.slice(0, -1).map((x) => ({ error: x.error, steps: x.steps }));
  results.push(r);
  print(r);
}
const T0 = Date.now();
const mark = { pass: "pass ", flaky: "FLAKY", fail: "FAIL ", skip: "skip " };
function print(r) {
  const why = r.status === "fail" || r.status === "skip" ? `  ${r.error?.message ?? ""}` : r.status === "flaky" ? `  (failed first: ${r.earlier?.[0]?.error?.message ?? ""})` : "";
  console.log(`${mark[r.status]} ${String(Math.round(r.ms / 100) / 10).padStart(5)}s  ${r.id.padEnd(22)} ${r.rows.join(",").padEnd(10)}${why.slice(0, 260)}`);
}
console.log(`${selected.length} flows against ${BASE}${MOBILE ? " (phone screen)" : ""}, ${CONC} at a time${commit ? `, repository at ${commit}` : ""}\n`);
let next = 0;
await Promise.all(Array.from({ length: Math.min(CONC, selected.length) }, async () => { while (next < selected.length) await runFlow(selected[next++]); }));
await browser.close();
const ms = Date.now() - T0;

/* ---------------------------------------------------------------- report */
const order = new Map(FLOWS.map((f, i) => [f.id, i]));
results.sort((a, b) => order.get(a.id) - order.get(b.id));
const count = (s) => results.filter((r) => r.status === s).length;
const rows = {};
for (const r of results) for (const row of r.rows) {
  const prev = rows[row];
  const rank = { fail: 3, flaky: 2, pass: 1, skip: 0 };
  if (!prev || rank[r.status] > rank[prev]) rows[row] = r.status;
}
const rowOrder = (a, b) => { const [x, y] = [a.split(".").map(Number), b.split(".").map(Number)]; return x[0] - y[0] || x[1] - y[1]; };
const report = {
  base: BASE, commit, mobile: MOBILE, startedAt: new Date(T0).toISOString(), ms,
  totals: { flows: results.length, pass: count("pass"), flaky: count("flaky"), fail: count("fail"), skip: count("skip") },
  rows: Object.fromEntries(Object.entries(rows).sort((a, b) => rowOrder(a[0], b[0]))),
  flows: results,
};
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
const mmss = (x) => `${Math.floor(x / 60000)}m ${String(Math.round((x % 60000) / 1000)).padStart(2, "0")}s`;
const lines = [
  `Vāṇī Atlas behaviour tests — ${new Date(T0).toISOString().slice(0, 16).replace("T", " ")} UTC — ${BASE}${commit ? ` — repository ${commit}` : ""}${MOBILE ? " — phone screen" : ""}`,
  `${report.totals.pass + report.totals.flaky}/${results.length - report.totals.skip} flows passed, ${report.totals.fail} failed, ${report.totals.flaky} flaky, ${report.totals.skip} skipped, in ${mmss(ms)}`,
  "",
  "Tracker rows: " + Object.entries(report.rows).map(([k, v]) => `${k} ${v}`).join(" · "),
  "",
  ...results.map((r) => `${mark[r.status]} ${r.id.padEnd(22)} ${r.rows.join(",").padEnd(10)} ${r.title}`),
];
const bad = results.filter((r) => r.status === "fail");
if (bad.length) {
  lines.push("", "Failures:");
  for (const r of bad) {
    lines.push(``, `${r.id} (${r.rows.join(", ")}) — ${r.title}`, `  ${r.error?.message}`, `  at ${r.error?.url ?? "?"}`);
    if (r.error?.waitingFor) lines.push(`  waiting for: ${r.error.waitingFor}`);
    lines.push(`  steps: ${r.steps.join(" → ")}`);
    if (r.error?.file) lines.push(`  probable file: ${r.error.file}`);
    if (r.error?.screenshot) lines.push(`  screenshot: ${r.error.screenshot}`);
    if (r.pageErrors?.length) lines.push(`  page errors: ${r.pageErrors.slice(0, 2).join(" | ")}`);
  }
}
const warned = results.filter((r) => r.warnings?.length || r.consoleErrors?.length);
if (warned.length) {
  lines.push("", "Notes (do not fail a flow):");
  for (const r of warned) {
    for (const w of r.warnings ?? []) lines.push(`  ${r.id}: ${w}`);
    for (const c of r.consoleErrors ?? []) lines.push(`  ${r.id}: console error: ${c.slice(0, 200)}`);
  }
}
const metrics = results.filter((r) => r.metrics && Object.keys(r.metrics).length);
if (metrics.length) lines.push("", "Timings: " + metrics.map((r) => Object.entries(r.metrics).map(([k, v]) => `${k} ${v}`).join(", ")).join(" · "));
fs.writeFileSync(path.join(OUT, "summary.txt"), lines.join("\n") + "\n");
console.log(`\n${lines.slice(1, 4).join("\n")}`);
if (bad.length) console.log(`\n${lines.slice(lines.indexOf("Failures:")).filter((l) => !l.startsWith("  page errors")).join("\n")}`);
console.log(`\n${report.totals.pass + report.totals.flaky}/${results.length - report.totals.skip} flows passed in ${mmss(ms)} → ${path.join(OUT, "report.json")}`);
process.exit(bad.length ? 1 : 0);
