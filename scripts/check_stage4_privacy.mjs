#!/usr/bin/env node
/* Proof that no e-mail address can reach a page from a stage 4 file (audit A8b-02). Anyone may run it at any time:
 *
 *   node scripts/check_stage4_privacy.mjs                  the whole check (about a minute: reads the 5.7 GB of data/stage4 once)
 *   node scripts/check_stage4_privacy.mjs --json <file>    also write the inventory (counts and field paths; never an address)
 *   options  --stage4 <dir>       the stage 4 tree               (default data/stage4)
 *            --generated <a,b>    generated data the pages read  (default public/index,public/kg,public/pagefind)
 *            --dist <dir>         a build to search as well, for the addresses found in stage 4
 *            --skip-generated     only the stage 4 tree and the viewer
 *
 * What it proves, and how:
 *  1. Inventory. Every file under data/stage4 is read. A file with no at sign in it (@, ＠, ﹫, written out or \u-escaped)
 *     cannot hold an e-mail-like string. Every other file is parsed and every key and every value is searched, nested,
 *     running text included. Printed: counts by folder and by field path — never an address.
 *  2. The viewer. The only page that shows a raw stage 4 file is the raw-file viewer (src/features/pipeline/RawJson.tsx);
 *     it hands out what src/features/pipeline/redact.ts makes of a file. This check loads that very module and runs it over
 *     every file with an at sign, and proves of its output — the tree on screen, the text of Copy and of Download — that
 *     no e-mail-like string is left (written out or \u-escaped), that text and tree agree, and that a file with nothing to
 *     withhold is handed out unchanged.
 *  3. The code. Nothing else in src/ fetches or links a raw stage 4 file (the raw-file URL helpers are used only there).
 *  4. Generated data. public/index (the coverage tables included), public/kg and public/pagefind (gzip opened) hold no
 *     e-mail-like string and none of the addresses found in step 1.
 * The detector of this proof is broader than the pattern the viewer withholds by — any at sign with a character before it
 * and, after it, a dot followed by a letter before the next space or quotation mark — so a gap in the viewer's pattern
 * makes this check fail. Exit 0: proven. Exit 1: something can reach a page (paths are printed, values never).
 *
 * Since 7 Dec 2026 (A8b-24) the same proof covers user names in local file paths (C:\Users\<name>\…, /home/<name>/…; the
 * viewer replaces the name) and the keys the sync lists as private (public/index/privacy.json `stages.stage4.hideKeys`,
 * option --privacy; the viewer withholds their whole value): files holding either are read too, nothing of them may be
 * left in the tree, the Copy text or the download, and the generated data must hold no user folder.
 * Needs node 22.18 or later (it loads the TypeScript module directly).
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
const has = (name) => args.includes(name);
const STAGE4 = path.resolve(ROOT, opt("--stage4", "data/stage4"));
const GENERATED = has("--skip-generated") ? [] : opt("--generated", "public/index,public/kg,public/pagefind").split(",").filter(Boolean).map((d) => path.resolve(ROOT, d));
const DIST = opt("--dist", null);
const JSON_OUT = opt("--json", null);
const PRIVACY = path.resolve(ROOT, opt("--privacy", "public/index/privacy.json"));

process.removeAllListeners("warning");   // node's note that type stripping is new
let R;
try { R = await import(pathToFileURL(path.join(ROOT, "src/features/pipeline/redact.ts")).href); }
catch (e) { console.error(`cannot load src/features/pipeline/redact.ts (${e.message}). Node 22.18 or later is needed.`); process.exit(2); }

/* The detector of the proof: broader than R.S4_EMAIL_SOURCE (see the head of this file). */
const AT = "@＠﹫";
const BROAD = new RegExp(`[^\\s"${AT}][${AT}][^\\s"${AT}]*?\\.\\p{L}`, "u");
const NARROW = new RegExp(R.S4_EMAIL_SOURCE, "gu");
const AT_RAW = /@|\\u(?:0040|ff20|fe6b)|\xEF\xBC\xA0|\xEF\xB9\xAB/i;          // on the latin1 view of the bytes
const unescape = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
const leaksIn = (s) => BROAD.test(s) || BROAD.test(unescape(s));
/* user folders: the viewer's own pattern; a name it left in place (other than its own placeholder) is a leak */
const USER = new RegExp(R.S4_USER_PATH_SOURCE, "gi");
const USER_RAW = /(?:users|documents and settings|home)(?:\\\\|\/|\\u005c)/i;
const userLeak = (s) => R.s4HasUserPath(s) || R.s4HasUserPath(unescape(s).replace(/\\\\/g, "\\"));
let HIDE_KEYS = [];
try { const k = JSON.parse(fs.readFileSync(PRIVACY, "utf8"))?.stages?.stage4?.hideKeys; if (Array.isArray(k)) HIDE_KEYS = k.filter((x) => typeof x === "string" && x); }
catch { /* no privacy report yet: patterns only */ }
const keyedRaw = (latin) => HIDE_KEYS.some((k) => latin.includes(`"${k}"`));
/** Every string value that stands under a hidden key (at any depth below it), with its path. */
function* hiddenStrings(v, p = "", under = false) {
  if (typeof v === "string") { if (under && v !== "") yield [p, v]; return; }
  if (Array.isArray(v)) { for (const x of v) yield* hiddenStrings(x, `${p}[]`, under); return; }
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) yield* hiddenStrings(x, p ? `${p}.${k}` : k, under || HIDE_KEYS.includes(k));
}

