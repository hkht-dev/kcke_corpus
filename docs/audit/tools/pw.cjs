#!/usr/bin/env node
/* Shared Playwright helpers for the Vāṇī Atlas audit agents.
 *
 * As a library (from any folder):
 *   const A = require('/tmp/claude-0/s/691897617006/scratchpad/audit/tools/pw.cjs');
 *   const browser = await A.launch();
 *   const { ctx, page, log } = await A.open(browser, { base, route: '/verse/BG_2_13', view: 'phone', theme: 'sepia' });
 *   const m = await A.metrics(page);            // overflow, h1, small targets, small text, CLS, LCP, landmarks …
 *   const stops = await A.tabWalk(page, 25);    // keyboard-only pass: what receives focus, in order
 *   await page.screenshot({ path: '…png' }); await ctx.close(); await browser.close();
 *
 * As a command:
 *   node pw.cjs audit  <base> <route> [--view desktop|tablet|phone] [--theme dark|light|sepia] [--shot file.png] [--full]
 *   node pw.cjs matrix <base> <routes.txt> <outdir> [--views desktop,tablet,phone] [--themes dark,light,sepia] [--full]
 *        routes.txt: one route per line (optionally "name<TAB>route"). Writes <outdir>/<name>.<view>.<theme>.png and
 *        <outdir>/matrix.json (one record per combination) and prints one line per combination.
 *
 * Views: desktop 1440×900, tablet 768×1024, phone 375×812 (touch). Theme is set the way the app stores it
 * (localStorage "vani-prefs" → state.theme) by an init script that runs on EVERY navigation: do not use open() when
 * you test that a theme chosen in the Display menu survives a reload — pass theme: null there.
 */
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const VIEW = { desktop: { width: 1440, height: 900 }, tablet: { width: 768, height: 1024 }, phone: { width: 375, height: 812 } };

async function launch(opts = {}) {
  // software WebGL so that the globe / constellation / concept galaxy can draw in a headless browser
  return chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", ...(opts.args || [])] });
}

function attachLog(page, base) {
  const log = { console: [], warnings: [], pageErrors: [], failed: [], requests: [] };
  page.on("console", (m) => { if (m.type() === "error") log.console.push(m.text().slice(0, 400)); else if (m.type() === "warning") log.warnings.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => log.pageErrors.push(String(e.message || e).slice(0, 400)));
  page.on("response", (r) => { const u = r.url().replace(base || "", ""); log.requests.push(u); if (r.status() >= 400) log.failed.push(`${r.status()} ${u}`.slice(0, 240)); });
  page.on("requestfailed", (r) => log.failed.push(`FAILED ${r.url().replace(base || "", "").slice(0, 200)} ${(r.failure() && r.failure().errorText) || ""}`));
  return log;
}

async function settle(page, ms = 800) {
  await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(ms);
}

/** Opens base+route in a fresh context. Returns { ctx, page, log }. Close ctx when done. */
async function open(browser, { base, route = "/", view = "desktop", theme = "dark", reducedMotion = "no-preference", forcedColors = "none", colorScheme, storage, wait = 800, timeout = 90000 } = {}) {
  const vp = VIEW[view] || view;
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: view === "phone", hasTouch: view === "phone", reducedMotion, forcedColors, ...(colorScheme ? { colorScheme } : {}) });
  if (theme) {
    await ctx.addInitScript((t) => {
      try { const k = "vani-prefs"; const cur = JSON.parse(localStorage.getItem(k) || "{}"); cur.state = { ...(cur.state || {}), theme: t }; cur.version = cur.version ?? 0; localStorage.setItem(k, JSON.stringify(cur)); } catch {}
    }, theme);
  }
  if (storage) await ctx.addInitScript((s) => { try { for (const [k, v] of Object.entries(s)) if (localStorage.getItem(k) === null) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); } catch {} }, storage);
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  const log = attachLog(page, base);
  await page.goto(base + route, { waitUntil: "domcontentloaded", timeout });
  await settle(page, wait);
  return { ctx, page, log };
}

