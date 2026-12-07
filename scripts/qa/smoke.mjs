#!/usr/bin/env node
/* Page test ("smoke test") of every route of the site in a real browser — the gate of every release.
 *
 *   node scripts/qa/smoke.mjs --base http://127.0.0.1:4173 [--out DIR] [--only /a,=/,name] [--themes dark,light,sepia]
 *                             [--views desktop,mobile | --mobile] [--shots] [--concurrency 2] [--expect N] [--ready-ms 30000]
 *                             [--locked URL] [--src DIR] [--data DIR] [--list]
 *   node scripts/qa/smoke.mjs --help
 *
 * The address list holds one address (at least) for every route pattern of the app, every kind inside a pattern that
 * has kinds (/stage4/:kind/:id, /read/:book …), variants (/search without a query, ?sing=1), unknown ids of the main
 * patterns, and an address that does not exist. Ids come from the generated indexes; an id that cannot be found is a
 * failure, never a silently shorter list. The route patterns are read from the route tables (src/components/Site.tsx,
 * src/features/**\/routes.tsx): a pattern that no address opens is a failure too, so a new page cannot be forgotten.
 *
 * Each address is judged when the page is drawn, not after a fixed wait: the script waits (up to --ready-ms) for the
 * page's heading — or the not-found screen, or the error screen — and then until no loading sign is left on screen,
 * the text has stopped changing and no request is open. An address passes when what it shows is what it should show
 * (the page; for the address that does not exist the not-found screen; for an unknown id the not-found screen or the
 * page's own "no such …" state) and there is no uncaught error, no console error, no failed request, no error message
 * on the page, no loading sign left on screen, no raw link markup ("[[") and no sideways scroll.
 * The not-found and error screens are recognised by their markers (data-page="not-found" on the not-found screen,
 * data-error / data-updating on the error screen of components/RouteError.tsx) or their tab titles, never by words or
 * numbers in the text. An address whose page has an open finding of another package carries a `known` note: exactly
 * the reason it names is excused (and reported), anything else still fails, and a note that is no longer needed says so.
 *
 * Writes <out>/report.json (default $TMPDIR/vani-smoke: test output never goes into the checkout) and prints one line
 * per load; the last line is "<passed>/<total> passed → <report>" (scripts/release/release.sh reads it). Exit code 1
 * when anything failed, 2 when the test could not start.
 * Needs Playwright (preinstalled in the build environment; not a dependency of the site). */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

const HELP = `Page test of Vāṇī Atlas: every route in a real browser.

  node scripts/qa/smoke.mjs --base URL [options]

  --base URL         the site, e.g. a production build served by scripts/qa/serve.mjs (default http://localhost:4173)
  --out DIR          report.json (and screenshots) go here (default $TMPDIR/vani-smoke)
  --only LIST        comma-separated address prefixes or names, e.g. /verse,/songs or kg-atlas; "=X" is one address
                     exactly (=/ is the home page alone); no coverage check then
  --themes LIST      dark,light,sepia (default dark)
  --views LIST       desktop (1360 × 900), mobile (375 × 760); default desktop
  --mobile           the same as --views desktop,mobile
  --shots            a screenshot of every load
  --concurrency N    pages open at once (default 2)
  --expect N         fail unless the address list has exactly N addresses (guards against a list that shrinks)
  --ready-ms N       how long a page may take to be drawn and settle (default 30000)
  --locked URL       test through the lock: plant the session of the made-up approved reader of the release harness
                     (the mock login backend at URL, as scripts/release/e2e_lock.cjs does) before every page; the
                     sign-in page or an access screen in place of a page is then a failure
  --src DIR          the source tree whose route tables (and journey definitions) are read — default the tree this
                     script is in; a release can pass its export, so that the patterns of the commit it tests are covered
  --data DIR         the checkout whose public/ holds the generated indexes the samples come from — default the tree
                     this script is in (give it when the script runs from an export without the data folders)
  --browser NAME     chromium (default), firefox or webkit — the engine must be installed for Playwright
                     (npx playwright install firefox webkit; A11-24: what Safari and Firefox readers get)
  --motion           animations on (no "reduce motion" preference), the path most readers get; default off
  --list             print the addresses (first column) and the route patterns they cover, open nothing`;

