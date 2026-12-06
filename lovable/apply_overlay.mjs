#!/usr/bin/env node
/**
 * Puts the current Vāṇī Atlas app (this repository) on top of a clone of the Lovable repository.
 * Run it through ./apply_overlay.sh. Idempotent: run it again after every change in kcke_corpus.
 *
 * What it does in <clone>:
 *   1. copies the app source      src/lib, src/components, src/features, src/App.tsx, src/vite-env.d.ts, src/index.css
 *                                 (index.css loses its own `@import "tailwindcss";` line — src/styles.css imports Tailwind)
 *   2. copies small public assets everything in public/ EXCEPT corpus/ index/ kg/ pagefind/ (data is proxied), og/ (link-
 *                                 preview pictures that name what is inside: the locked site shows none) and _redirects
 *   3. installs lovable/overlay/** (TanStack routes, data proxy, router options, styles entry, .env.example) and
 *      records in src/vani/data-ref.ts the newest PUSHED commit that changed a data folder, so the release reads exactly
 *      the data it was synced with (--no-pin leaves it following the branch; --data-ref <40-hex commit> names one)
 *   4. merges our dependencies into package.json (Lovable's versions of anything it already has are kept)
 *   5. relaxes the few tsconfig flags our code was not written for, and keeps prettier / eslint off our folders
 *   6. removes files that an EARLIER run installed and that no longer exist in the source (tracked in .vani-overlay.json)
 * It never deletes or overwrites a file that Lovable owns unless that file is listed in OVERLAY_REPLACES below.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, "..");
const OVERLAY = path.join(HERE, "overlay");
const argv = process.argv.slice(2);
const refAt = argv.indexOf("--data-ref");
const DATA_REF_ARG = refAt >= 0 ? argv[refAt + 1] : undefined;
if (refAt >= 0) argv.splice(refAt, 2);
const args = argv.filter((a) => !a.startsWith("--"));
const DRY = process.argv.includes("--dry-run");
const FORCE = process.argv.includes("--force");
const NO_PIN = process.argv.includes("--no-pin");
if (args.length !== 1) fail("usage: apply_overlay.sh <path-to-lovable-repo-clone> [--dry-run] [--no-install] [--force] [--no-pin | --data-ref <commit>]");
const DEST = path.resolve(args[0]);

const MANIFEST = ".vani-overlay.json";
/** public/ folders that stay in the data repository and are served through the proxy. */
const DATA_DIRS = ["corpus", "index", "kg", "pagefind"];
/** public/ files that make no sense on Lovable (Netlify-style SPA fallback: TanStack Start answers every path). */
const PUBLIC_SKIP = new Set(["_redirects"]);
/**
 * public/ folders the locked site must not serve: og/ holds the link-preview pictures of an open build, and they name
 * what is inside (the books, "the complete teachings …"). By the owner's decision (6 Dec 2026) a visitor learns nothing
 * about the inside before being let in, and the published site links to none of them. An earlier run's copies are
 * removed (step 6).
 */
const PUBLIC_SKIP_DIRS = new Set(["og"]);
const PUBLIC_MAX_BYTES = 5 * 1024 * 1024;
/** A top-level public/ folder beyond these limits is data, not an asset folder: it is skipped (and reported). */
const PUBLIC_DIR_MAX_FILES = 200;
const PUBLIC_DIR_MAX_BYTES = 20 * 1024 * 1024;
/**
 * The ONLY Lovable template files the overlay replaces, with the sha256 of the template version each overlay file was
 * derived from (Lovable repository commit 0034280 / 7b8f222). If Lovable changes one of them later, the script stops
 * instead of silently undoing Lovable's change: port the change into lovable/overlay/<file>, add the new hash here
 * (or run once with --force). Every other file Lovable owns is never overwritten and never deleted.
 */
