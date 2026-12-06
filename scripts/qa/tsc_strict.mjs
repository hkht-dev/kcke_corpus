#!/usr/bin/env node
/* The stricter type check, adopted file by file (audit finding A11-14).
 *
 *   node scripts/qa/tsc_strict.mjs              compare with the baseline: exit 1 when a file has MORE errors of a kind
 *                                               than scripts/qa/tsc_strict.baseline.json allows (new unchecked reads,
 *                                               unused names …); fewer is fine and is reported
 *   node scripts/qa/tsc_strict.mjs --update     write the current counts as the new baseline (do this after fixing
 *                                               errors, so that the counts can only go down from there)
 *   node scripts/qa/tsc_strict.mjs --list FILE  the errors of one file, to fix them
 *
 * tsconfig.strict.json = tsconfig.json + noUncheckedIndexedAccess, noUnusedLocals, noUnusedParameters,
 * noImplicitReturns, noFallthroughCasesInSwitch, noImplicitOverride. The build and the release type check keep using
 * tsconfig.json: a flag moves there once its count in the baseline is 0 (noUnusedLocals is close: see the baseline).
 * Counts are kept per file and per error code (TS2532 "possibly undefined", TS6133 "declared but never read" …). */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BASELINE = path.join(ROOT, "scripts/qa/tsc_strict.baseline.json");
const argv = process.argv.slice(2);
const tsc = path.join(ROOT, "node_modules/.bin/tsc");

let out = "";
try { out = execFileSync(tsc, ["--noEmit", "-p", path.join(ROOT, "tsconfig.strict.json")], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20, stdio: ["ignore", "pipe", "pipe"] }); }
catch (e) { out = String(e.stdout || ""); if (!out.trim()) { console.error(`tsc_strict: the type check did not run: ${String(e.stderr || e.message).slice(0, 400)}`); process.exit(2); } }

const errors = [];
for (const line of out.split("\n")) {
  const m = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/.exec(line);
  if (m) errors.push({ file: m[1].replace(/\\/g, "/"), line: Number(m[2]), code: m[4], text: m[5] });
}
const counts = {};
for (const e of errors) { (counts[e.file] ??= {}); counts[e.file][e.code] = (counts[e.file][e.code] ?? 0) + 1; }
const total = errors.length;
const byCode = {};
for (const e of errors) byCode[e.code] = (byCode[e.code] ?? 0) + 1;
const codes = Object.entries(byCode).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(", ");

if (argv[0] === "--list") {
  const f = argv[1];
  for (const e of errors.filter((x) => !f || x.file === f || x.file.endsWith(f))) console.log(`${e.file}:${e.line} ${e.code} ${e.text}`);
  process.exit(0);
}
if (argv[0] === "--update") {
  const sorted = Object.fromEntries(Object.keys(counts).sort().map((f) => [f, Object.fromEntries(Object.entries(counts[f]).sort())]));
  fs.writeFileSync(BASELINE, JSON.stringify({ note: "error counts of tsconfig.strict.json per file and code; may only go down — scripts/qa/tsc_strict.mjs", at: new Date().toISOString().slice(0, 10), total, files: sorted }, null, 1) + "\n");
  console.log(`tsc_strict: baseline written — ${total} errors in ${Object.keys(counts).length} files (${codes})`);
  process.exit(0);
}

let base;
try { base = JSON.parse(fs.readFileSync(BASELINE, "utf8")); } catch { console.error("tsc_strict: no baseline — run with --update once"); process.exit(2); }
const worse = [], better = [];
for (const [file, cs] of Object.entries(counts)) for (const [code, n] of Object.entries(cs)) {
  const was = base.files?.[file]?.[code] ?? 0;
  if (n > was) worse.push(`${file}: ${code} ${was} → ${n}`);
}
for (const [file, cs] of Object.entries(base.files ?? {})) for (const [code, was] of Object.entries(cs)) {
  const n = counts[file]?.[code] ?? 0;
  if (n < was) better.push(`${file}: ${code} ${was} → ${n}`);
}
console.log(`tsc_strict: ${total} errors in ${Object.keys(counts).length} files (${codes}); baseline ${base.total} of ${base.at}`);
if (better.length) console.log(`  fewer than the baseline (run --update to keep it so): ${better.length}\n${better.slice(0, 20).map((s) => "    " + s).join("\n")}`);
if (worse.length) {
  console.log(`FAIL more errors than the baseline in ${worse.length} place(s) — fix them (node scripts/qa/tsc_strict.mjs --list <file>):\n${worse.slice(0, 40).map((s) => "    " + s).join("\n")}`);
  process.exit(1);
}
console.log("tsc_strict: no file has more errors than its baseline");