const argv = process.argv.slice(2);
const args = Object.fromEntries(argv.reduce((acc, a, i, all) => {
  if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith("--") ? all[i + 1] : true]);
  return acc;
}, []));
if (args.help) { console.log(HELP); process.exit(0); }
const BASE = String(args.base || "http://localhost:4173").replace(/\/$/, "");
const OUT = path.resolve(String(typeof args.out === "string" ? args.out : path.join(process.env.TMPDIR || "/tmp", "vani-smoke")));
const THEMES = String(args.themes || "dark").split(",").map((s) => s.trim()).filter(Boolean);
const CONC = Math.max(1, Number(args.concurrency || 2));
const READY_MS = Math.max(3000, Number(args["ready-ms"] || 30000));
const LOCKED = typeof args.locked === "string" ? args.locked.replace(/\/$/, "") : null;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const SRC = typeof args.src === "string" ? path.resolve(args.src) : ROOT;
const DATA = typeof args.data === "string" ? path.resolve(args.data) : ROOT;
const bail = (msg) => { console.error(`smoke: ${msg}`); process.exit(2); };
if (!fs.existsSync(path.join(SRC, "src/components/Site.tsx"))) bail(`--src ${SRC}: no src/components/Site.tsx there`);
const VIEW_SIZES = { desktop: { name: "desktop", width: 1360, height: 900 }, mobile: { name: "mobile", width: 375, height: 760 } };
const VIEWS = String(typeof args.views === "string" ? args.views : args.mobile ? "desktop,mobile" : "desktop").split(",").map((v) => v.trim()).filter(Boolean)
  .map((v) => VIEW_SIZES[v] || bail(`--views: unknown view "${v}" (desktop, mobile)`));
const BROWSER = String(typeof args.browser === "string" ? args.browser : "chromium").toLowerCase();
if (!["chromium", "firefox", "webkit"].includes(BROWSER)) bail("--browser takes chromium, firefox or webkit");
const MOTION = !!args.motion;
if (args.locked && !LOCKED) bail("--locked needs the address of the mock login backend, e.g. --locked http://127.0.0.1:4852");

/* ---------------------------------------------------------------- samples from the generated indexes */
// A sample that cannot be found is recorded here and fails the run: the list never shrinks silently.
const MISSING = [];
const read = (rel) => JSON.parse(fs.readFileSync(path.join(DATA, rel), "utf8"));
const need = (what, fn) => {
  try { const v = fn(); if (v === undefined || v === null || v === "" || v === false) throw new Error("not found"); return v; } catch (e) { MISSING.push(`${what}: ${String(e?.message || e).split("\n")[0].slice(0, 160)}`); return null; }
};
const has = (rel) => fs.existsSync(path.join(DATA, rel));
const enc = encodeURIComponent;

const lectures = need("public/index/lectures.json", () => read("public/index/lectures.json")) || [];
const letters = need("public/index/letters.json", () => read("public/index/letters.json")) || [];
const books = need("public/index/books.json", () => read("public/index/books.json")) || [];
const lec = need("a talk with more than 3 parts", () => lectures.find((l) => l.ns > 3 && l.d));
const let_ = need("a letter of more than 200 words", () => letters.find((l) => l.d && l.wc > 200));
// a real chapter (a numbered one of more than 500 words), not a title page
const chapter = need("a prose chapter of more than 500 words", () => {
  for (const b of books) for (const c of b.chapters || []) if (c.n != null && c.wc > 500) return { code: b.code, stem: c.id };
});
const person = need("a person (public/index/people.json)", () => read("public/index/people.json")[3]);
const place = need("a place (public/index/places.json)", () => read("public/index/places.json")[0]);
const song = need("a song (public/index/songs/index.json)", () => read("public/index/songs/index.json").songs[0]);
const songbook = need("a songbook (public/index/songs/books.json)", () => read("public/index/songs/books.json")[0]);
const author = need("a song author (public/index/songs/authors.json)", () => read("public/index/songs/authors.json")[0]);
const raga = need("a rāga (public/index/songs/ragas.json)", () => read("public/index/songs/ragas.json")[0]);
const mood = need("a mood (public/index/songs/moods.json)", () => read("public/index/songs/moods.json")[0]);
const concept = need("a concept (public/kg/concepts/top.json)", () => { const c = read("public/kg/concepts/top.json"); return (Array.isArray(c) ? c : c.items || c.concepts)[0]; });
const domains = need("the subject areas (public/kg/manifest.json)", () => read("public/kg/manifest.json").domains.map((d) => d.slug)) || [];
const shard = (name) => need(`a subject area of the ${name} catalogue`, () => domains.find((d) => has(`public/kg/catalog/${name}/${d}.json`)));
const unitT = need("a letter with a knowledge file", () => (let_ && has(`public/kg/unit/t/${let_.id}.json`) ? let_.id : fs.readdirSync(path.join(DATA, "public/kg/unit/t")).sort()[0].replace(/\.json$/, "")));
const unitB = need("a prose chapter with a knowledge file", () => (chapter && has(`public/kg/unit/b/${chapter.stem}.json`) ? chapter.stem : fs.readdirSync(path.join(DATA, "public/kg/unit/b")).sort()[0].replace(/\.json$/, "")));
// guided journeys are defined in code, not in an index: a fixed one, checked against the definitions
const journey = need("the journey first-year-in-new-york (src/features/journeys/definitions.ts)", () => fs.readFileSync(path.join(SRC, "src/features/journeys/definitions.ts"), "utf8").includes('"first-year-in-new-york"') && "first-year-in-new-york");
const semData = need("the search-by-meaning data (public/index/sem/manifest.json)", () => has("public/index/sem/manifest.json"));
const semMap = need("the meaning map (public/index/sem/map.bin)", () => has("public/index/sem/map.bin"));
const songId = song && (song.id || song[0]);

