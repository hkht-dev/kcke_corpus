#!/usr/bin/env node
/* Smoke test of every route of the site in a real browser.
 *
 *   node scripts/qa/smoke.mjs --base http://localhost:4173 [--out qa-report] [--only /verse,/songs] [--themes dark,light,sepia]
 *                             [--mobile] [--shots] [--concurrency 2]
 *
 * For each route (dynamic ids are taken from the generated indexes) it records: HTTP failures, console errors,
 * uncaught page errors, whether an <h1> rendered, an error boundary / "not found" page, horizontal overflow,
 * and (with --shots) a screenshot. Writes <out>/report.json and prints a table. Exit code 1 when a route fails.
 * Needs Playwright (preinstalled in the build environment; not a dependency of the site). */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : true]);
  return acc;
}, []));
const BASE = String(args.base || "http://localhost:4173").replace(/\/$/, "");
const OUT = path.resolve(String(args.out || "qa-report"));
const THEMES = String(args.themes || "dark").split(",");
const CONC = Number(args.concurrency || 2);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const idx = (p) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "public/index", p), "utf8")); } catch { return null; } };
const kg = (p) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "public/kg", p), "utf8")); } catch { return null; } };
const first = (v, f) => { try { return f(v); } catch { return undefined; } };

const lectures = idx("lectures.json") || [], letters = idx("letters.json") || [], books = idx("books.json") || [];
const people = idx("people.json") || [], places = idx("places.json") || [], songs = idx("songs/index.json");
const lec = lectures.find((l) => l.ns > 3 && l.d) || lectures[0];
const let_ = letters.find((l) => l.d && l.wc > 200) || letters[0];
const book = Array.isArray(books) ? books[0] : first(books, (b) => Object.values(b)[0]);
const bookCode = first(book, (b) => b.code || b.id);
const bookStem = first(book, (b) => (b.chapters?.[0]?.stem || b.chapters?.[0]?.id || b.chapters?.[0]?.[0]));
const person = first(people, (p) => (Array.isArray(p) ? p : p.people || Object.values(p))[3]);
const place = first(places, (p) => (Array.isArray(p) ? p : p.places || Object.values(p))[0]);
const songList = first(songs, (s) => s.songs || s.items || s);
const song = first(songList, (s) => (Array.isArray(s) ? s[0] : Object.values(s)[0]));
const conceptTop = kg("concepts/top.json");
const concept = first(conceptTop, (c) => (Array.isArray(c) ? c[0] : (c.items || c.concepts)[0]));
const kgMan = kg("manifest.json");
const domain = first(kgMan, (m) => (m.domains?.[0]?.slug || m.domains?.[0]?.id || m.domains?.[0]));
const enc = encodeURIComponent;

const ROUTES = [
  ["/", "home"], ["/read", "library"], ["/read/BG", "book"], ["/read/BG/BG_2", "chapter"], ["/read/SB/SB_1_02", "chapter-sb"],
  ["/verse/BG_2_13", "verse"], ["/verse/SB_1_02_006", "verse-sb"], ["/verse/CC_ADI_01_001", "verse-cc"], ["/verse/ISO_01", "verse-iso"],
  ["/compare/BG_2_13", "compare"], ["/books", "prose-books"],
  bookCode && [`/books/${enc(bookCode)}`, "prose-book"], bookCode && bookStem && [`/books/${enc(bookCode)}/${enc(bookStem)}`, "prose-chapter"],
  ["/lectures", "talks"], lec && [`/lectures/${enc(lec.id)}`, "talk"], ["/qa", "qa"],
  ["/letters", "letters"], let_ && [`/letters/${enc(let_.id)}`, "letter"],
  ["/people", "people"], person && [`/people/${enc(person.slug || person.id || person[0])}`, "person"], ["/people/network", "people-network"],
  ["/timeline", "timeline"], ["/globe", "globe"], ["/places", "places"], place && [`/places/${enc(place.slug || place.id || place[0])}`, "place"],
  lec?.d && [`/day/${lec.d}`, "day"], ["/today", "today"],
  ["/dictionary", "dictionary"], ["/dictionary/dharma", "word"], ["/slokas", "slokas"], ["/search?q=surrender", "search"],
  // search by meaning: tested once its data is generated (public/index/sem/manifest.json), not before
  fs.existsSync(path.join(ROOT, "public/index/sem/manifest.json")) && ["/meaning?q=pleasure%20and%20pain%20come%20and%20go", "meaning"],
  fs.existsSync(path.join(ROOT, "public/index/sem/map.bin")) && ["/meaning/map", "meaning-map"],
  ["/explore", "explore"], ["/explore/atlas", "explore-atlas"], ["/explore/flows", "explore-flows"], ["/explore/heat", "explore-heat"],
  ["/explore/trends", "explore-trends"], ["/explore/words", "explore-words"], ["/explore/constellation", "explore-constellation"],
  ["/constellation", "constellation"], ["/constellation/verse/BG_2_13", "constellation-verse"],
  ["/journeys", "journeys"],
  ["/songs", "songs"], song && [`/songs/${enc(song.id || song[0])}`, "song"],
  ["/knowledge", "knowledge"], ["/knowledge/atlas", "kg-atlas"], ["/knowledge/browse", "kg-browse"], ["/knowledge/review", "kg-review"],
  concept && [`/knowledge/concept/${enc(concept.id || concept[0])}`, "kg-concept"], domain && [`/knowledge/domain/${enc(domain)}`, "kg-domain"],
  ["/knowledge/unit/v/BG_2_13", "kg-unit-verse"], lec && [`/knowledge/unit/l/${enc(lec.id)}`, "kg-unit-talk"],
  ["/knowledge/analogies", "kg-analogies"], ["/knowledge/refuted", "kg-refuted"], ["/knowledge/chains", "kg-chains"],
  ["/knowledge/instructions", "kg-instructions"], ["/knowledge/stories", "kg-stories"], ["/knowledge/questions", "kg-questions"], ["/knowledge/asked", "kg-asked"], ["/knowledge/time", "kg-time"],
  ["/pipeline", "pipeline"], ["/pipeline/verses", "pipeline-verses"], ["/pipeline/lectures", "pipeline-lectures"], ["/pipeline/letters", "pipeline-letters"], ["/pipeline/songs", "pipeline-songs"],
  ["/stage4/v/BG_2_13", "stage4-verse"], lec && [`/stage4/l/${enc(lec.id)}`, "stage4-talk"], let_ && [`/stage4/t/${enc(let_.id)}`, "stage4-letter"], song && [`/stage4/s/${enc(song.id || song[0])}`, "stage4-song"],
  ["/source", "source"], ["/source/verses/BG/BG_2_13.json", "source-file"], ["/whats-new", "whats-new"], ["/open-data", "open-data"], ["/about", "about"],
  ["/me", "me"], ["/me/highlights", "highlights"], ["/login", "login"],
  ["/embed", "embed"], ["/embed/verse/BG_2_13", "embed-verse"], ["/embed/today", "embed-today"], ["/embed/daily-verse", "embed-daily"],
  ["/this-route-does-not-exist", "not-found"],
].filter(Boolean).filter(([r]) => !args.only || String(args.only).split(",").some((p) => r.startsWith(p)));