/** Facts about the page as it stands now. `phone` checks apply at any width; judge them at 375. */
async function metrics(page) {
  return page.evaluate(async () => {
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05; };
    const txt = (el) => (el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || el.getAttribute("value") || "").replace(/\s+/g, " ").trim().slice(0, 50);
    const sel = (el) => { let s = el.tagName.toLowerCase(); if (el.id) s += "#" + el.id; const c = (el.getAttribute("class") || "").split(/\s+/).filter(Boolean).slice(0, 3).join("."); if (c) s += "." + c; return s.slice(0, 90); };
    // interactive elements smaller than 44 px (R12). Links that sit inside running text are exempt (WCAG 2.5.8 inline exception).
    const inter = [...document.querySelectorAll('a[href], button, [role="button"], [role="tab"], [role="link"], [role="menuitem"], [role="switch"], [role="checkbox"], [role="radio"], input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])')].filter(vis);
    const inlineLink = (el) => { if (el.tagName !== "A") return false; const cs = getComputedStyle(el); if (!cs.display.startsWith("inline") || cs.display === "inline-flex" || cs.display === "inline-block") return false; const p = el.parentElement; if (!p) return false; const own = (el.textContent || "").trim().length; const all = (p.textContent || "").trim().length; return all > own + 20; };
    const small = [];
    for (const el of inter) { const r = el.getBoundingClientRect(); if ((r.width < 43.5 || r.height < 43.5) && !inlineLink(el)) small.push({ el: sel(el), text: txt(el), w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top + scrollY) }); }
    // unnamed controls
    const unnamed = inter.filter((el) => /^(BUTTON|A)$/.test(el.tagName) || el.getAttribute("role") === "button").filter((el) => !txt(el) && !el.querySelector("img[alt]:not([alt=''])") && !el.getAttribute("aria-labelledby")).map(sel).slice(0, 25);
    const unlabelled = [...document.querySelectorAll("input:not([type=hidden]):not([type=submit]):not([type=button]), select, textarea")].filter(vis).filter((el) => !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby") && !(el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) && !el.closest("label") && !el.getAttribute("title")).map((el) => sel(el) + (el.getAttribute("placeholder") ? ` [placeholder=${el.getAttribute("placeholder").slice(0, 30)}]` : "")).slice(0, 25);
    // text under 12 px
    const tiny = new Map();
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; let tinyCount = 0;
    while ((n = tw.nextNode())) { const s = n.nodeValue.replace(/\s+/g, " ").trim(); if (s.length < 2) continue; const p = n.parentElement; if (!p || !vis(p) || p.closest("svg")) { if (p && p.closest("svg") && vis(p)) { const fs = parseFloat(getComputedStyle(p).fontSize); if (fs < 11) { tinyCount++; const k = "svg " + fs; if (!tiny.has(k)) tiny.set(k, { size: fs, sample: s.slice(0, 40), where: "svg text" }); } } continue; } const fs = parseFloat(getComputedStyle(p).fontSize); if (fs < 11.95) { tinyCount++; const k = sel(p) + fs; if (!tiny.has(k) && tiny.size < 25) tiny.set(k, { size: fs, sample: s.slice(0, 40), where: sel(p) }); } }
    const heads = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(vis).map((h) => `${h.tagName} ${h.textContent.replace(/\s+/g, " ").trim().slice(0, 60)}`);
    const obs = (type, pick) => new Promise((res) => { let v = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) v = pick(v, e); }).observe({ type, buffered: true }); } catch {} setTimeout(() => res(v), 250); });
    const cls = await obs("layout-shift", (v, e) => (e.hadRecentInput ? v : v + e.value));
    const lcp = await obs("largest-contentful-paint", (v, e) => Math.max(v, e.startTime));
    const nav = performance.getEntriesByType("navigation")[0];
    const res = performance.getEntriesByType("resource");
    const bytes = (re) => res.filter((r) => re.test(r.name)).reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0);
    return {
      url: location.pathname + location.search + location.hash, title: document.title,
      h1: [...document.querySelectorAll("h1")].filter(vis).map((h) => h.textContent.replace(/\s+/g, " ").trim().slice(0, 90)),
      htmlClass: document.documentElement.className, lang: document.documentElement.lang,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      textLength: document.body.innerText.length,
      errorScreen: /something went wrong|unexpected error|failed to (load|fetch)/i.test(document.body.innerText.slice(0, 4000)),
      notFoundScreen: /page not found|could not be found|doesn.t exist/i.test(document.body.innerText.slice(0, 1500)),
      kgNotice: /AI-extracted/i.test(document.body.innerText),
      landmarks: { header: document.querySelectorAll("header,[role=banner]").length, nav: document.querySelectorAll("nav,[role=navigation]").length, main: document.querySelectorAll("main,[role=main]").length, footer: document.querySelectorAll("footer,[role=contentinfo]").length },
      headings: heads.slice(0, 40), headingCount: heads.length,
      interactiveCount: inter.length, smallTargetCount: small.length, smallTargets: small.slice(0, 40),
      unnamedControls: unnamed, unlabelledInputs: unlabelled,
      imagesWithoutAlt: [...document.querySelectorAll("img:not([alt])")].filter(vis).length,
      tinyTextCount: tinyCount, tinyText: [...tiny.values()],
      cls: Math.round(cls * 10000) / 10000, lcpMs: Math.round(lcp), domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
      resources: res.length, jsBytes: bytes(/\.m?js(\?|$)/), cssBytes: bytes(/\.css(\?|$)/), fontBytes: bytes(/\.woff2?(\?|$)/), jsonBytes: bytes(/\.json(\?|$)/),
    };
  });
}