/* ---------------------------------------------------------------- the addresses */
// [address, name, options?] — options: { expect: "not-found" } (must show the not-found screen),
// { expect: "missing" } (an unknown id: the not-found screen or the page's own "no such …" state; 404 answers for its
// data are expected), { known: { match, why } } (an open finding of another package: reasons containing `match` are
// excused and reported; take the note out when the fault is fixed — the run says so).
// Addresses under /embed/… are frames without the site's header. A new page: add a line here.
const RAW_ROUTES = [
  ["/", "home"], ["/read", "library"], ["/read/BG", "book"], ["/read/SB", "book-sb"], ["/read/CC", "book-cc"], ["/read/ISO", "book-iso"], ["/read/NOI", "book-noi"],
  ["/read/BG/BG_2", "chapter"], ["/read/SB/SB_1_02", "chapter-sb"],
  ["/verse/BG_2_13", "verse"], ["/verse/SB_1_02_006", "verse-sb"], ["/verse/CC_ADI_01_001", "verse-cc"], ["/verse/ISO_01", "verse-iso"],
  ["/compare/BG_2_13", "compare"], ["/books", "prose-books"],
  chapter && [`/books/${enc(chapter.code)}`, "prose-book"], chapter && [`/books/${enc(chapter.code)}/${enc(chapter.stem)}`, "prose-chapter"],
  ["/lectures", "talks"], lec && [`/lectures/${enc(lec.id)}`, "talk"], ["/qa", "qa"],
  ["/letters", "letters"], let_ && [`/letters/${enc(let_.id)}`, "letter"],
  ["/people", "people"], person && [`/people/${enc(person.slug)}`, "person"], ["/people/network", "people-network"],
  ["/timeline", "timeline"], ["/globe", "globe"], ["/places", "places"], place && [`/places/${enc(place.slug)}`, "place"],
  lec && [`/day/${lec.d}`, "day"], ["/today", "today"], lec && [`/period/${lec.d.slice(0, 4)}`, "period"],
  ["/dictionary", "dictionary"], ["/dictionary/dharma", "word"], ["/slokas", "slokas"], ["/search?q=surrender", "search"], ["/search", "search-empty"],
  semData && ["/meaning?q=pleasure%20and%20pain%20come%20and%20go", "meaning"], semData && ["/meaning", "meaning-empty"], semMap && ["/meaning/map", "meaning-map"],
  semData && ["/ask", "ask"],   // audit package ask (U3)
  ["/explore", "explore"], ["/explore/atlas", "explore-atlas"], ["/explore/flows", "explore-flows"], ["/explore/heat", "explore-heat"],
  ["/explore/trends", "explore-trends"], ["/explore/words", "explore-words"], ["/explore/constellation", "explore-constellation"],
  ["/explore/constellation/BG_2_13", "explore-constellation-id"],
  ["/constellation", "constellation"], ["/constellation/verse/BG_2_13", "constellation-verse"],
  person && [`/constellation/person/${enc(person.slug)}`, "constellation-person"], place && [`/constellation/place/${enc(place.slug)}`, "constellation-place"],
  lec && [`/constellation/talk/${enc(lec.id)}`, "constellation-talk"], let_ && [`/constellation/letter/${enc(let_.id)}`, "constellation-letter"],
  ["/journeys", "journeys"], journey && [`/journeys/${journey}`, "journey"],
  ["/songs", "songs"], songId && [`/songs/${enc(songId)}`, "song"], songId && [`/songs/${enc(songId)}?sing=1`, "song-sing"],
  songbook && [`/songs/books/${enc(songbook.id)}`, "songbook"], author && [`/songs/authors/${enc(author.id)}`, "song-author"],
  ["/songs/ragas", "song-ragas"], raga && [`/songs/ragas/${enc(raga.id)}`, "song-raga"], mood && [`/songs/moods/${enc(mood.id)}`, "song-mood"],
  ["/knowledge", "knowledge"], ["/knowledge/atlas", "kg-atlas"], ["/knowledge/browse", "kg-browse"], ["/knowledge/review", "kg-review"],
  concept && [`/knowledge/concept/${enc(concept.id || concept[0])}`, "kg-concept"], domains[0] && [`/knowledge/domain/${enc(domains[0])}`, "kg-domain"],
  ["/knowledge/unit/v/BG_2_13", "kg-unit-verse"], lec && [`/knowledge/unit/l/${enc(lec.id)}`, "kg-unit-talk"],
  unitT && [`/knowledge/unit/t/${enc(unitT)}`, "kg-unit-letter"], unitB && [`/knowledge/unit/b/${enc(unitB)}`, "kg-unit-chapter"],
  ["/knowledge/analogies", "kg-analogies"], ["/knowledge/refuted", "kg-refuted"], ["/knowledge/chains", "kg-chains"],
  ["/knowledge/instructions", "kg-instructions"], ["/knowledge/stories", "kg-stories"], ["/knowledge/questions", "kg-questions"],
  ...["analogies", "refuted", "chains", "instructions", "stories", "questions"].map((c) => { const s = shard(c); return s && [`/knowledge/${c}/${enc(s)}`, `kg-${c}-area`]; }),
  ["/knowledge/asked", "kg-asked"], ["/knowledge/time", "kg-time"],
  ["/pipeline", "pipeline"], ["/pipeline/verses", "pipeline-verses"], ["/pipeline/lectures", "pipeline-lectures"], ["/pipeline/letters", "pipeline-letters"], ["/pipeline/songs", "pipeline-songs"], ["/pipeline/prose", "pipeline-prose"],
  ["/stage4/v/BG_2_13", "stage4-verse"], lec && [`/stage4/l/${enc(lec.id)}`, "stage4-talk"], let_ && [`/stage4/t/${enc(let_.id)}`, "stage4-letter"], songId && [`/stage4/s/${enc(songId)}`, "stage4-song"],
  unitB && [`/stage4/b/${enc(unitB)}`, "stage4-chapter"], ["/stage4", "stage4-up"], ["/stage4/v", "stage4-kind-up"],
  ["/source", "source"], ["/source/verses/BG", "source-folder"], ["/source/verses/BG/BG_2_13.json", "source-file"], ["/whats-new", "whats-new"], ["/open-data", "open-data"], ["/about", "about"],
  ["/me", "me"], ["/me/highlights", "highlights"], ["/login", "login"], ["/admin/access", "admin-access"],
  ["/plans", "plans"],   // audit package plans (U9 parts 2–3)
  ["/embed", "embed"], ["/embed/verse/BG_2_13", "embed-verse"], let_ && [`/embed/letter/${enc(let_.id)}`, "embed-letter"], lec && [`/embed/talk/${enc(lec.id)}`, "embed-talk"],
  ["/embed/today", "embed-today"], ["/embed/daily-verse", "embed-daily"],
  ["/this-route-does-not-exist", "not-found", { expect: "not-found" }],
  // unknown ids of the main patterns: the not-found screen or the page's own "no such …" state, never a crash or a spinner
  ["/verse/XX_99_99", "missing-verse", { expect: "missing" }], ["/read/NOPE", "missing-book", { expect: "missing" }],
  ["/read/BG/BG_99", "missing-chapter", { expect: "missing" }], ["/books/BBD/BBD_CH99", "missing-prose-chapter", { expect: "missing" }],
  ["/lectures/NO_SUCH_TALK", "missing-talk", { expect: "missing" }], ["/letters/LTR_NO_SUCH", "missing-letter", { expect: "missing" }],
  ["/people/no-such-person", "missing-person", { expect: "missing" }], ["/places/no-such-place", "missing-place", { expect: "missing" }],
  ["/songs/SONG_NO_SUCH", "missing-song", { expect: "missing" }], ["/journeys/no-such-journey", "missing-journey", { expect: "missing" }],
  ["/knowledge/concept/Concept_NoSuch", "missing-concept", { expect: "missing" }], ["/stage4/v/XX_99_99", "missing-stage4", { expect: "missing" }],
];
// an entry written as `sample && [...]` whose sample is missing is counted, never silently dropped
const EMPTY_ENTRIES = RAW_ROUTES.filter((e) => !e).length;
const ROUTES = RAW_ROUTES.filter(Boolean);

