#!/usr/bin/env node
/**
 * Puts the current Vāṇī Atlas app (this repository) on top of a clone of the Lovable repository.
 * Run it through ./apply_overlay.sh. Idempotent: run it again after every change in kcke_corpus.
 *
 * What it does in <clone>:
 *   1. copies the app source      src/lib, src/components, src/features, src/App.tsx, src/vite-env.d.ts, src/index.css
 *                                 (index.css loses its own `@import "tailwindcss";` line — src/styles.css imports Tailwind)
 *   2. copies small public assets everything in public/ EXCEPT corpus/ index/ kg/ pagefind/ (data is proxied) and _redirects
 *   3. installs lovable/overlay/** (TanStack routes, data proxy, router options, styles entry, .env.example)
 *   4. merges our dependencies into package.json (Lovable's versions of anything it already has are kept)
 *   5. relaxes the few tsconfig flags our code was not written for, and keeps prettier / eslint off our folders
 *   6. removes files that an EARLIER run installed and that no longer exist in the source (tracked in .vani-overlay.json)
 * It never deletes or overwrites a file that Lovable owns unless that file is listed in OVERLAY_REPLACES below.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, "..");
const OVERLAY = path.join(HERE, "overlay");
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const DRY = process.argv.includes("--dry-run");
if (args.length !== 1) fail("usage: apply_overlay.sh <path-to-lovable-repo-clone> [--dry-run] [--no-install]");
const DEST = path.resolve(args[0]);

const MANIFEST = ".vani-overlay.json";
/** public/ folders that stay in the data repository and are served through the proxy. */
const DATA_DIRS = ["corpus", "index", "kg", "pagefind"];
/** public/ files that make no sense on Lovable (Netlify-style SPA fallback: TanStack Start answers every path). */
const PUBLIC_SKIP = new Set(["_redirects"]);
const PUBLIC_MAX_BYTES = 5 * 1024 * 1024;
/** Lovable template files the overlay is allowed to replace (everything else Lovable-owned is left alone). */
const OVERLAY_REPLACES = new Set(["src/router.tsx", "src/routes/__root.tsx", "src/routes/index.tsx", "src/styles.css", "public/robots.txt"]);
/** Never written to, whatever the source tree contains. */
const PROTECTED = [/^src\/components\/ui\//, /^src\/routeTree\.gen\.ts$/, /^supabase\//, /^drizzle\//, /^\.lovable\//, /^AGENTS\.md$/, /^bun\.lock$/, /^src\/integrations\//];
const JUNK = /(^|\/)(\.DS_Store|node_modules|dist|__smoke[^/]*|[^/]*\.tsbuildinfo|[^/]*\.log)(\/|$)/;

/** package.json: packages from OUR devDependencies that the app imports at runtime. */
const RUNTIME_FROM_DEV = ["world-atlas"];
/** package.json: never taken from us (the Lovable template brings its own toolchain). */
const NEVER_MERGE = new Set(["vite", "typescript", "tailwindcss", "@tailwindcss/vite", "@vitejs/plugin-react", "vite-plugin-pwa", "pagefind", "@types/node", "@types/react", "@types/react-dom"]);
/** package.json: here OUR version wins even though Lovable has the package (see docs/LOVABLE_DEPLOY.md). */
const OURS_WINS = new Set(["lucide-react"]);
/** tsconfig flags of the Lovable template that the app (written under plain `strict`) does not satisfy. */
const TS_RELAX = { noUncheckedIndexedAccess: false, exactOptionalPropertyTypes: false, noPropertyAccessFromIndexSignature: false, noImplicitReturns: false, noImplicitOverride: false, noFallthroughCasesInSwitch: false, noUncheckedSideEffectImports: false };
const TS_LIB = ["ES2023", "DOM", "DOM.Iterable"];
const IGNORE_BEGIN = "# >>> vani-overlay (managed by kcke_corpus/lovable/apply_overlay.sh)";
const IGNORE_END = "# <<< vani-overlay";
/** Kept in kcke_corpus' own code style: prettier / eslint of the Lovable template must not rewrite them. */
const OUR_CODE = ["src/features", "src/App.tsx", "src/index.css", "src/vite-env.d.ts"];

function fail(msg) { console.error(`apply_overlay: ${msg}`); process.exit(1); }
const posix = (p) => p.split(path.sep).join("/");
const exists = (p) => fs.existsSync(p);
function walk(dir, base = dir, out = []) {
  if (!exists(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    const rel = posix(path.relative(base, abs));
    if (JUNK.test(rel)) continue;
    if (e.isDirectory()) walk(abs, base, out);
    else if (e.isFile()) out.push(rel);
  }
  return out;
}

/* ---------- sanity ---------- */
if (!exists(path.join(DEST, "package.json")) || !exists(path.join(DEST, "src/routes/__root.tsx"))) fail(`${DEST} does not look like the Lovable (TanStack Start) repository`);
if (path.resolve(DEST) === SRC || DEST.startsWith(SRC + path.sep)) fail("the target must be a clone of the Lovable repository, outside kcke_corpus");
const destPkg = JSON.parse(fs.readFileSync(path.join(DEST, "package.json"), "utf8"));
if (!destPkg.dependencies?.["@tanstack/react-start"]) fail(`${DEST}/package.json has no @tanstack/react-start — wrong repository?`);
if (exists(path.join(SRC, "src/components/ui")) && fs.statSync(path.join(SRC, "src/components/ui")).isDirectory()) fail("kcke_corpus now has a src/components/ui/ FOLDER: it would collide with Lovable's shadcn components");

/* ---------- 1–3: the file plan  (dest path -> { from, transform? }) ---------- */
const plan = new Map();
const add = (dest, from, transform) => plan.set(dest, { from, transform });
for (const dir of ["src/lib", "src/components", "src/features"]) for (const rel of walk(path.join(SRC, dir))) add(`${dir}/${rel}`, path.join(SRC, dir, rel));
for (const f of ["src/App.tsx", "src/vite-env.d.ts"]) add(f, path.join(SRC, f));
add("src/index.css", path.join(SRC, "src/index.css"), (css) => {
  const lines = css.split("\n");
  const hits = lines.filter((l) => /^\s*@import\s+["']tailwindcss["']\s*;\s*$/.test(l)).length;
  if (hits !== 1) fail(`src/index.css: expected exactly one line  @import "tailwindcss";  (found ${hits}) — adjust lovable/overlay/src/styles.css and this script`);
  return lines.map((l) => (/^\s*@import\s+["']tailwindcss["']\s*;\s*$/.test(l) ? '/* @import "tailwindcss" lives in ./styles.css (removed here by kcke_corpus/lovable/apply_overlay.sh) */' : l)).join("\n");
});
const skippedPublic = [];
for (const rel of walk(path.join(SRC, "public"))) {
  const top = rel.split("/")[0];
  if (DATA_DIRS.includes(top) || PUBLIC_SKIP.has(rel)) continue;
  const abs = path.join(SRC, "public", rel);
  if (fs.statSync(abs).size > PUBLIC_MAX_BYTES) { skippedPublic.push(rel); continue; }
  add(`public/${rel}`, abs);
}
for (const rel of walk(OVERLAY)) add(rel, path.join(OVERLAY, rel)); // the overlay wins over anything copied above

/* ---------- guards ---------- */
const previous = exists(path.join(DEST, MANIFEST)) ? JSON.parse(fs.readFileSync(path.join(DEST, MANIFEST), "utf8")) : { files: [] };
const ours = new Set(previous.files);
for (const dest of plan.keys()) {
  if (PROTECTED.some((re) => re.test(dest))) fail(`refusing to write the protected path ${dest}`);
  // a file that exists in the clone, that we did not install earlier and that we may not replace = Lovable's own
  if (exists(path.join(DEST, dest)) && !ours.has(dest) && !OVERLAY_REPLACES.has(dest)) {
    const same = fs.readFileSync(path.join(DEST, dest)).equals(render(plan.get(dest)));
    if (!same) fail(`${dest} already exists in the Lovable repository and is not ours — rename it in kcke_corpus or add it to OVERLAY_REPLACES`);
  }
}
function render({ from, transform }) {
  const buf = fs.readFileSync(from);
  return transform ? Buffer.from(transform(buf.toString("utf8")), "utf8") : buf;
}

/* ---------- write ---------- */
let written = 0, unchanged = 0, removed = 0;
for (const [dest, item] of plan) {
  const abs = path.join(DEST, dest);
  const data = render(item);
  if (exists(abs) && fs.readFileSync(abs).equals(data)) { unchanged++; continue; }
  written++;
  if (DRY) continue;
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, data);
}
// 6: files a previous run installed that are gone from the source
for (const old of previous.files) {
  if (plan.has(old) || PROTECTED.some((re) => re.test(old))) continue;
  const abs = path.join(DEST, old);
  if (!exists(abs)) continue;
  removed++;
  if (DRY) continue;
  fs.rmSync(abs);
  for (let dir = path.dirname(abs); dir !== DEST && dir.startsWith(DEST) && fs.readdirSync(dir).length === 0; dir = path.dirname(dir)) fs.rmdirSync(dir);
}

/* ---------- 4: package.json ---------- */
const srcPkg = JSON.parse(fs.readFileSync(path.join(SRC, "package.json"), "utf8"));
const pkgBefore = JSON.stringify(destPkg);
const has = (name) => destPkg.dependencies?.[name] ?? destPkg.devDependencies?.[name];
/** Dependencies an earlier run added: they are ours to update or remove; everything else in package.json is Lovable's. */
const oursDeps = new Set(previous.deps ?? []);
const nowOurs = new Set();
const merged = [], kept = [];
/**
 * `^15.0.1` -> `^15.0.0`. Lovable's bunfig.toml refuses any version published in the last 24 hours
 * (minimumReleaseAge), so a floor that names yesterday's release makes `bun install` fail. With the floor at the
 * major, bun takes the newest release that has passed the guard; bun.lock then pins the exact version.
 */
const floor = (range) => { const m = /^\^(\d+)\.\d+\.\d+$/.exec(range); return m && Number(m[1]) >= 1 ? `^${m[1]}.0.0` : range; };
function want(name, range, section) {
  if (NEVER_MERGE.has(name)) return;
  const version = floor(range);
  const current = has(name);
  if (current && !oursDeps.has(name) && !OURS_WINS.has(name)) { if (current !== range) kept.push(`${name} ${current} (ours: ${range})`); return; }
  nowOurs.add(name);
  if (current === version) return;
  const target = destPkg.devDependencies?.[name] !== undefined ? "devDependencies" : destPkg.dependencies?.[name] !== undefined ? "dependencies" : section;
  (destPkg[target] ??= {})[name] = version;
  merged.push(`${name}@${version}${current ? ` (was ${current})` : ""}`);
}
for (const [name, version] of Object.entries(srcPkg.dependencies ?? {})) want(name, version, "dependencies");
for (const [name, version] of Object.entries(srcPkg.devDependencies ?? {})) {
  if (RUNTIME_FROM_DEV.includes(name)) want(name, version, "dependencies");
  else if (name.startsWith("@types/")) want(name, version, "devDependencies");
}
// a dependency we added earlier and the app no longer uses
for (const name of oursDeps) {
  if (nowOurs.has(name) || OURS_WINS.has(name)) continue;
  for (const section of ["dependencies", "devDependencies"]) if (destPkg[section]?.[name] !== undefined) { delete destPkg[section][name]; merged.push(`${name} (removed)`); }
}
const sortKeys = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
if (destPkg.dependencies) destPkg.dependencies = sortKeys(destPkg.dependencies);
if (destPkg.devDependencies) destPkg.devDependencies = sortKeys(destPkg.devDependencies);
const pkgChanged = JSON.stringify(destPkg) !== pkgBefore;
if (pkgChanged && !DRY) fs.writeFileSync(path.join(DEST, "package.json"), JSON.stringify(destPkg, null, 2) + "\n");

/* ---------- 5: tsconfig, prettier, eslint ---------- */
const notes = [];
{
  const p = path.join(DEST, "tsconfig.json");
  const raw = fs.readFileSync(p, "utf8");
  let ts;
  try { ts = JSON.parse(raw); } catch { ts = null; notes.push("tsconfig.json is not plain JSON any more — relax these flags by hand: " + Object.keys(TS_RELAX).join(", ")); }
  if (ts) {
    const co = (ts.compilerOptions ??= {});
    const before = JSON.stringify(ts);
    for (const [flag, value] of Object.entries(TS_RELAX)) if (flag in co) co[flag] = value;
    co.lib = TS_LIB;
    if (JSON.stringify(ts) !== before && !DRY) fs.writeFileSync(p, JSON.stringify(ts, null, 2) + "\n");
  }
}
{
  const p = path.join(DEST, ".prettierignore");
  const cur = exists(p) ? fs.readFileSync(p, "utf8") : "";
  const ourFiles = [...plan.keys()].filter((d) => /^src\/(lib|components)\//.test(d) && !plan.get(d).from.startsWith(OVERLAY));
  const block = [IGNORE_BEGIN, "# kcke_corpus keeps its own code style; reformatting here would make every sync a huge diff", ...OUR_CODE, ...ourFiles, IGNORE_END].join("\n");
  const stripped = cur.includes(IGNORE_BEGIN) ? cur.slice(0, cur.indexOf(IGNORE_BEGIN)).trimEnd() + cur.slice(cur.indexOf(IGNORE_END) + IGNORE_END.length) : cur.trimEnd();
  const next = `${stripped.trimEnd()}\n${block}\n`;
  if (next !== cur && !DRY) fs.writeFileSync(p, next);
}
{
  const p = path.join(DEST, "eslint.config.js");
  const cur = exists(p) ? fs.readFileSync(p, "utf8") : "";
  const stock = '{ ignores: ["dist", ".output", ".vinxi", ".oj-cache"] },';
  const marker = "/* vani-overlay: kcke_corpus code keeps its own style */";
  const ourIgnores = ["src/features/**", "src/lib/**", "src/components/*.tsx", "src/components/shell/**", "src/App.tsx"];
  const ours2 = `{ ignores: ["dist", ".output", ".vinxi", ".oj-cache"] },\n  ${marker}\n  { ignores: ${JSON.stringify(ourIgnores)} },`;
  if (cur.includes(marker)) { /* already there */ }
  else if (cur.includes(stock)) { if (!DRY) fs.writeFileSync(p, cur.replace(stock, ours2)); }
  else notes.push("eslint.config.js changed upstream — add the kcke_corpus folders to its ignores by hand if `npm run lint` matters");
}

/* ---------- shadcn icons vs. our lucide-react ---------- */
try {
  const lucideDir = path.join(SRC, "node_modules/lucide-react");
  const dts = fs.readFileSync(path.join(lucideDir, "dist/lucide-react.d.ts"), "utf8");
  const used = new Set();
  for (const rel of walk(path.join(DEST, "src/components/ui"))) {
    const s = fs.readFileSync(path.join(DEST, "src/components/ui", rel), "utf8");
    for (const m of s.matchAll(/import\s+\{([^}]*)\}\s+from\s+["']lucide-react["']/g)) for (const n of m[1].split(",")) { const name = n.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0].trim(); if (name) used.add(name); }
  }
  const missing = [...used].filter((n) => !new RegExp(`\\b${n}\\b`).test(dts));
  if (missing.length) notes.push(`shadcn components use lucide icons that lucide-react ${srcPkg.dependencies["lucide-react"]} does not export: ${missing.join(", ")}`);
} catch { /* best effort */ }

/* ---------- manifest + report ---------- */
const manifest = JSON.stringify({ note: "Files installed by kcke_corpus/lovable/apply_overlay.sh. Do not edit by hand.", files: [...plan.keys()].sort(), deps: [...nowOurs].sort() }, null, 2) + "\n";
if (!DRY && (!exists(path.join(DEST, MANIFEST)) || fs.readFileSync(path.join(DEST, MANIFEST), "utf8") !== manifest)) fs.writeFileSync(path.join(DEST, MANIFEST), manifest);

console.log(`apply_overlay${DRY ? " (dry run)" : ""}: ${plan.size} files planned — ${written} written, ${unchanged} unchanged, ${removed} removed`);
if (merged.length) console.log(`  package.json: added/changed ${merged.join(", ")}`);
if (kept.length) console.log(`  package.json: kept Lovable's version of ${kept.join("; ")}`);
if (skippedPublic.length) console.log(`  skipped large public files (> ${PUBLIC_MAX_BYTES / 1024 / 1024} MB): ${skippedPublic.join(", ")}`);
for (const n of notes) console.log(`  NOTE: ${n}`);
if (pkgChanged) console.log("  package.json changed -> the lockfile must be refreshed (bun install)");
fs.writeFileSync(path.join(HERE, ".last-run.json"), JSON.stringify({ pkgChanged, dest: DEST }) + "\n");
