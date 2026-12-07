#!/usr/bin/env node
/* Route check — every address an address builder makes leads to a page (finding A10a-19, the first step of a route
 * registry; no browser, no build, about a second).
 *
 *   node scripts/qa/routes_check.mjs [--list]
 *
 * The builders are the site's "single source of truth for links" (finding A10a-08): `to` (src/lib/refs.ts), `kgTo`
 * (src/lib/kg.ts), `songTo` (src/features/songs/lib.ts) and `s4To` (src/lib/stage4.ts). Each is loaded from the
 * TypeScript source as it is (jiti, already among the build's own packages), every builder is called with sample
 * arguments — every value of a parameter that has a fixed set of values (the catalogues, the kinds, the views…), with
 * and without the optional ones — and the path of each address (no query, no #fragment) must match a route pattern of
 * the route tables (src/components/Site.tsx, src/features/**\/routes.tsx), read the way scripts/qa/smoke.mjs reads
 * them. The catch-all not-found route and the "one level up" redirects of Site.tsx do not count as pages.
 *
 * The menus are checked the same way (src/components/shell/nav.ts — the header menu, the phone sheet, the footer and
 * the command palette are drawn from NAV_GROUPS, the tab bar from TABS): every entry and sub-page link leads to a page
 * and every menu page lights a tab. That a pattern no address of the page test opens fails is scripts/qa/smoke.mjs's.
 *
 * Fails (exit 1) when an address matches no page, when a builder was added that this check cannot call (add its
 * samples below), or when a builder object cannot be found. `--list` also prints every address and its pattern, and
 * the patterns no builder reaches (for information: many pages are opened only from inside another, or by an id).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const LIST = process.argv.includes("--list");
if (process.argv.includes("--help")) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0]); process.exit(0); }

/* ------------------------------------------------------------ route patterns (as scripts/qa/smoke.mjs reads them) */
function routeFiles() {
  const out = [path.join(ROOT, "src/components/Site.tsx")];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name === "routes.tsx") out.push(p); } };
  walk(path.join(ROOT, "src/features"));
  return out;
}
function routePatterns() {
  const pats = new Map();
  for (const file of routeFiles()) {
    const src = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const keys = [...src.matchAll(/^\s*(\w+):\s*lazy\(/gm)].map((m) => m[1]);
    for (const m of src.matchAll(/\bpath:\s*(["'`])([^"'`]*)\1/g)) {
      const raw = m[2];
      const expanded = /\$\{\w+\}/.test(raw) ? (keys.length ? keys.map((k) => raw.replace(/\$\{\w+\}/g, k)) : [raw.replace(/\$\{(\w+)\}/g, ":$1")]) : [raw];
      for (const p of expanded) {
        const segs = p.split("/");
        const opt = segs.findIndex((s) => /^:\w+\?$/.test(s));
        const variants = opt < 0 ? [p] : [segs.slice(0, opt).join("/") || "/", segs.map((s, i) => (i === opt ? s.slice(0, -1) : s)).join("/")];
        for (const v of variants) if (v !== "*" && !pats.has(v)) pats.set(v, path.relative(ROOT, file));
      }
    }
  }
  return pats;
}
const score = (p) => { const segs = p.split("/"); let s = segs.length + (segs.includes("*") ? -2 : 0); for (const g of segs) if (g !== "*") s += g.startsWith(":") ? 3 : g === "" ? 1 : 10; return s; };
const matcher = (p) => {
  let re = "^";
  for (const g of p.split("/").filter(Boolean)) re += g === "*" ? "(?:/.*)?" : g.startsWith(":") ? "/[^/]+" : "/" + g.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(re + "/?$");
};
const PATTERNS = [...routePatterns().entries()].map(([pattern, file]) => ({ pattern, file, re: matcher(pattern), score: score(pattern) }));
function patternOf(address) {
  let p = address.split("?")[0].split("#")[0];
  try { p = decodeURI(p); } catch { /* keep it encoded */ }
  return PATTERNS.filter((x) => x.re.test(p)).sort((a, b) => b.score - a.score)[0] ?? null;
}

/* ------------------------------------------------------------ the builders, from the TypeScript source */
const require = createRequire(path.join(ROOT, "package.json"));
const { createJiti } = require("jiti");
const jiti = createJiti(import.meta.url, { alias: { "@": path.join(ROOT, "src") }, interopDefault: true });
/** the string values of `export type Name = "a" | "b"` in a source file */
function unionOf(file, name) {
  const src = fs.readFileSync(path.join(ROOT, file), "utf8");
  const m = new RegExp(`type\\s+${name}\\s*=\\s*([^;]+);`).exec(src);
  const vals = m ? [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]) : [];
  if (!vals.length) throw new Error(`${file}: type ${name} not found, or it has no string values`);
  return vals;
}
const ID = "BG_2_13", DATE = "1970-03-05";
const kgKinds = unionOf("src/lib/kg.ts", "KgKind"), catalogues = unionOf("src/lib/kg.ts", "CatalogName");
const s4Kinds = unionOf("src/lib/stage4.ts", "S4Kind"), s4Keys = unionOf("src/lib/stage4.ts", "S4CollectionKey");
const each = (vals, f) => vals.map(f);
/** Sample arguments per builder: a list of argument lists. A builder with parameters that is not listed here fails the
 *  check (its samples have to be written down — that is how a new builder is noticed). */
const SAMPLES = {
  to: {
    book: [["BG"]], chapter: [["BG_2"], ["SB_1_02"], ["CC_MADHYA_20"]], verse: [[ID]], compare: [[ID]],
    proseBook: [["NOD"]], proseChapter: [["NOD", "NOD_01"]], lecture: [["660219_BG_UNKNOWN_NEW_YORK"], ["660219_BG_UNKNOWN_NEW_YORK", 3]],
    letter: [["L_690101"]], person: [["satsvarupa"]], place: [["vrndavana"]], day: [[DATE]], word: [["kṛṣṇa"], ["a/b c"]],
    search: [[], ["kṛṣṇa consciousness"]], meaning: [[], ["what is the soul"]],
    exploreView: each(["atlas", "heat", "trends", "flows", "words"], (v) => [v]),
    source: [[], [""], ["verses/BG/BG_2_13.json"], ["verses"]],
    song: [["jaya_radha_madhava"]], stage4: each(s4Kinds, (k) => [k, ID]), journey: [["the-first-year"]],
    constellation: [[], ["verse", ID]],
  },
  kgTo: {
    concept: [["krsna"], ["a/b c"]], domain: [["devotion"]], unit: each(kgKinds, (k) => [k, ID]),
    catalog: [...each(catalogues, (c) => [c]), ...each(catalogues, (c) => [c, "1970"])],
  },
  songTo: {
    library: [[], ["books"], ["authors"], ["az"]], song: [["jaya_radha_madhava"], ["jaya_radha_madhava", "gitavali", 2]],
    book: [["gitavali"]], author: [["bhaktivinoda"], [null]], raga: [["bhairavi"]], mood: [["longing"]],
  },
  s4To: { collection: each(s4Keys, (k) => [k]), item: each(s4Kinds, (k) => [k, ID]) },
};
const SOURCES = { to: "src/lib/refs.ts", kgTo: "src/lib/kg.ts", songTo: "src/features/songs/lib.ts", s4To: "src/lib/stage4.ts" };

/* ------------------------------------------------------------ the check */
const problems = [], seen = new Map(), lines = [];
let builders = 0, addresses = 0;
for (const [obj, file] of Object.entries(SOURCES)) {
  let mod;
  try { mod = await jiti.import(path.join(ROOT, file)); } catch (e) { problems.push(`${file}: cannot be loaded (${String(e?.message ?? e).split("\n")[0]})`); continue; }
  const b = mod?.[obj];
  if (!b || typeof b !== "object") { problems.push(`${file}: no builder object \`${obj}\``); continue; }
  for (const [name, fn] of Object.entries(b)) {
    if (typeof fn !== "function") continue;
    builders++;
    const calls = SAMPLES[obj]?.[name] ?? (fn.length === 0 ? [[]] : null);
    if (!calls) { problems.push(`${obj}.${name} (${file}) takes arguments and has no samples in scripts/qa/routes_check.mjs — add them`); continue; }
    for (const args of calls) {
      let out;
      try { out = fn(...args); } catch (e) { problems.push(`${obj}.${name}(${args.map((a) => JSON.stringify(a)).join(", ")}) throws: ${e?.message ?? e}`); continue; }
      addresses++;
      const shown = `${obj}.${name}(${args.map((a) => JSON.stringify(a)).join(", ")})`;
      if (typeof out !== "string" || !out.startsWith("/")) { problems.push(`${shown} gives ${JSON.stringify(out)}, not an address of the site`); continue; }
      const hit = patternOf(out);
      if (!hit) { problems.push(`${shown} → ${out}: no page has this address (no route pattern matches)`); continue; }
      seen.set(hit.pattern, (seen.get(hit.pattern) ?? 0) + 1);
      lines.push(`  ${shown.padEnd(58)} ${out.padEnd(48)} ${hit.pattern}`);
    }
  }
  for (const name of Object.keys(SAMPLES[obj] ?? {})) if (typeof b[name] !== "function") problems.push(`samples for ${obj}.${name}, which ${file} no longer has — remove them`);
}

/* ------------------------------------------------------------ the menus (src/components/shell/nav.ts)
   The header menu, the phone sheet, the footer and the command palette are all drawn from NAV_GROUPS, the tab bar from
   TABS: every entry and sub-page link must lead to a page, and every menu page must light a tab of the bottom bar. */
let menuEntries = 0;
try {
  const nav = await jiti.import(path.join(ROOT, "src/components/shell/nav.ts"));
  const check = (where, address) => {
    menuEntries++;
    if (typeof address !== "string" || !address.startsWith("/")) { problems.push(`${where}: ${JSON.stringify(address)} is not an address of the site`); return; }
    const hit = patternOf(address);
    if (!hit) { problems.push(`${where} → ${address}: no page has this address`); return; }
    seen.set(hit.pattern, (seen.get(hit.pattern) ?? 0) + 1);
    lines.push(`  ${where.padEnd(58)} ${address.padEnd(48)} ${hit.pattern}`);
  };
  if (!Array.isArray(nav.NAV_GROUPS) || !nav.NAV_GROUPS.length) problems.push("src/components/shell/nav.ts: no NAV_GROUPS");
  for (const g of nav.NAV_GROUPS ?? []) for (const it of g.items ?? []) {
    check(`menu ${g.id} › ${it.label}`, it.to);
    if (typeof nav.tabOf === "function" && typeof it.to === "string" && !nav.tabOf(it.to.split("?")[0])) problems.push(`menu ${g.id} › ${it.label} (${it.to}) lights no tab of the bottom bar`);
    for (const c of it.children ?? []) check(`menu ${g.id} › ${it.label} › ${c.label}`, c.to);
  }
  for (const t of nav.TABS ?? []) check(`tab ${t.id}`, t.to);
} catch (e) { problems.push(`src/components/shell/nav.ts: cannot be loaded (${String(e?.message ?? e).split("\n")[0]})`); }

if (LIST) {
  console.log("Addresses and the pattern each opens:");
  for (const l of lines) console.log(l);
  const unreached = PATTERNS.filter((p) => !seen.has(p.pattern));
  console.log(`\nPatterns no builder reaches (${unreached.length}; for information):`);
  for (const p of unreached.sort((a, b) => a.pattern.localeCompare(b.pattern))) console.log(`  ${p.pattern.padEnd(44)} ${p.file}`);
  console.log("");
}
console.log(`routes_check: ${builders} builders, ${addresses} addresses, ${menuEntries} menu and tab entries, ${PATTERNS.length} route patterns, ${seen.size} patterns reached — ${problems.length ? `${problems.length} problem(s)` : "every address leads to a page"}`);
for (const p of problems) console.log(`  ✗ ${p}`);
process.exit(problems.length ? 1 : 0);
