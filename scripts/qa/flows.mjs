#!/usr/bin/env node
/* Behaviour tests: uses each feature the way a reader would, in a real browser, against a production build, and
 * reports pass / fail per row of docs/FEATURE_TRACKER.md. The smoke test (smoke.mjs) checks that every address
 * renders; this suite checks that things WORK: a layer switches off and stays off, ⌘K jumps to a verse, the time lens
 * narrows the talks list, a bookmark survives a reload, a highlight can be found again, the coverage page shows the
 * numbers of the coverage tables. Run `node scripts/qa/flows.mjs --help` for the options. */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import os from "node:os";
import { spawn, execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadIds } from "./flows/ids.mjs";
import { FlowError, SkipFlow, pace, sleep } from "./flows/lib.mjs";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
// One file of flows per section of the feature tracker, in the tracker's order. A file that cannot be loaded becomes a
// failing flow (as the audit files below), so that one broken file neither passes unnoticed nor stops the others.
const SECTIONS = ["reading", "connections", "timeplace", "language", "discover", "explore", "me", "trust", "lists", "songs", "knowledge", "coverage", "shell"];
const FLOWS = [];
for (const name of SECTIONS) {
  try {
    const mod = await import(pathToFileURL(path.join(ROOT, "scripts/qa/flows", `${name}.mjs`)).href);
    if (!Array.isArray(mod.default)) throw new Error("its default export is not a list of flows");
    FLOWS.push(...mod.default);
  } catch (e) {
    FLOWS.push({ id: `load-${name}`, rows: [], title: `the flow file ${name}.mjs loads`,
      async run() { throw new FlowError(`scripts/qa/flows/${name}.mjs could not be loaded: ${String(e && e.message || e).split("\n")[0]}`); } });
  }
}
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
  --retries N       a failed flow is run again N times in a fresh browser context (default 1). One that passes on a
                    retry is reported as "flaky": a FLAKY line, the count in the totals, its name on the last line,
                    and the error of the first attempt in summary.txt and report.json
  --fail-on-flaky   exit code 1 when a flow was flaky (default: reported, exit code 0)
  --timeout S       seconds one flow may take before it fails (default 60; stretched as the waits are, see --slow)
  --slow N          every wait N times longer (1 to 10). Default: from the machine's load as each flow starts — 1 on an
                    idle machine, up to 4 when it is busy. A wait's limit says "the app did not answer", not "the app
                    was slow": a fault that never shows its result still fails, only later; --slow 1 keeps the limits
                    as written. The few time limits that are expectations (first search results, …) are not stretched
  --cpu N           the processor slowed down N times, as on a slow phone (Chromium only; 4 to 6 is a cheap phone)
  --motion          animations on, as most readers have them (default: reduced motion, the steadier timing)
  --browser NAME    chromium (default), firefox or webkit — the engine must be installed for Playwright
  --signin KIND     a LOCKED build (scripts/release/locktest.sh): every browser signs in as the mock login backend's
                    reader KIND (approved or admin) before a flow starts, and data reach it only with the access pass
  --mock URL        that mock login backend (scripts/release/mock_login_backend.mjs; default $MOCK or
                    http://127.0.0.1:4852 — the address the locked build was made with)
  --list            list the flows and the tracker rows they cover, and exit
  --help            this text

What fails a flow: an expectation that does not hold, a wait that runs out, an uncaught error in the page, an error
written to the browser console, a request answered with 4xx or 5xx. A flow that expects an error says so
(allowConsole / allowFailed: lists of regular expressions, or t.allow(re) while it runs); a request that the flow
answers itself (page.route) is not counted, nor a 404 for a file the app asks for knowing it may not exist (the
knowledge layer of one item: public/kg/unit/…). FLOWS_CONSOLE=note in the environment turns console errors and failed
requests back into notes that do not fail a flow (say so in the release notes when you use it).

A flow (one file per section in scripts/qa/flows/, or audit-<package>.mjs): { id, rows, title, run(t) } and, as needed,
desktop (needs a keyboard or a mouse), chromium (needs the DevTools protocol), permissions, timeout (seconds, for a
flow that walks many pages), allowConsole, allowFailed. Helpers in scripts/qa/flows/lib.mjs.

Ids (verses, talks, letters, people, days, songs, concepts) are taken from public/index and public/kg, never written
into the flows. Exit code: 0 all flows passed (skips allowed; flaky ones too, unless --fail-on-flaky), 1 a flow failed,
2 the suite could not run.`;

/* ---------------------------------------------------------------- arguments */
const BOOL = new Set(["mobile", "list", "help", "motion", "fail-on-flaky"]);
const VALUE = new Set(["base", "dist", "port", "only", "out", "concurrency", "retries", "timeout", "cpu", "browser", "signin", "mock", "slow"]);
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
const FAIL_FLAKY = !!args["fail-on-flaky"];
const MOTION = !!args.motion;
const CPU = args.cpu == null ? 1 : Number(args.cpu);
if (!(CPU >= 1 && CPU <= 20)) bail("--cpu takes a number from 1 to 20");
const BROWSER = String(args.browser ?? "chromium").toLowerCase();
if (!["chromium", "firefox", "webkit"].includes(BROWSER)) bail("--browser takes chromium, firefox or webkit");
if (CPU > 1 && BROWSER !== "chromium") bail("--cpu works in chromium only");
/** console errors and failed requests: failures (default), or notes only when FLOWS_CONSOLE=note */
const LENIENT = /^(note|notes|warn)$/i.test(process.env.FLOWS_CONSOLE ?? "");
const SIGNIN = args.signin == null ? null : String(args.signin);
if (SIGNIN && !["approved", "admin"].includes(SIGNIN)) bail("--signin takes approved or admin");
const MOCK = String(args.mock ?? process.env.MOCK ?? "http://127.0.0.1:4852").replace(/\/$/, "");
const SLOW = args.slow == null ? null : Number(args.slow);
if (SLOW != null && !(SLOW >= 1 && SLOW <= 10)) bail("--slow takes a number from 1 to 10");
/** the machine's load per processor, and the stretch of every wait it calls for (1 idle … 4 busy; --slow overrides) */
const LOAD = () => os.loadavg()[0] / Math.max(1, os.cpus().length);
const paceNow = () => SLOW ?? Math.min(4, Math.max(1, Math.round(2 * LOAD()) / 2));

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
{
  const open = await get(`${BASE}/index/lectures.json`);
  if (SIGNIN) {
    // the point of --signin is the locked build: its data must be refused to a browser without the pass
    if (open === 200) bail(`--signin: ${BASE} serves /index/lectures.json to anyone — that is not a locked build (leave out --signin)`);
    if (await get(`${MOCK}/__calls`) !== 200) bail(`--signin: the mock login backend does not answer at ${MOCK} (--mock)`);
  } else if (open !== 200) bail(`${BASE} does not serve /index/lectures.json — a locked site is tested with --signin (see --help), or serve a QA build (scripts/qa/serve.mjs)`);
}

let commit = null;
try { commit = execFileSync("git", ["-C", ROOT, "rev-parse", "--short", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { /* not a checkout */ }
const IDS = loadIds(ROOT);

/* ---------------------------------------------------------------- running */
const engines = require("playwright");
fs.mkdirSync(path.join(OUT, "shots"), { recursive: true });
for (const f of fs.readdirSync(path.join(OUT, "shots"))) if (f.endsWith(".png")) fs.rmSync(path.join(OUT, "shots", f));
let browser;
try { browser = await engines[BROWSER].launch(); } catch (e) { bail(`${BROWSER} does not start (${String(e?.message ?? e).split("\n")[0].slice(0, 200)}) — is it installed for Playwright?`); }
const VIEW = MOBILE ? { width: 375, height: 760 } : { width: 1360, height: 900 };
/* noise that says nothing about the feature under test */
const IGNORE_CONSOLE = [/ResizeObserver loop/i, /Download the React DevTools/i, /\[vite\]/i];
const IGNORE_FAILED = [/favicon/, /\/pagefind\/.*\.pf_meta/];
/* files the app asks for knowing that they may not exist, and draws nothing when they do not — the knowledge layer of
   one verse, talk, letter or chapter ("no data (404) → it renders nothing", src/features/kg/panel/KnowledgePanel.tsx):
   a 404 there is an answer, not a fault; any other status still is. Whether the panel shows where a file exists is
   the flow 14.8-panel's to check */
const MAY_BE_ABSENT = [/\/kg\/unit\/[a-z]\/[^/?#]+\.json(?:[?#]|$)/];
/* "Failed to load resource: the server responded with a status of 404 (Not Found)" is the browser's own line for a
   failed request: the response watch below reports the same fault with its address, so it is counted there, once */
const RESOURCE_LINE = /^Failed to load resource: the server responded with a status of \d+/;
const IDX_CACHE = new Map();
const readIndex = (rel) => {
  if (!IDX_CACHE.has(rel)) { let v = null; try { v = JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8")); } catch { /* absent */ } IDX_CACHE.set(rel, v); }
  return IDX_CACHE.get(rel);
};
/* --signin: the session the login library keeps on the device, as scripts/release/e2e_lock.cjs plants it
   ("sb-<first label of the backend's host>-auth-token"); the mock reads the reader's kind from the middle of the token */
const SIGNIN_KEY = `sb-${new URL(MOCK).hostname.split(".")[0]}-auth-token`;
const SIGNIN_USERS = { approved: "11111111-1111-4111-8111-111111111111", admin: "22222222-2222-4222-8222-222222222222" };
const session = (kind) => ({
  access_token: `aaa.${kind}.zzz`, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: `r-${kind}`,
  user: { id: SIGNIN_USERS[kind], aud: "authenticated", role: "authenticated", app_metadata: { provider: "google" }, user_metadata: { full_name: `${kind} tester` }, created_at: "2026-01-01T00:00:00Z" },
});

/* Waits on a busy machine: the limit a flow gives a wait (locator.waitFor({ timeout }), page.waitForURL(…, { timeout }),
   …) is stretched by pace.factor, as Playwright's default limits and until() of lib.mjs are. Patched once on the
   classes of the first page and locator; a call that hands its options on to another patched call is stretched once. */
const STRETCHED = Symbol("stretched");
const WAITS = {
  page: ["goto", "reload", "goBack", "goForward", "waitForURL", "waitForSelector", "waitForFunction", "waitForLoadState", "waitForNavigation",
    "waitForResponse", "waitForRequest", "waitForEvent", "click", "dblclick", "tap", "hover", "fill", "press", "type", "check", "uncheck",
    "selectOption", "focus", "textContent", "innerText", "innerHTML", "getAttribute", "inputValue", "dispatchEvent", "setInputFiles"],
  locator: ["waitFor", "click", "dblclick", "tap", "hover", "fill", "clear", "press", "pressSequentially", "type", "check", "uncheck",
    "setChecked", "selectOption", "selectText", "focus", "blur", "scrollIntoViewIfNeeded", "textContent", "innerText", "innerHTML",
    "getAttribute", "inputValue", "isChecked", "dispatchEvent", "setInputFiles", "dragTo", "boundingBox", "elementHandle"],
};
const patched = new WeakSet();
function stretch(proto, names) {
  if (!proto || patched.has(proto)) return;
  patched.add(proto);
  for (const name of names) {
    const fn = proto[name];
    if (typeof fn !== "function") continue;
    proto[name] = function (...a) {
      const i = name === "waitForFunction" ? 2 : a.length - 1;      // waitForFunction(fn, arg, options): arg is the page's data
      const o = a[i];
      if (pace.factor > 1 && o && typeof o === "object" && Object.getPrototypeOf(o) === Object.prototype && !o[STRETCHED] && typeof o.timeout === "number" && o.timeout > 0)
        a[i] = { ...o, timeout: Math.round(o.timeout * pace.factor), [STRETCHED]: true };
      return fn.apply(this, a);
    };
  }
}

async function attempt(flow, n) {
  pace.factor = paceNow();
  // a flow that walks many pages may ask for more time than --timeout (flow.timeout, in seconds; never less)
  const f = pace.factor, limit = Math.round(Math.max(TIMEOUT, (flow.timeout ?? 0) * 1000) * f);
  const ctx = await browser.newContext({
    viewport: VIEW, deviceScaleFactor: 1, isMobile: MOBILE && BROWSER !== "firefox", hasTouch: MOBILE, reducedMotion: MOTION ? "no-preference" : "reduce",
    serviceWorkers: "block", timezoneId: "UTC", locale: "en-US", baseURL: BASE, permissions: flow.permissions ?? [],
  });
  ctx.setDefaultTimeout(Math.round(10_000 * f));
  ctx.setDefaultNavigationTimeout(Math.round(30_000 * f));
  // the session is planted once per tab: a reload must not sign the reader in again after a sign-out
  if (SIGNIN) await ctx.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem("__planted")) { sessionStorage.setItem("__planted", "1"); localStorage.setItem(k, v); } } catch { /* storage off */ } }, [SIGNIN_KEY, JSON.stringify(session(SIGNIN))]);
  const page = await ctx.newPage();
  stretch(Object.getPrototypeOf(page), WAITS.page);
  stretch(Object.getPrototypeOf(page.locator("body")), WAITS.locator);
  if (CPU > 1) { const cdp = await ctx.newCDPSession(page); await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU }); }
  const rec = { steps: [], warnings: [], metrics: {}, consoleErrors: [], pageErrors: [], failedRequests: [] };
  const allow = [...IGNORE_CONSOLE, ...(flow.allowConsole ?? [])];
  const allowFailed = [...IGNORE_FAILED, ...(flow.allowFailed ?? [])];
  // requests the flow answers itself (page.route / ctx.route → fulfill or abort): an error there is the test's own doing
  const byTest = new WeakSet(), byTestUrls = new Set();
  const mark = (target) => {
    const route = target.route.bind(target), unroute = target.unroute.bind(target), wrapped = new Map();
    target.route = (url, handler, opts) => {
      const w = (r, req) => {
        const own = () => { byTest.add(req); byTestUrls.add(req.url()); };
        const fulfill = r.fulfill.bind(r), abort = r.abort.bind(r);
        r.fulfill = (o) => { own(); return fulfill(o); };
        r.abort = (c) => { own(); return abort(c); };
        return handler(r, req);
      };
      wrapped.set(handler, [...(wrapped.get(handler) ?? []), w]);
      return route(url, w, opts);
    };
    target.unroute = async (url, handler) => {
      if (!handler) return unroute(url);
      for (const w of wrapped.get(handler) ?? [handler]) await unroute(url, w);
    };
  };
  mark(page); mark(ctx);
  const watch = (p) => {
    p.on("console", (m) => {
      if (m.type() !== "error") return;
      const s = m.text();
      if (allow.some((re) => re.test(s)) || RESOURCE_LINE.test(s) || byTestUrls.has(m.location()?.url ?? "")) return;
      rec.consoleErrors.push(s.slice(0, 300));
    });
    p.on("pageerror", (e) => { const s = String(e?.message ?? e); if (!allow.some((re) => re.test(s))) rec.pageErrors.push(s.slice(0, 300)); });
    p.on("response", (r) => {
      if (r.status() < 400 || byTest.has(r.request())) return;
      if (r.status() === 404 && MAY_BE_ABSENT.some((re) => re.test(r.url()))) return;
      const line = `${r.status()} ${r.url().replace(BASE, "")}`.slice(0, 200);
      if (allowFailed.some((re) => re.test(r.url())) || allow.some((re) => re.test(line))) return;
      rec.failedRequests.push(line);
    });
  };
  watch(page);
  ctx.on("page", (p) => { if (p !== page) watch(p); });
  const t = {
    page, ctx, base: BASE, ids: IDS, mobile: MOBILE, attempt: n, browser: BROWSER, cpu: CPU, signedIn: SIGNIN, pace: f,
    /** what the reader does, in order — shown with a failure as the steps to reproduce it */
    step: (s) => { rec.steps.push(s); },
    warn: (s) => { rec.warnings.push(s); },
    metric: (k, v) => { rec.metrics[k] = v; },
    need: (key, why) => { const v = IDS[key]; if (v == null || (Array.isArray(v) && !v.length)) throw new SkipFlow(why ?? `the index has no suitable ${key}`); return v; },
    index: readIndex,
    /** an error the flow is about to cause on purpose (an unknown address, a file it withholds): a console line or a
     *  failed request matching `re` does not fail it */
    allow: (re) => { allow.push(re); allowFailed.push(re); },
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
      new Promise((_, rej) => { timer = setTimeout(() => rej(new FlowError(`did not finish within ${Math.round(limit / 1000)} s`)), limit); }),
    ]);
    if (rec.pageErrors.length && !flow.tolerateErrors) throw new FlowError(`the page threw: ${rec.pageErrors[0]}`, { expected: "no uncaught error", actual: rec.pageErrors[0] });
    if (!LENIENT && !flow.tolerateErrors) {
      const failed = [...new Set(rec.failedRequests)], logged = [...new Set(rec.consoleErrors)];
      if (failed.length) throw new FlowError(`a request failed: ${failed[0]}`, { expected: "every request answered (no 4xx or 5xx)", actual: failed.slice(0, 3).join(" · ") });
      if (logged.length) throw new FlowError(`the page logged an error: ${logged[0]}`, { expected: "a clean console", actual: logged.slice(0, 3).join(" · ") });
    }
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
  return { status, ms: Date.now() - t0, pace: f, error, ...rec, failedRequests: [...new Set(rec.failedRequests)].slice(0, 12), consoleErrors: [...new Set(rec.consoleErrors)].slice(0, 12) };
}

const results = [];
async function runFlow(flow) {
  const base = { id: flow.id, rows: flow.rows, title: flow.title };
  const why = MOBILE && flow.desktop ? "needs a keyboard or a mouse (desktop only)"
    : BROWSER !== "chromium" && (flow.permissions?.length || flow.chromium) ? `needs Chromium (${flow.permissions?.length ? "clipboard permissions" : "the DevTools protocol"})` : null;
  if (why) { results.push({ ...base, status: "skip", ms: 0, attempts: 0, error: { message: why } }); print(results.at(-1)); return; }
  const tries = [];
  for (let n = 0; n <= RETRIES; n++) {
    const r = await attempt(flow, n);
    tries.push(r);
    if (r.status !== "fail") break;
  }
  const last = tries.at(-1);
  // the verdict over all attempts: an attempt's own "pass" must not hide that an earlier one failed
  const status = last.status === "pass" && tries.length > 1 ? "flaky" : last.status;
  const r = { ...base, ...last, status, attempts: tries.length };
  if (tries.length > 1) r.earlier = tries.slice(0, -1).map((x) => ({ status: x.status, ms: x.ms, error: x.error, steps: x.steps, consoleErrors: x.consoleErrors, failedRequests: x.failedRequests }));
  results.push(r);
  print(r);
}
const T0 = Date.now();
const MARK = { pass: "pass ", flaky: "FLAKY", fail: "FAIL ", skip: "skip " };
function print(r) {
  const first = r.earlier?.[0]?.error?.message ?? "";
  const why = r.status === "fail" ? `  ${r.error?.message ?? ""}${first && first !== r.error?.message ? `  (first attempt: ${first})` : ""}`
    : r.status === "skip" ? `  ${r.error?.message ?? ""}` : r.status === "flaky" ? `  (failed first: ${first})` : "";
  console.log(`${MARK[r.status]} ${String(Math.round(r.ms / 100) / 10).padStart(5)}s  ${r.id.padEnd(22)} ${r.rows.join(",").padEnd(10)}${why.slice(0, 300)}`);
}
const how = [MOBILE ? "phone screen" : null, BROWSER !== "chromium" ? BROWSER : null, CPU > 1 ? `processor slowed ${CPU}×` : null, MOTION ? "animations on" : null, SIGNIN ? `locked build, signed in as the ${SIGNIN} reader` : null].filter(Boolean);
console.log(`${selected.length} flows against ${BASE}${how.length ? ` (${how.join(", ")})` : ""}, ${CONC} at a time${commit ? `, repository at ${commit}` : ""}${LENIENT ? " — FLOWS_CONSOLE=note: console errors and failed requests do not fail a flow" : ""}`);
const P0 = paceNow();
if (P0 > 1) console.log(`waits ×${P0}: ${SLOW ? "--slow" : `the machine is busy (load ${os.loadavg()[0].toFixed(1)} on ${os.cpus().length} processors; --slow 1 keeps the limits as written)`}`);
console.log("");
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
const flakyIds = results.filter((r) => r.status === "flaky").map((r) => r.id);
const paces = results.map((r) => r.pace).filter(Boolean);
const PACE = paces.length ? [Math.min(...paces), Math.max(...paces)] : [1, 1];
const report = {
  base: BASE, commit, mobile: MOBILE, browser: BROWSER, cpu: CPU, motion: MOTION, signedIn: SIGNIN, consoleRule: LENIENT ? "note" : "fail",
  waits: { stretchedBy: PACE, slow: SLOW, loadPerProcessor: Math.round(LOAD() * 10) / 10 },
  startedAt: new Date(T0).toISOString(), ms,
  totals: { flows: results.length, pass: count("pass"), flaky: count("flaky"), fail: count("fail"), skip: count("skip") },
  flaky: flakyIds,
  rows: Object.fromEntries(Object.entries(rows).sort((a, b) => rowOrder(a[0], b[0]))),
  flows: results,
};
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
const mmss = (x) => `${Math.floor(x / 60000)}m ${String(Math.round((x % 60000) / 1000)).padStart(2, "0")}s`;
const lines = [
  `Vāṇī Atlas behaviour tests — ${new Date(T0).toISOString().slice(0, 16).replace("T", " ")} UTC — ${BASE}${commit ? ` — repository ${commit}` : ""}${how.length ? ` — ${how.join(", ")}` : ""}${PACE[1] > 1 ? ` — waits ×${PACE[0] === PACE[1] ? PACE[0] : PACE.join("–")} (busy machine)` : ""}`,
  `${report.totals.pass + report.totals.flaky}/${results.length - report.totals.skip} flows passed, ${report.totals.fail} failed, ${report.totals.flaky} flaky${flakyIds.length ? ` (${flakyIds.join(", ")})` : ""}, ${report.totals.skip} skipped, in ${mmss(ms)}${LENIENT ? " — console errors and failed requests counted as notes only (FLOWS_CONSOLE=note)" : ""}`,
  "",
  "Tracker rows: " + Object.entries(report.rows).map(([k, v]) => `${k} ${v}`).join(" · "),
  "",
  ...results.map((r) => `${MARK[r.status]} ${r.id.padEnd(22)} ${r.rows.join(",").padEnd(10)} ${r.title}`),
];
const describe = (r, e) => {
  const out = [`  ${e?.message}`, `  at ${e?.url ?? "?"}`];
  if (e?.waitingFor) out.push(`  waiting for: ${e.waitingFor}`);
  if (e?.file) out.push(`  probable file: ${e.file}`);
  if (e?.screenshot) out.push(`  screenshot: ${e.screenshot}`);
  return out;
};
const bad = results.filter((r) => r.status === "fail");
if (bad.length) {
  lines.push("", "Failures:");
  for (const r of bad) {
    lines.push(``, `${r.id} (${r.rows.join(", ")}) — ${r.title}`, ...describe(r, r.error));
    lines.push(`  steps: ${r.steps.join(" → ")}`);
    if (r.pageErrors?.length) lines.push(`  page errors: ${r.pageErrors.slice(0, 2).join(" | ")}`);
    for (const [i, x] of (r.earlier ?? []).entries()) if (x.error?.message !== r.error?.message) lines.push(`  attempt ${i + 1} failed otherwise: ${x.error?.message}`);
  }
}
const flaky = results.filter((r) => r.status === "flaky");
if (flaky.length) {
  lines.push("", "Flaky (failed, then passed on the retry — a fault that comes and goes, or a limit too tight for this machine):");
  for (const r of flaky) {
    const e = r.earlier?.[0]?.error;
    lines.push(``, `${r.id} (${r.rows.join(", ")}) — ${r.title}`, ...describe(r, e));
    lines.push(`  steps of the failed attempt: ${(r.earlier?.[0]?.steps ?? []).join(" → ")}`);
  }
}
const warned = results.filter((r) => r.warnings?.length || (LENIENT && (r.consoleErrors?.length || r.failedRequests?.length)));
if (warned.length) {
  lines.push("", "Notes (do not fail a flow):");
  for (const r of warned) {
    for (const w of r.warnings ?? []) lines.push(`  ${r.id}: ${w}`);
    if (LENIENT) {
      for (const c of r.consoleErrors ?? []) lines.push(`  ${r.id}: console error: ${c.slice(0, 200)}`);
      for (const c of r.failedRequests ?? []) lines.push(`  ${r.id}: failed request: ${c}`);
    }
  }
}
const metrics = results.filter((r) => r.metrics && Object.keys(r.metrics).length);
if (metrics.length) {
  lines.push("", "Timings: " + metrics.map((r) => Object.entries(r.metrics).map(([k, v]) => `${k} ${v}`).join(", ")).join(" · "));
  // the slowest measured waits, so that a slow build is seen before a time limit stops a release
  const slow = metrics.flatMap((r) => Object.entries(r.metrics).filter(([k, v]) => /Ms$/.test(k) && Number.isFinite(v)).map(([k, v]) => [r.id, k, v])).sort((a, b) => b[2] - a[2]).slice(0, 3);
  if (slow.length) lines.push(`Slowest: ${slow.map(([id, k, v]) => `${id} ${k} ${Number(v).toLocaleString("en-US")} ms`).join(" · ")}`);
}
fs.writeFileSync(path.join(OUT, "summary.txt"), lines.join("\n") + "\n");
console.log(`\n${lines.slice(1, 4).join("\n")}`);
if (bad.length) console.log(`\n${lines.slice(lines.indexOf("Failures:")).filter((l) => !l.startsWith("  page errors")).join("\n")}`);
else if (flaky.length) console.log(`\n${lines.slice(lines.findIndex((l) => l.startsWith("Flaky ("))).join("\n")}`);
// the last line, which release.sh quotes: the flaky ones are named in it
console.log(`\n${report.totals.pass + report.totals.flaky}/${results.length - report.totals.skip} flows passed${flakyIds.length ? `, ${flakyIds.length} flaky (${flakyIds.join(", ")})` : ""} in ${mmss(ms)} → ${path.join(OUT, "report.json")}`);
process.exit(bad.length || (FAIL_FLAKY && flakyIds.length) ? 1 : 0);