const failures = [];
const fail = (what) => { failures.push(what); };
const rel = (p) => path.relative(ROOT, p);
function* walkFiles(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walkFiles(p); else if (e.isFile()) yield p;
  }
}
/** Every string of a parsed value (keys too), with its path (array positions as []). */
function* strings(v, p = "") {
  if (typeof v === "string") { yield [p, v]; return; }
  if (Array.isArray(v)) { for (const x of v) yield* strings(x, `${p}[]`); return; }
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { const q = p ? `${p}.${k}` : k; yield [`${q} (key)`, k]; yield* strings(x, q); }
}
const bump = (o, k, n = 1) => { o[k] = (o[k] ?? 0) + n; };

const t0 = Date.now();
const out = {
  checked: new Date().toISOString(), stage4: rel(STAGE4), viewerModule: "src/features/pipeline/redact.ts",
  files: 0, bytes: 0, byFolder: {}, withAtSign: 0, notJson: [],
  email: { files: 0, strings: 0, distinct: 0, byFolder: {}, byPath: {} },
  userPath: { files: 0, strings: 0, distinct: 0, byFolder: {}, byPath: {} }, hideKeys: HIDE_KEYS, hidden: { files: 0, values: 0 },
  viewer: { filesRun: 0, withheldFiles: 0, withheldPlaces: 0, unchanged: 0, layoutKept: 0, rewrittenWhole: 0, leaks: 0 },
  otherAtSigns: {}, code: { ok: true, files: [], masked: [] }, generated: {}, seconds: 0, ok: false,
};
const addresses = new Set();   // in memory only, to search the generated data for them; never printed or written
const accounts = new Set();    // the same for user names found in paths