const { chromium } = require("playwright");
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const results = [];
const VIEWS = [{ name: "desktop", width: 1360, height: 900 }, ...(args.mobile ? [{ name: "mobile", width: 375, height: 760 }] : [])];
const jobs = [];
for (const theme of THEMES) for (const view of VIEWS) for (const [route, name] of ROUTES) jobs.push({ theme, view, route, name });

async function run(job) {
  const { theme, view, route, name } = job;
  const ctx = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => {
    try {
      const k = "vani-prefs"; const cur = JSON.parse(localStorage.getItem(k) || "{}");
      cur.state = { ...(cur.state || {}), theme: t }; cur.version = cur.version ?? 0; localStorage.setItem(k, JSON.stringify(cur));
    } catch {}
  }, theme);
  const page = await ctx.newPage();
  const r = { route, name, theme, view: view.name, consoleErrors: [], pageErrors: [], failed: [], ok: true };
  page.on("console", (m) => { if (m.type() === "error") r.consoleErrors.push(m.text().slice(0, 300)); });
  page.on("pageerror", (e) => r.pageErrors.push(String(e.message || e).slice(0, 300)));
  page.on("response", (res) => { if (res.status() >= 400 && !/favicon|\/pagefind\/.*\.pf_meta/.test(res.url())) r.failed.push(`${res.status()} ${res.url().replace(BASE, "")}`.slice(0, 200)); });
  const t0 = Date.now();
  try {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForLoadState("networkidle", { timeout: 25000 }).catch(() => {});
    await page.waitForTimeout(600);
    Object.assign(r, await page.evaluate(() => ({
      title: document.title, h1: document.querySelector("main h1, h1")?.textContent?.trim().slice(0, 90) || null,
      overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      text: document.body.innerText.length,
      boundary: /something went wrong|unexpected error|failed to (load|fetch)/i.test(document.body.innerText.slice(0, 4000)),
      notFound: /page not found|could not be found|doesn.t exist|404/i.test(document.body.innerText.slice(0, 1500)),
      htmlClass: document.documentElement.className,
    })));
    if (args.shots) await page.screenshot({ path: path.join(OUT, `${name}.${theme}.${view.name}.png`), fullPage: false });
  } catch (e) { r.pageErrors.push("NAVIGATION: " + String(e.message || e).slice(0, 200)); }
  r.ms = Date.now() - t0;
  const expectNotFound = name === "not-found";
  r.ok = r.pageErrors.length === 0 && !r.boundary && (expectNotFound ? true : !r.notFound) && (r.text ?? 0) > 80
    && r.failed.filter((f) => !/^404 \/this-route/.test(f)).length === 0 && r.consoleErrors.length === 0 && (r.overflow ?? 0) <= 2;
  results.push(r);
  await ctx.close();
  const flag = r.ok ? "ok  " : "FAIL";
  console.log(`${flag} ${theme.padEnd(5)} ${view.name.padEnd(7)} ${String(r.ms).padStart(5)}ms ${route}  ${r.ok ? "" : JSON.stringify({ h1: r.h1, overflow: r.overflow, boundary: r.boundary, notFound: r.notFound, pageErrors: r.pageErrors.slice(0, 2), console: r.consoleErrors.slice(0, 2), failed: r.failed.slice(0, 3) })}`);
}
let next = 0;
await Promise.all(Array.from({ length: CONC }, async () => { while (next < jobs.length) await run(jobs[next++]); }));
await browser.close();
results.sort((a, b) => a.route.localeCompare(b.route) || a.theme.localeCompare(b.theme) || a.view.localeCompare(b.view));
const bad = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ base: BASE, at: new Date().toISOString(), total: results.length, failed: bad.length, results }, null, 1));
console.log(`\n${results.length - bad.length}/${results.length} passed → ${path.join(OUT, "report.json")}`);
process.exit(bad.length ? 1 : 0);