/* ---------------------------------------------------------------- route patterns from the route tables */
function routeFiles() {
  const out = [path.join(SRC, "src/components/Site.tsx")];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name === "routes.tsx") out.push(p); } };
  walk(path.join(SRC, "src/features"));
  return out;
}
function routePatterns() {
  const pats = new Map();
  for (const file of routeFiles()) {
    const src = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const keys = [...src.matchAll(/^\s*(\w+):\s*lazy\(/gm)].map((m) => m[1]);   // e.g. the catalogue names of kg/catalogs/routes.tsx
    for (const m of src.matchAll(/\bpath:\s*(["'`])([^"'`]*)\1/g)) {
      const raw = m[2];
      const expanded = /\$\{\w+\}/.test(raw) ? (keys.length ? keys.map((k) => raw.replace(/\$\{\w+\}/g, k)) : [raw.replace(/\$\{(\w+)\}/g, ":$1")]) : [raw];
      for (const p of expanded) {
        // an optional segment ("/explore/constellation/:id?") is two patterns, as the router reads it
        const segs = p.split("/");
        const opt = segs.findIndex((s) => /^:\w+\?$/.test(s));
        const variants = opt < 0 ? [p] : [segs.slice(0, opt).join("/") || "/", segs.map((s, i) => (i === opt ? s.slice(0, -1) : s)).join("/")];
        for (const v of variants) if (!pats.has(v)) pats.set(v, path.relative(SRC, file));
      }
    }
  }
  return pats;
}
// the router's ranking (react-router computeScore): static 10, :param 3, the empty first segment 1, a splat -2
const score = (p) => { const segs = p.split("/"); let s = segs.length + (segs.includes("*") ? -2 : 0); for (const g of segs) if (g !== "*") s += g.startsWith(":") ? 3 : g === "" ? 1 : 10; return s; };
const matcher = (p) => {
  if (p === "*") return /^.*$/;
  let re = "^";
  for (const g of p.split("/").filter(Boolean)) re += g === "*" ? "(?:/.*)?" : g.startsWith(":") ? "/[^/]+" : "/" + g.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(re + "/?$");
};
const PATTERNS = [...routePatterns().entries()].map(([pattern, file]) => ({ pattern, file, re: matcher(pattern), score: score(pattern) }));
const patternOf = (address) => {
  const p = decodeURI(address.split("?")[0].split("#")[0]);
  const hits = PATTERNS.filter((x) => x.re.test(p)).sort((a, b) => b.score - a.score);
  return hits[0]?.pattern ?? null;
};

const ALL = ROUTES.map(([route, name, opts = {}]) => ({ route, name, expect: opts.expect || "page", known: opts.known || null, pattern: patternOf(route), bare: /^\/embed\/./.test(route) }));
{
  const seen = new Set();
  for (const r of ALL) { if (seen.has(r.name)) bail(`two addresses share the name ${r.name}`); seen.add(r.name); }
}
const covered = new Set(ALL.filter((r) => r.expect !== "missing").map((r) => r.pattern));
const UNCOVERED = PATTERNS.filter((p) => !covered.has(p.pattern));
const sel = args.only ? String(args.only).split(",").map((s) => s.trim()).filter(Boolean) : null;
const LIST = sel ? ALL.filter((r) => sel.some((p) => (p.startsWith("=") ? r.route === p.slice(1) : r.route.startsWith(p)) || r.name === p)) : ALL;
const FULL = !sel;

if (args.list) {
  for (const r of ALL) console.log(`${r.route.padEnd(58)} ${r.name.padEnd(26)} ${r.expect === "page" ? "" : r.expect.padEnd(10)} ${r.pattern ?? "(no pattern)"}`);
  console.log(`\n${ALL.length} addresses; ${PATTERNS.length} route patterns, ${PATTERNS.length - UNCOVERED.length} opened`);
  for (const p of UNCOVERED) console.log(`  no address opens ${p.pattern} (${p.file})`);
  for (const m of MISSING) console.log(`  sample missing: ${m}`);
  process.exit(0);
}
if (!LIST.length) bail(`--only ${args.only} matches no address (see --list)`);

/* ---------------------------------------------------------------- the browser */
const engines = require("playwright");
fs.mkdirSync(OUT, { recursive: true });
const jobs = [];
for (const theme of THEMES) for (const view of VIEWS) for (const r of LIST) jobs.push({ ...r, theme, view });
const t00 = Date.now();
console.log(`smoke: ${LIST.length} addresses${FULL ? ` over ${PATTERNS.length - UNCOVERED.length} of ${PATTERNS.length} route patterns` : ""} × ${THEMES.join(",")} × ${VIEWS.map((v) => v.name).join(",")} = ${jobs.length} loads, ${CONC} at a time, against ${BASE}${LOCKED ? ` through the lock (mock login ${LOCKED})` : ""}${BROWSER !== "chromium" ? ` in ${BROWSER}` : ""}${MOTION ? ", animations on" : ""}`);
let browser;
try { browser = await engines[BROWSER].launch(); } catch (e) { bail(`${BROWSER} does not start (${String(e?.message ?? e).split("\n")[0].slice(0, 200)}) — is it installed for Playwright?`); }

// The made-up approved reader of the release harness (scripts/release/mock_login_backend.mjs: token aaa.approved.zzz);
// the login library keeps the session under "sb-<first label of the backend's host>-auth-token".
const SESSION_KEY = LOCKED ? `sb-${new URL(LOCKED).hostname.split(".")[0]}-auth-token` : null;
const SESSION = LOCKED ? JSON.stringify({ access_token: "aaa.approved.zzz", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 6 * 3600, refresh_token: "r-approved",
  user: { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", app_metadata: { provider: "google" }, user_metadata: { full_name: "approved tester" }, created_at: "2026-01-01T00:00:00Z" } }) : null;

/** What the page shows right now (runs in the page). */
function look() {
  const vis = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const cs = getComputedStyle(el); return cs.visibility !== "hidden" && cs.display !== "none"; };
  const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth; };
  const main = document.querySelector("main");
  const h1 = [...document.querySelectorAll(main ? "main h1" : "h1")].find((h) => vis(h) && h.textContent.trim());
  const title = document.title;
  const notFound = !!document.querySelector('[data-page="not-found"]') || /^Page not found\b/.test(title);
  const error = !!document.querySelector('[data-page="error"], [data-error], [data-updating]') || /^(Something went wrong|The site was updated|You are offline|Updating…)/.test(title);
  // loading signs still on screen: a busy region, a skeleton, a spinner (lazy parts further down the page are not counted)
  const loading = [...document.querySelectorAll('[aria-busy="true"], .skeleton, .animate-spin, [data-loading]')]
    .filter((el) => vis(el) && onScreen(el) && !el.closest("button"))
    .map((el) => { const s = el.closest('[role="status"]') || el.closest('[aria-busy="true"]') || el.parentElement || el; return (s.getAttribute("aria-label") || s.textContent || s.getAttribute("class") || s.tagName).toString().replace(/\s+/g, " ").trim().slice(0, 60) || s.tagName.toLowerCase(); });
  const alerts = [...document.querySelectorAll('main [role="alert"], article [role="alert"]')].filter(vis).map((el) => el.textContent.replace(/\s+/g, " ").trim().slice(0, 120));
  const text = (main || document.body).innerText || "";
  let hash = 0; for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return {
    h1: h1 ? h1.textContent.replace(/\s+/g, " ").trim().slice(0, 90) : null, title, notFound, error, shell: !!document.querySelector('[data-shell="header"]'),
    loading: [...new Set(loading)].slice(0, 4), alerts: alerts.slice(0, 3), raw: /\[\[|\]\]/.test(text) ? (text.match(/.{0,40}(\[\[|\]\]).{0,40}/) || [""])[0] : null,
    len: text.length, hash, overflow: Math.max(0, document.documentElement.scrollWidth - window.innerWidth), htmlClass: document.documentElement.className,
  };
}

const IGNORE_FAILED = [/favicon/, /\/pagefind\/.*\.pf_meta/];
const NOT_FOUND_LOG = /Failed to load resource: the server responded with a status of 404/;
async function run(job, readyMs) {
  const { theme, view, route, name, expect, bare } = job;
  const ctx = await browser.newContext({ viewport: { width: view.width, height: view.height }, deviceScaleFactor: 1, reducedMotion: MOTION ? "no-preference" : "reduce" });
  await ctx.addInitScript((t) => {
    try {
      const k = "vani-prefs"; const cur = JSON.parse(localStorage.getItem(k) || "{}");
      cur.state = { ...(cur.state || {}), theme: t }; cur.version = cur.version ?? 0; localStorage.setItem(k, JSON.stringify(cur));
    } catch { /* storage off */ }
  }, theme);
  if (LOCKED) await ctx.addInitScript(([k, v]) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, v); } catch { /* storage off */ } }, [SESSION_KEY, SESSION]);
  const page = await ctx.newPage();
  const r = { route, name, expect, pattern: job.pattern, theme, view: view.name, consoleErrors: [], pageErrors: [], failed: [], reasons: [], ok: true };
  let open = 0;
  page.on("request", () => { open++; });
  page.on("requestfinished", () => { open--; });
  page.on("requestfailed", (q) => { open--; if (!/net::ERR_ABORTED/.test(q.failure()?.errorText || "")) r.failed.push(`failed ${q.url().replace(BASE, "")} ${q.failure()?.errorText || ""}`.slice(0, 200)); });
  page.on("console", (m) => { if (m.type() === "error") r.consoleErrors.push(m.text().slice(0, 300)); });
  page.on("pageerror", (e) => r.pageErrors.push(String(e.message || e).slice(0, 300)));
  page.on("response", (res) => { if (res.status() >= 400 && !IGNORE_FAILED.some((re) => re.test(res.url()))) r.failed.push(`${res.status()} ${res.url().replace(BASE, "")}`.slice(0, 200)); });
  const t0 = Date.now();
  let s = null;
  try {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 60000 });
    // wait for the page itself (its heading, the not-found or the error screen), then until it has settled:
    // nothing loading on screen, the text unchanged over three looks, no request open
    let still = 0, prev = null;
    for (;;) {
      s = await page.evaluate(look).catch(() => s);
      const drawn = s && (s.notFound || s.error || s.h1);
      if (drawn && r.msDrawn === undefined) r.msDrawn = Date.now() - t0;
      if (drawn && !s.loading.length && open <= 0 && prev && prev.hash === s.hash && prev.h1 === s.h1) still++; else still = 0;
      if (still >= 3 || (s && s.error)) break;
      if (Date.now() - t0 > readyMs) { r.timedOut = true; break; }
      prev = s;
      await page.waitForTimeout(250);
    }
    r.msSettled = Date.now() - t0;
    if (args.shots) await page.screenshot({ path: path.join(OUT, `${name}.${theme}.${view.name}.png`), fullPage: false });
  } catch (e) { r.pageErrors.push("NAVIGATION: " + String(e.message || e).slice(0, 200)); }
  r.ms = Date.now() - t0;
  Object.assign(r, s ? { h1: s.h1, title: s.title, notFound: s.notFound, errorScreen: s.error, loading: s.loading, alerts: s.alerts, raw: s.raw, text: s.len, overflow: s.overflow, shell: s.shell, htmlClass: s.htmlClass } : {});
  await ctx.close();

  // ---- judgement
  const why = r.reasons;
  const missingOk = expect === "missing";
  const failed = r.failed.filter((f) => !(missingOk && /^404 \/(corpus|index|kg)\//.test(f)) && !(expect === "not-found" && /^404 \/this-route/.test(f)));
  const cons = r.consoleErrors.filter((c) => !(missingOk && NOT_FOUND_LOG.test(c)));
  if (r.pageErrors.length) why.push(`uncaught error: ${r.pageErrors[0]}`);
  if (!s) why.push("the page could not be read");
  else {
    if (r.errorScreen) why.push("the error screen is shown");
    if (expect === "not-found" && !r.notFound) why.push("the not-found screen is not shown");
    if (expect === "page" && r.notFound) why.push("the not-found screen is shown");
    if (!r.errorScreen && !r.notFound && !r.h1) why.push(r.timedOut ? `no heading after ${Math.round(readyMs / 1000)} s (the page was not drawn)` : "no heading");
    if (expect !== "not-found" && !bare && !r.errorScreen && !r.shell) why.push(LOCKED ? "no site header: the sign-in page or an access screen instead of the page" : "no site header");
    if (r.loading?.length) why.push(`still loading after ${Math.round(readyMs / 1000)} s: ${r.loading.join(" | ")}`);
    if (r.alerts?.length && !missingOk) why.push(`error message on the page: ${r.alerts[0]}`);
    if (r.raw && !/^\/(source|stage4)\//.test(route)) why.push(`raw link markup in the text: «${r.raw}»`);   // the data viewers show files as they are
    if ((r.overflow ?? 0) > 2) why.push(`sideways scroll of ${r.overflow} px`);
  }
  if (failed.length) why.push(`failed request: ${failed.slice(0, 3).join(" | ")}`);
  if (cons.length) why.push(`console error: ${cons.slice(0, 2).join(" | ")}`);
  // a known fault (an open finding of another package) is excused for exactly the reason it names, and reported
  if (job.known) {
    const k = job.known;
    r.known = why.filter((w) => w.includes(k.match));
    r.reasons = why.filter((w) => !w.includes(k.match));
  }
  r.ok = r.reasons.length === 0;
  return r;
}
function report(r, job, extra = "") {
  const k = job.known;
  const note = !r.ok ? `  ${r.reasons.join("; ")}` : k ? (r.known.length ? `  (known fault, ${k.why}: ${r.known.join("; ")})` : `  (the known fault "${k.match}" is no longer seen: take the note out of the address list)`) : "";
  console.log(`${r.ok ? "ok  " : "FAIL"} ${r.theme.padEnd(5)} ${r.view.padEnd(7)} ${String(r.ms).padStart(5)}ms ${r.route}${note}${extra}`);
}

const results = [];
const slow = [];
const TIMING = /^(still loading after|no heading after)/;
let next = 0;
await Promise.all(Array.from({ length: Math.min(CONC, jobs.length) }, async () => {
  while (next < jobs.length) {
    const job = jobs[next++];
    const r = await run(job, READY_MS);
    // a page that only ran out of time gets a second try at the end, alone and with twice the time (a busy machine)
    if (!r.ok && r.reasons.every((w) => TIMING.test(w))) { slow.push(job); console.log(`slow ${r.theme.padEnd(5)} ${r.view.padEnd(7)} ${String(r.ms).padStart(5)}ms ${r.route}  ${r.reasons.join("; ")} — tried again at the end`); continue; }
    results.push(r); report(r, job);
  }
}));
for (const job of slow) {
  const r = await run(job, READY_MS * 2);
  r.secondTry = true;
  results.push(r); report(r, job, r.ok ? "  (passed on the second, longer try: the page is slow here)" : "  (second try)");
}
await browser.close();

// ---- the list itself: samples that could not be found, route patterns no address opens, the expected count
const listProblems = [];
if (FULL) {
  if (EMPTY_ENTRIES || MISSING.length) listProblems.push(`${EMPTY_ENTRIES} address(es) could not be built — ${MISSING.length ? `sample missing: ${MISSING.join("; ")}` : "an entry of the list is empty"}`);
  for (const p of UNCOVERED) listProblems.push(`no address opens the route pattern ${p.pattern} (${p.file}): add one to scripts/qa/smoke.mjs`);
  if (args.expect !== undefined && Number(args.expect) !== ALL.length) listProblems.push(`the list has ${ALL.length} addresses, --expect says ${args.expect}`);
} else for (const m of MISSING) console.log(`note: sample missing (not tested in this run): ${m}`);
for (const p of listProblems) { console.log(`FAIL list  ${p}`); results.push({ route: "(the address list)", name: "list", ok: false, reasons: [p] }); }

results.sort((a, b) => a.route.localeCompare(b.route) || String(a.theme).localeCompare(String(b.theme)) || String(a.view).localeCompare(String(b.view)));
const bad = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ base: BASE, at: new Date().toISOString(), locked: !!LOCKED, browser: BROWSER, motion: MOTION, addresses: ALL.length, patterns: PATTERNS.length,
  uncovered: UNCOVERED.map((p) => p.pattern), missingSamples: MISSING, seconds: Math.round((Date.now() - t00) / 1000), total: results.length, failed: bad.length, results }, null, 1));
console.log(`\n${results.length - bad.length}/${results.length} passed → ${path.join(OUT, "report.json")}`);
process.exit(bad.length ? 1 : 0);