/** Keyboard-only pass: presses Tab `n` times; for each stop: what has focus, whether it is on screen, whether a focus indicator is drawn. */
async function tabWalk(page, n = 30, key = "Tab") {
  const stops = [];
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(key);
    await page.waitForTimeout(60);
    stops.push(await page.evaluate(() => {
      const el = document.activeElement; if (!el || el === document.body) return { el: "body" };
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== "none");
      return { el: el.tagName.toLowerCase() + (el.getAttribute("role") ? `[role=${el.getAttribute("role")}]` : ""), text: (el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || "").replace(/\s+/g, " ").trim().slice(0, 50),
        onScreen: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && r.width > 0, focusIndicator: !!ring, w: Math.round(r.width), h: Math.round(r.height) };
    }));
  }
  return stops;
}

async function audit(base, route, { view = "desktop", theme = "dark", shot, full = false, wait = 1200 } = {}) {
  const browser = await launch();
  try {
    const { ctx, page, log } = await open(browser, { base, route, view, theme, wait });
    const m = await metrics(page);
    if (shot) { fs.mkdirSync(path.dirname(path.resolve(shot)), { recursive: true }); await page.screenshot({ path: shot, fullPage: full }); }
    await ctx.close();
    return { route, view, theme, ...m, consoleErrors: log.console, pageErrors: log.pageErrors, failedRequests: log.failed, requestCount: log.requests.length };
  } finally { await browser.close(); }
}

async function matrix(base, routes, outdir, { views = ["desktop", "tablet", "phone"], themes = ["dark", "light", "sepia"], full = false, wait = 1200 } = {}) {
  fs.mkdirSync(outdir, { recursive: true });
  const browser = await launch();
  const out = [];
  try {
    for (const { name, route } of routes) for (const view of views) for (const theme of themes) {
      const rec = { name, route, view, theme };
      for (let attempt = 1; attempt <= 2; attempt++) {
        let ctx;
        try {
          const o = await open(browser, { base, route, view, theme, wait }); ctx = o.ctx;
          Object.assign(rec, await metrics(o.page), { consoleErrors: o.log.console, pageErrors: o.log.pageErrors, failedRequests: o.log.failed, requestCount: o.log.requests.length, attempt });
          rec.shot = path.join(outdir, `${name}.${view}.${theme}.png`);
          await o.page.screenshot({ path: rec.shot, fullPage: full });
          delete rec.error; await ctx.close(); break;
        } catch (e) { rec.error = String(e.message || e).slice(0, 300); if (ctx) await ctx.close().catch(() => {}); }
      }
      out.push(rec);
      console.log(`${rec.error ? "ERR " : "ok  "} ${view.padEnd(7)} ${theme.padEnd(5)} ${route}  overflow=${rec.overflowPx} cls=${rec.cls} small=${rec.smallTargetCount} tiny=${rec.tinyTextCount} console=${(rec.consoleErrors || []).length} failed=${(rec.failedRequests || []).length} h1=${JSON.stringify((rec.h1 || [])[0] || null)}${rec.error ? " " + rec.error : ""}`);
      fs.writeFileSync(path.join(outdir, "matrix.json"), JSON.stringify(out, null, 1));
    }
  } finally { await browser.close(); }
  return out;
}

module.exports = { VIEW, launch, open, attachLog, settle, metrics, tabWalk, audit, matrix };

if (require.main === module) {
  const argv = process.argv.slice(2);
  const flag = (n, d) => { const i = argv.indexOf(`--${n}`); return i > -1 ? (argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : true) : d; };
  const pos = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && argv[i - 1].startsWith("--") && !["--full"].includes(argv[i - 1])));
  (async () => {
    if (pos[0] === "audit") {
      const r = await audit(pos[1], pos[2], { view: flag("view", "desktop"), theme: flag("theme", "dark"), shot: flag("shot", undefined), full: !!flag("full", false) });
      console.log(JSON.stringify(r, null, 1));
    } else if (pos[0] === "matrix") {
      const routes = fs.readFileSync(pos[2], "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l, i) => { const [a, b] = l.split("\t"); const route = b || a; return { name: b ? a : (route.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "") || "home").slice(0, 60), route }; });
      await matrix(pos[1], routes, pos[3], { views: String(flag("views", "desktop,tablet,phone")).split(","), themes: String(flag("themes", "dark,light,sepia")).split(","), full: !!flag("full", false) });
    } else { console.log("usage: node pw.cjs audit <base> <route> [--view v] [--theme t] [--shot f.png] [--full]\n       node pw.cjs matrix <base> <routes.txt> <outdir> [--views a,b] [--themes a,b] [--full]"); process.exit(2); }
  })().catch((e) => { console.error(e); process.exit(1); });
}