/* ── 1 + 2: every stage 4 file ── */
if (!fs.existsSync(STAGE4)) { console.error(`no stage 4 tree at ${rel(STAGE4)}`); process.exit(2); }
for (const f of walkFiles(STAGE4)) {
  const buf = fs.readFileSync(f);
  const folder = path.relative(STAGE4, f).split(path.sep)[0];
  out.files += 1; out.bytes += buf.length; bump(out.byFolder, folder);
  const latin = buf.toString("latin1");
  const hasAt = AT_RAW.test(latin);
  if (!hasAt && !USER_RAW.test(latin) && !keyedRaw(latin)) continue;   // nothing the viewer withholds: handed out unchanged
  if (hasAt) out.withAtSign += 1;
  const text = buf.toString("utf8");
  let value;
  try { value = JSON.parse(text); } catch {
    out.notJson.push(rel(f));            // the viewer does not show it (it says "not served here"); report what it holds
    if (leaksIn(text)) fail(`${rel(f)}: not JSON, holds an e-mail-like string (the viewer would not show it, but the file is served)`);
    if (userLeak(text)) fail(`${rel(f)}: not JSON, holds a user folder (the viewer would not show it, but the file is served)`);
    continue;
  }
  // inventory of the original
  let fileHas = false, fileHasUser = false;
  const fileHidden = [...hiddenStrings(value)].length;
  if (fileHidden) { out.hidden.files += 1; out.hidden.values += fileHidden; }
  for (const [p, s] of strings(value)) {
    const found = s.match(NARROW) ?? [];
    const users = [...s.matchAll(USER)];
    if (users.length) { fileHasUser = true; out.userPath.strings += users.length; bump(out.userPath.byPath, p, users.length); for (const m of users) accounts.add(m[2].toLowerCase()); }
    if (found.length) { fileHas = true; out.email.strings += found.length; bump(out.email.byPath, p.replace(/\[\]/g, "[]"), found.length); for (const a of found) addresses.add(a.toLowerCase()); }
    else if (BROAD.test(s)) fail(`${rel(f)} ${p}: an e-mail-like string the viewer's pattern does not catch`);
    else if (/[@＠﹫]/u.test(s)) {
      for (const m of s.matchAll(/[@＠﹫]/gu)) bump(out.otherAtSigns, s.slice(Math.max(0, m.index - 12), m.index + 13).replace(/[\p{L}\p{N}]/gu, "x"));
    }
  }
  if (fileHas) { out.email.files += 1; bump(out.email.byFolder, folder); }
  if (fileHasUser) { out.userPath.files += 1; bump(out.userPath.byFolder, folder); }
  // what the viewer makes of it
  out.viewer.filesRun += 1;
  let r;
  try { r = R.s4Redact(text, HIDE_KEYS); } catch (e) { fail(`${rel(f)}: the viewer's redaction threw (${e.message})`); continue; }
  const shown = [...strings(r.value)];
  const leakShown = shown.find(([, s]) => leaksIn(s));
  if (leakShown) fail(`${rel(f)} ${leakShown[0]}: an e-mail-like string left in the tree on screen`);
  if (leaksIn(r.text)) fail(`${rel(f)}: an e-mail-like string left in the text of Copy / Download`);
  const userShown = shown.find(([, s]) => userLeak(s));
  if (userShown) fail(`${rel(f)} ${userShown[0]}: a user name in a path left in the tree on screen`);
  if (userLeak(r.text)) fail(`${rel(f)}: a user name in a path left in the text of Copy / Download`);
  const hiddenShown = [...hiddenStrings(r.value)].find(([, s]) => s !== R.S4_WITHHELD);
  if (hiddenShown) fail(`${rel(f)} ${hiddenShown[0]}: a key the sync lists as private shown with its value`);
  let parsedOut;
  try { parsedOut = JSON.parse(r.text); } catch { fail(`${rel(f)}: the text of Copy / Download is not JSON`); }
  if (parsedOut !== undefined) {
    if (!R.s4SameJson(parsedOut, r.value)) fail(`${rel(f)}: the text of Copy / Download differs from the tree on screen`);
    const leakParsed = [...strings(parsedOut)].find(([, s]) => leaksIn(s));
    if (leakParsed) fail(`${rel(f)} ${leakParsed[0]}: an e-mail-like string in the downloaded file once read`);
  }
  if (r.withheld.length) {
    out.viewer.withheldFiles += 1; out.viewer.withheldPlaces += r.withheld.length;
    if (r.text === R.s4RedactText(text, HIDE_KEYS)) out.viewer.layoutKept += 1; else out.viewer.rewrittenWhole += 1;
    const kinds = new Set(r.withheld.map((w) => w.kind));
    if ((kinds.has("email") && !fileHas) || (kinds.has("user") && !fileHasUser) || (kinds.has("hidden") && !fileHidden)) fail(`${rel(f)}: the viewer withheld something the inventory did not count`);
  } else {
    if (r.text !== text) fail(`${rel(f)}: nothing withheld, but the text handed out differs from the file`);
    if (fileHas || fileHasUser || fileHidden) fail(`${rel(f)}: holds an e-mail-like string, a user folder or a private key, but the viewer withheld nothing`);
    out.viewer.unchanged += 1;
  }
}
out.viewer.leaks = failures.length;
out.email.distinct = addresses.size;
out.userPath.distinct = accounts.size;

/* ── 3: the code — nothing else fetches or links a raw stage 4 file without the viewer's redaction ──
   Outside the viewer's own files, a file may reach raw stage 4 files only when it imports the redaction
   (src/features/pipeline/redact.ts) and every response it reads is read as text straight into s4Redact or s4MaskEmails
   (the Data files page's "Try it", for one). */