const OVERLAY_REPLACES = new Map([
  ["src/router.tsx", ["5beed290518eaf596ea66202efb3a01f6bd8d97313563b87b2ec387f54f4ca08"]],
  ["src/routes/__root.tsx", ["f58d1947487ebcf16b288c0741220bce1b6331652b42455cc7d4d0d2d01ac4c0"]],
  ["src/routes/index.tsx", ["32fe75b7e5dab9fd613e66f9b4853b614e31fb5ccf89a04d98e5d88454986166"]],
  ["src/styles.css", ["2f104a29293b3fa9e3df9529a4980a0b3aa7949963cad1c2129b44a5194aab60"]],
  ["public/robots.txt", ["a3d27b3ca5ce32341fa9f96f01169b521b1657c05d1860c45d1e53a6258e9e8b"]],
]);
/** Never written to, whatever the source tree contains. */
const PROTECTED = [/^src\/components\/ui\//, /^src\/routeTree\.gen\.ts$/, /^supabase\//, /^drizzle\//, /^\.lovable\//, /^AGENTS\.md$/, /^bun\.lock$/, /^bunfig\.toml$/, /^src\/integrations\//, /^\.env$/, /^\.env\.(?!example$)/, /^src\/(server|start)\.ts$/, /^vite\.config\.ts$/, /^components\.json$/];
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
{
  // Small static assets only. Data folders (and their scratch copies such as pagefind.tmp/, index.old/) stay in
  // kcke_corpus; so does any folder that is too big to be an asset folder — whatever it is called.
  const isData = (top) => DATA_DIRS.some((d) => top === d || top.startsWith(`${d}.`) || top.startsWith(`${d}-`) || top.startsWith(`${d}_`));
  const byTop = new Map();
  for (const rel of walk(path.join(SRC, "public"))) {
    const top = rel.split("/")[0];
    if (isData(top) || top.startsWith(".") || /\.(tmp|bak|old)$/.test(top) || PUBLIC_SKIP.has(rel) || PUBLIC_SKIP_DIRS.has(top)) continue;
    const abs = path.join(SRC, "public", rel);
    let size = 0;
    try { size = fs.statSync(abs).size; } catch { continue; } // vanished while we were looking: the tree is being edited
    if (size > PUBLIC_MAX_BYTES) { skippedPublic.push(rel); continue; }
    if (!byTop.has(top)) byTop.set(top, []);
    byTop.get(top).push({ rel, abs, size });
  }
  for (const [top, files] of byTop) {
    const bytes = files.reduce((n, f) => n + f.size, 0);
    if (files.length > PUBLIC_DIR_MAX_FILES || bytes > PUBLIC_DIR_MAX_BYTES) { skippedPublic.push(`${top}/ (${files.length} files, ${(bytes / 1048576).toFixed(1)} MB)`); continue; }
    for (const f of files) add(`public/${f.rel}`, f.abs);
  }
}
for (const rel of walk(OVERLAY)) add(rel, path.join(OVERLAY, rel)); // the overlay wins over anything copied above

/* ---------- 3b: the data snapshot of this release ---------- */
/** Folders the site reads through the data proxy (see overlay/src/vani/server/data-proxy.ts). */
const DATA_PATHS = ["public/index", "public/corpus", "public/kg", "public/pagefind", "data/stage4"];
const DATA_REF_FILE = "src/vani/data-ref.ts";
const pinNotes = [];
function dataCommit() {
  if (NO_PIN) { pinNotes.push("--no-pin: the release follows the data branch (a changed file can take up to a day to reach readers)"); return null; }
  if (DATA_REF_ARG !== undefined) {
    if (!/^[0-9a-f]{40}$/.test(DATA_REF_ARG)) fail("--data-ref takes a full 40-character commit id (for a branch or tag set the DATA_REF setting on the host instead)");
    return DATA_REF_ARG;
  }
  const git = (...a) => execFileSync("git", ["-C", SRC, ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  try {
    const upstream = git("rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"); // what GitHub has, as of the last push / fetch
    const sha = git("log", "-1", "--format=%H", upstream, "--", ...DATA_PATHS);
    if (!/^[0-9a-f]{40}$/.test(sha)) { pinNotes.push(`no pushed commit on ${upstream} touches the data folders — the release follows the branch`); return null; }
    const unpushed = Number(git("rev-list", "--count", `${upstream}..HEAD`, "--", ...DATA_PATHS)) || 0;
    if (unpushed) pinNotes.push(`${unpushed} local commit(s) that change data are NOT pushed: this release reads the last pushed data (${sha.slice(0, 12)}). Push kcke_corpus and run the sync again.`);
    const dirty = git("status", "--porcelain", "--", ...DATA_PATHS).split("\n").filter(Boolean).length;
    if (dirty) pinNotes.push(`${dirty} data file(s) have uncommitted changes: this release reads the committed versions (${sha.slice(0, 12)}).`);
    return sha;
  } catch {
    pinNotes.push("git could not name the pushed data commit (no upstream branch?) — the release follows the branch");
    return null;
  }
}
const DATA_COMMIT = dataCommit();
if (!plan.has(DATA_REF_FILE)) fail(`${DATA_REF_FILE} is missing from lovable/overlay`);
plan.get(DATA_REF_FILE).transform = (ts) => {
  const line = /^export const BUILD_DATA_REF: string \| null = null;$/m;
  if (!line.test(ts)) fail(`${DATA_REF_FILE}: the line  export const BUILD_DATA_REF: string | null = null;  was not found`);
  return DATA_COMMIT ? ts.replace(line, `export const BUILD_DATA_REF: string | null = "${DATA_COMMIT}";`) : ts;
};

/* ---------- guards ---------- */
const sha = (buf) => createHash("sha256").update(buf).digest("hex");
const previous = exists(path.join(DEST, MANIFEST)) ? JSON.parse(fs.readFileSync(path.join(DEST, MANIFEST), "utf8")) : { files: [] };
const ours = new Set(previous.files);
const replacedNow = {};
function render({ from, transform }) {
  const buf = fs.readFileSync(from);
  return transform ? Buffer.from(transform(buf.toString("utf8")), "utf8") : buf;
}
for (const [dest, item] of plan) {
  if (PROTECTED.some((re) => re.test(dest))) fail(`refusing to write the protected path ${dest}`);
  const abs = path.join(DEST, dest);
  const next = render(item);
  if (OVERLAY_REPLACES.has(dest)) {
    // allowed when the file is the template version we derived from, what we wrote last time, or already up to date
    replacedNow[dest] = sha(next);
    if (!exists(abs)) continue;
    const cur = sha(fs.readFileSync(abs));
    const known = [...OVERLAY_REPLACES.get(dest), previous.replaced?.[dest], replacedNow[dest]];
    if (!known.includes(cur) && !FORCE) fail(`${dest} was changed in the Lovable repository since the overlay was written.\n  Port that change into lovable/overlay/${dest} (and add sha256 ${cur} to OVERLAY_REPLACES), or re-run with --force to overwrite it.`);
    continue;
  }
  // a file that exists in the clone and that we did not install earlier = Lovable's own: never overwrite it
  if (exists(abs) && !ours.has(dest) && !fs.readFileSync(abs).equals(next)) fail(`${dest} already exists in the Lovable repository and is not ours — rename it in kcke_corpus (or add it to OVERLAY_REPLACES)`);
}

/* ---------- write ---------- */
let written = 0, unchanged = 0, removed = 0;
const touched = [];
for (const [dest, item] of plan) {
  const abs = path.join(DEST, dest);
  const data = render(item);
  if (exists(abs) && fs.readFileSync(abs).equals(data)) { unchanged++; continue; }
  written++;
  touched.push(`${exists(abs) ? "M" : "A"} ${dest}`);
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
  touched.push(`D ${old}`);
  if (DRY) continue;
  fs.rmSync(abs);
  for (let dir = path.dirname(abs); dir !== DEST && dir.startsWith(DEST) && fs.readdirSync(dir).length === 0; dir = path.dirname(dir)) fs.rmdirSync(dir);
}

/* ---------- 4: package.json ---------- */
const srcPkg = JSON.parse(fs.readFileSync(path.join(SRC, "package.json"), "utf8"));
const pkgBefore = JSON.stringify(destPkg);
const has = (name) => destPkg.dependencies?.[name] ?? destPkg.devDependencies?.[name];
/** Dependencies an earlier run added: they are ours to update or remove; everything else in package.json is Lovable's. */
const lastDeps = previous.deps && !Array.isArray(previous.deps) ? previous.deps : {};
const oursDeps = new Set(Object.keys(lastDeps).filter((name) => has(name) === lastDeps[name])); // Lovable changed the range -> it is Lovable's now
const nowOurs = new Map();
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
  nowOurs.set(name, version);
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
  // Edited as TEXT so Lovable's formatting (and any comments) survive: only the flag values and the lib line change.
  const p = path.join(DEST, "tsconfig.json");
  const raw = fs.readFileSync(p, "utf8");
  let next = raw;
  for (const [flag, value] of Object.entries(TS_RELAX)) next = next.replace(new RegExp(`("${flag}"\\s*:\\s*)(true|false)`), `$1${value}`);
  next = next.replace(/("lib"\s*:\s*)\[[^\]]*\]/, `$1${JSON.stringify(TS_LIB).replace(/,/g, ", ")}`);
  if (!/"lib"\s*:/.test(next)) notes.push('tsconfig.json has no "lib" entry — the app needs ES2023 (Array.prototype.toSorted & co.)');
  if (next !== raw && !DRY) fs.writeFileSync(p, next);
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
const manifest = JSON.stringify({ note: "Files installed by kcke_corpus/lovable/apply_overlay.sh. Do not edit by hand.", files: [...plan.keys()].sort(), replaced: replacedNow, deps: Object.fromEntries([...nowOurs].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) }, null, 2) + "\n";
if (!DRY && (!exists(path.join(DEST, MANIFEST)) || fs.readFileSync(path.join(DEST, MANIFEST), "utf8") !== manifest)) fs.writeFileSync(path.join(DEST, MANIFEST), manifest);

console.log(`apply_overlay${DRY ? " (dry run)" : ""}: ${plan.size} files planned — ${written} written, ${unchanged} unchanged, ${removed} removed`);
console.log(`  data snapshot: ${DATA_COMMIT ? `commit ${DATA_COMMIT.slice(0, 12)} (newest pushed commit that changed a data folder)` : "none — follows the data branch"}`);
for (const n of pinNotes) console.log(`  NOTE: ${n}`);
if (touched.length && touched.length <= 40) for (const t of touched) console.log(`  ${t}`);
if (merged.length) console.log(`  package.json: added/changed ${merged.join(", ")}`);
if (kept.length) console.log(`  package.json: kept Lovable's version of ${kept.join("; ")}`);
if (skippedPublic.length) console.log(`  skipped in public/ (too large to be static assets — serve them through the data proxy): ${skippedPublic.join(", ")}`);
for (const n of notes) console.log(`  NOTE: ${n}`);
if (pkgChanged) console.log("  package.json changed -> the lockfile must be refreshed (bun install)");
fs.writeFileSync(path.join(HERE, ".last-run.json"), JSON.stringify({ pkgChanged, dest: DEST }) + "\n");
