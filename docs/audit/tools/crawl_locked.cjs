#!/usr/bin/env node
/* Breadth-first crawl of the local build, for the connection map.
 *   node crawl.cjs <base> <out.jsonl> [maxPages=1500] [perPattern=25] [maxMinutes=70]
 * Starts at "/", follows every in-app link (a[href^="/"]), one page at a time, capped per route pattern. The menu
 * entries of src/components/shell/nav.ts are in the DOM of every page only when a menu is open, so the crawler opens
 * nothing: links are taken from the DOM as it stands after load (+ one scroll to the bottom for the first 3 pages of
 * each pattern), and the menu/footer links found on "/" are recorded with via:"shell" (see `shellLinks` in the first
 * record). One JSON line per page:
 *   { url, pattern, depth, from, via, h1, title, notFound, errorScreen, loading, textLength, consoleErrors, failed,
 *     links:[{href,text,where}], anchors:{checked,missing:[…]}, ms }
 */
const fs = require("node:fs");
const { chromium } = require("playwright");

const [base, outFile, maxPagesArg, perPatternArg, maxMinArg] = process.argv.slice(2);
const MAX = Number(maxPagesArg || 1500), PER = Number(perPatternArg || 25), MAXMS = Number(maxMinArg || 70) * 60000;

// every route pattern in the code (src/components/Site.tsx + src/features/**/routes.tsx), most specific first
const PATTERNS = [
  "/", "/read", "/read/:book", "/read/:book/:divKey", "/verse/:id", "/compare/:id", "/books", "/books/:code", "/books/:code/:stem",
  "/lectures", "/lectures/:id", "/qa", "/letters", "/letters/:id", "/people/network", "/people", "/people/:slug",
  "/timeline", "/globe", "/places", "/places/:slug", "/day/:date", "/today",
  "/explore", "/explore/atlas", "/explore/heat", "/explore/trends", "/explore/flows", "/explore/words", "/explore/constellation", "/explore/constellation/:id",
  "/dictionary", "/dictionary/:word", "/slokas", "/search", "/meaning",
  "/source", "/source/*", "/whats-new", "/open-data", "/about",
  "/me/highlights", "/me", "/login", "/admin/access", "/journeys", "/journeys/:slug",
  "/constellation", "/constellation/:kind/:id",
  "/embed", "/embed/verse/:id", "/embed/letter/:id", "/embed/talk/:id", "/embed/today", "/embed/daily-verse",
  "/knowledge", "/knowledge/atlas", "/knowledge/concept/:id", "/knowledge/domain/:slug", "/knowledge/review", "/knowledge/browse",
  "/knowledge/asked", "/knowledge/time", "/knowledge/unit/:kind/:id",
  ...["questions", "analogies", "refuted", "chains", "instructions", "stories"].flatMap((n) => [`/knowledge/${n}`, `/knowledge/${n}/:shard`]),
  "/songs", "/songs/books/:id", "/songs/authors/:id", "/songs/:id",
  "/pipeline", "/pipeline/:collection", "/stage4/:kind/:id",
];
const compiled = PATTERNS.map((p) => ({ p, re: new RegExp("^" + p.replace(/\/\*$/, "/.+").replace(/:[a-zA-Z]+/g, "[^/]+") + "/?$") }));
// static patterns win over parametrised ones
const patternOf = (pathname) => (compiled.find((c) => !c.p.includes(":") && !c.p.includes("*") && c.re.test(pathname)) || compiled.find((c) => c.re.test(pathname)) || { p: "(no route)" }).p;