const ALLOWED = new Set(["src/lib/stage4.ts", "src/features/pipeline/RawJson.tsx", "src/features/pipeline/Stage4ItemPage.tsx", "src/features/pipeline/redact.ts"]);
const REDACT_IMPORT = /import\s*\{[^}]*\bs4(?:Redact|MaskEmails)\b[^}]*\}\s*from\s+["'](?:@\/features\/pipeline\/redact|(?:\.\.?\/)+(?:pipeline\/)?redact)["']/;
function masksEveryRead(s) {
  if (!REDACT_IMPORT.test(s)) return false;
  const reads = [...s.matchAll(/await\s+[\w.]+\.(text|json|blob|arrayBuffer)\(\)/g)];
  return reads.length > 0 && reads.every((m) => m[1] === "text" && /\bs4(?:Redact|MaskEmails)\(\s*$/.test(s.slice(Math.max(0, m.index - 40), m.index)));
}
for (const f of walkFiles(path.join(ROOT, "src"))) {
  if (!/\.(tsx?|mjs|js)$/.test(f)) continue;
  const r = rel(f).split(path.sep).join("/");
  const s = fs.readFileSync(f, "utf8");
  const rawUrl = /\bs4RawUrl\b|\bSTAGE4_BASE\b|corpus\/stage4|VITE_STAGE4_BASE/.test(s);
  const usesS4Url = /from\s+["'](?:@\/lib\/stage4|(?:\.\.?\/)+(?:lib\/)?stage4)["']/.test(s) && /\b(?:file|part|f|p|x)\.url\b/.test(s);
  if (!(rawUrl || usesS4Url) || ALLOWED.has(r)) continue;
  if (masksEveryRead(s)) { out.code.masked.push(r); continue; }
  out.code.ok = false; out.code.files.push(r); fail(`${r}: reaches raw stage 4 files without the viewer's redaction (use RawJson, or s4Redact / s4MaskEmails from src/features/pipeline/redact.ts on every response read)`);
}
const viewer = fs.readFileSync(path.join(ROOT, "src/features/pipeline/RawJson.tsx"), "utf8");
if (!/return s4Redact\(text(?:, hideKeys)?\)/.test(viewer)) { out.code.ok = false; fail("src/features/pipeline/RawJson.tsx: fetchRaw no longer returns s4Redact(text)"); }
if (!/<button[^\n]*onClick=\{\(\) => saveText\(q\.data!\.text, file\.name\)\}[^\n]*Download<\/button>/.test(viewer) || /<a [^\n]*href=\{file\.url\}/.test(viewer)) { out.code.ok = false; fail("src/features/pipeline/RawJson.tsx: Download no longer saves the viewer's own (withheld) text, or a plain link to the raw file is back"); }

/* ── 4: generated data ──
   Text data (JSON, text, the gzip-packed page fragments of the full-text index) is searched with the broad detector and for
   the addresses found in step 1. Binary files (the vectors of search by meaning, the word tables of the full-text index) and
   the full-text index's own program files are searched for those addresses, byte for byte: in a binary file the broad
   detector would only find chance byte sequences, and the program files are third-party code that names its authors. */
const TEXT_DATA = /\.(json|txt|csv|tsv|xml|html?|md|pf_fragment)$/i;
const lowerAddrs = [...addresses];
const latinAddrs = lowerAddrs.map((a) => Buffer.from(a, "utf8").toString("latin1"));
function scanTree(dir, { broad }) {
  const res = { files: 0, bytes: 0, opened: 0, textFiles: 0, leaks: 0 };
  if (!fs.existsSync(dir)) return { missing: true };
  for (const f of walkFiles(dir)) {
    let buf = fs.readFileSync(f);
    res.files += 1;
    if (buf.length > 2 && buf[0] === 0x1f && buf[1] === 0x8b) { try { buf = zlib.gunzipSync(buf); res.opened += 1; } catch { /* not gzip after all */ } }
    res.bytes += buf.length;
    const latin = buf.toString("latin1");
    const isText = TEXT_DATA.test(f);
    if (isText) res.textFiles += 1;
    if (broad && isText && USER_RAW.test(latin) && userLeak(buf.toString("utf8"))) { res.leaks += 1; res.userFolders = (res.userFolders ?? 0) + 1; fail(`${rel(f)}: holds a user folder`); continue; }
    if (!AT_RAW.test(latin)) continue;
    if (!isText) {
      const low = latin.toLowerCase();
      if (latinAddrs.some((a) => low.includes(a))) { res.leaks += 1; fail(`${rel(f)}: holds an address found in stage 4`); }
      continue;
    }
    const text = buf.toString("utf8");
    const low = unescape(text).toLowerCase();
    if (lowerAddrs.some((a) => low.includes(a))) { res.leaks += 1; fail(`${rel(f)}: holds an address found in stage 4`); continue; }
    if (broad && leaksIn(text)) { res.leaks += 1; fail(`${rel(f)}: holds an e-mail-like string`); }
  }
  return res;
}
for (const d of GENERATED) out.generated[rel(d)] = scanTree(d, { broad: true });
if (DIST) out.generated[`${DIST} (addresses from stage 4 only)`] = scanTree(path.resolve(DIST), { broad: false });

out.seconds = Math.round((Date.now() - t0) / 100) / 10;
out.ok = failures.length === 0;

/* ── report ── */
const nf = (n) => Number(n).toLocaleString("en-US");
console.log(`stage 4: ${nf(out.files)} files, ${(out.bytes / 1e9).toFixed(2)} GB in ${Object.keys(out.byFolder).length} folders (${Object.entries(out.byFolder).map(([k, n]) => `${k} ${nf(n)}`).join(", ")})`);
console.log(`  with an at sign: ${nf(out.withAtSign)} · not JSON: ${out.notJson.length}`);
console.log(`  with an e-mail-like string: ${nf(out.email.files)} files, ${nf(out.email.strings)} strings, ${nf(out.email.distinct)} distinct (${Object.entries(out.email.byFolder).map(([k, n]) => `${k} ${nf(n)}`).join(", ") || "none"})`);
for (const [p, n] of Object.entries(out.email.byPath).sort((a, b) => b[1] - a[1])) console.log(`    field ${p}: ${nf(n)}`);
console.log(`  with a user name in a file path: ${nf(out.userPath.files)} files, ${nf(out.userPath.strings)} strings, ${nf(out.userPath.distinct)} distinct account(s) (${Object.entries(out.userPath.byFolder).map(([k, n]) => `${k} ${nf(n)}`).join(", ") || "none"})`);
for (const [p, n] of Object.entries(out.userPath.byPath).sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log(`    field ${p}: ${nf(n)}`);
console.log(`  keys the sync lists as private (${HIDE_KEYS.length ? HIDE_KEYS.join(", ") : `none: ${rel(PRIVACY)} not read`}): ${nf(out.hidden.values)} values in ${nf(out.hidden.files)} files`);
const others = Object.entries(out.otherAtSigns).sort((a, b) => b[1] - a[1]);
console.log(`  other at signs (not e-mail-like; letters and digits shown as x): ${nf(others.reduce((s, [, n]) => s + n, 0))}${others.length ? ":" : ""}`);
for (const [ctx, n] of others.slice(0, 12)) console.log(`    ${n} × ${JSON.stringify(ctx)}`);
console.log(`viewer (redact.ts) run over ${nf(out.viewer.filesRun)} files: ${nf(out.viewer.withheldFiles)} with something withheld (${nf(out.viewer.withheldPlaces)} places; layout kept ${nf(out.viewer.layoutKept)}, rewritten whole ${nf(out.viewer.rewrittenWhole)}), ${nf(out.viewer.unchanged)} handed out unchanged; the other ${nf(out.files - out.viewer.filesRun)} files hold no at sign, user folder or private key and are handed out unchanged`);
console.log(`code: ${out.code.ok ? `only the raw-file viewer reaches raw stage 4 files, through redact.ts${out.code.masked.length ? `; ${out.code.masked.join(", ")} mask${out.code.masked.length === 1 ? "s" : ""} every response read` : ""}` : `PROBLEM in ${out.code.files.join(", ") || "RawJson.tsx"}`}`);
for (const [d, r] of Object.entries(out.generated)) console.log(`generated ${d}: ${r.missing ? "not there (skipped)" : `${nf(r.files)} files (${nf(r.textFiles)} text data${r.opened ? `, ${nf(r.opened)} gzip opened` : ""}), ${nf(r.leaks)} with an address`}`);
if (JSON_OUT) { fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 1) + "\n"); console.log(`inventory written to ${JSON_OUT}`); }
if (failures.length) {
  console.log(`\nFAIL — ${failures.length} problem(s):`);
  for (const f of failures.slice(0, 50)) console.log(`  ${f}`);
  if (failures.length > 50) console.log(`  … and ${failures.length - 50} more`);
  process.exit(1);
}
console.log(`\nOK — no e-mail address, user name in a path or private key can reach a page from a stage 4 file (${out.seconds} s).`);