(async () => {
  const started = Date.now();
  const out = fs.createWriteStream(outFile, { flags: "w" });
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  // ADDED: sign in as a made-up user of the mock login backend (as scripts/release/e2e_lock.cjs does)
  if (process.env.VANI_TEST_USER) {
    const kind = process.env.VANI_TEST_USER;
    const ids = { approved: "11111111-1111-4111-8111-111111111111", admin: "22222222-2222-4222-8222-222222222222", pending: "33333333-3333-4333-8333-333333333333", blocked: "44444444-4444-4444-8444-444444444444" };
    const sess = { access_token: `aaa.${kind}.zzz`, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "r-" + kind,
      user: { id: ids[kind], aud: "authenticated", role: "authenticated", email: `${kind}@test.invalid`, email_confirmed_at: "2026-01-01T00:00:00Z", app_metadata: { provider: "google" }, user_metadata: { full_name: kind + " tester" }, created_at: "2026-01-01T00:00:00Z" } };
    await ctx.addInitScript(([k, v]) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, v); } catch {} }, ["sb-127-auth-token", JSON.stringify(sess)]);
  }
  const seen = new Set(), perPattern = new Map(), queue = [{ url: "/", depth: 0, from: null, via: "start" }];
  const skipped = new Map(); // pattern → number of links not followed because of the cap
  seen.add("/");
  let n = 0;
  while (queue.length && n < MAX && Date.now() - started < MAXMS) {
    const job = queue.shift();
    const u = new URL(job.url, base);
    const pattern = patternOf(u.pathname);
    const count = perPattern.get(pattern) || 0;
    if (count >= PER && pattern.match(/[:*]/)) { skipped.set(pattern, (skipped.get(pattern) || 0) + 1); continue; }
    perPattern.set(pattern, count + 1);
    n++;
    const rec = { url: job.url, pattern, depth: job.depth, from: job.from, via: job.via, consoleErrors: [], failed: [] };
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error") rec.consoleErrors.push(m.text().slice(0, 240)); });
    page.on("pageerror", (e) => rec.consoleErrors.push("pageerror: " + String(e.message || e).slice(0, 240)));
    page.on("response", (r) => { if (r.status() >= 400) rec.failed.push(`${r.status()} ${r.url().replace(base, "")}`.slice(0, 200)); });
    const t0 = Date.now();
    try {
      await page.goto(base + job.url, { waitUntil: "domcontentloaded", timeout: 90000 });
      await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(500);
      if (count < 3) { // lazy sections: scroll down once on the first pages of each pattern
        await page.evaluate(async () => { const h = () => document.documentElement.scrollHeight; for (let y = 0; y < Math.min(h(), 30000); y += 1200) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
        await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(300);
      }
      Object.assign(rec, await page.evaluate(() => {
        const h1 = document.querySelector("main h1, h1");
        const t = (h1 && h1.textContent || "").replace(/\s+/g, " ").trim();
        const body = document.body.innerText;
        const where = (a) => (a.closest("header") ? "header" : a.closest("footer") ? "footer" : a.closest("nav") ? "nav" : a.closest("main") ? "main" : "other");
        const links = [...document.querySelectorAll("a[href]")].map((a) => ({ href: a.getAttribute("href"), text: (a.getAttribute("aria-label") || a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60), where: where(a), target: a.getAttribute("target") || undefined, rel: a.getAttribute("rel") || undefined }));
        return { h1: t.slice(0, 100), title: document.title, textLength: body.length,
          notFound: /^Page not found/.test(document.title) || /not found$|^This page is not in the corpus|^No such item|could not be found/i.test(t),
          errorScreen: /^(Something went wrong|The site was updated)/.test(t), signInPage: /Sign in or ask for access/.test(body),
          loading: /Loading…/.test(body.slice(0, 600)) && body.length < 900, links };
      }));
    } catch (e) { rec.navError = String(e.message || e).slice(0, 200); }
    rec.ms = Date.now() - t0;
    // in-page anchors named by links that point to this very page type are checked when we land with a hash
    if (u.hash) { rec.hash = u.hash; rec.hashFound = await page.evaluate((h) => { const id = decodeURIComponent(h.slice(1)); return !!(document.getElementById(id) || document.querySelector(`[name="${CSS.escape(id)}"]`)); }, u.hash).catch(() => null); }
    await page.close();
    for (const l of rec.links || []) {
      if (!l.href || !l.href.startsWith("/") || l.href.startsWith("//")) continue;
      const lu = new URL(l.href, base);
      if (/^\/(corpus|index|kg|pagefind|assets|icons|fonts|og)\//.test(lu.pathname)) continue; // files, not pages
      const key = lu.pathname + lu.search; // one visit per address; the first hash seen for an address is kept to test the anchor
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ url: lu.pathname + lu.search + (lu.hash || ""), depth: job.depth + 1, from: job.url, via: l.where });
    }
    out.write(JSON.stringify(rec) + "\n");
    if (n % 25 === 0) console.log(`${n} pages, queue ${queue.length}, ${Math.round((Date.now() - started) / 1000)} s`);
  }
  out.write(JSON.stringify({ summary: true, pages: n, queueLeft: queue.length, minutes: Math.round((Date.now() - started) / 60000), perPattern: Object.fromEntries(perPattern), notFollowedBecauseOfCap: Object.fromEntries(skipped), patternsNeverReached: PATTERNS.filter((p) => !perPattern.has(p)) }) + "\n");
  out.end();
  await browser.close();
  console.log(`done: ${n} pages, ${queue.length} left in the queue`);
})().catch((e) => { console.error(e); process.exit(1); });
