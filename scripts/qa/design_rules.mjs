#!/usr/bin/env node
/* The design rules that a program can read (docs/DESIGN_RULES.md), checked over src/ with a baseline (audit finding
 * A9d-27): a file may not get MORE hits of a rule than scripts/qa/design_rules.baseline.json allows; fewer is fine.
 *
 *   node scripts/qa/design_rules.mjs                 compare with the baseline; exit 1 when a file has more hits
 *   node scripts/qa/design_rules.mjs --list [rule]   every hit with file:line (rule = a letter or its name)
 *   node scripts/qa/design_rules.mjs --update        write today's counts as the baseline (after fixing hits)
 *
 * Rules (letter, name — what counts as a hit):
 *   a uppercase   a class string with `uppercase` but neither `.label` nor `.eyebrow` (R3/R4: small caps are .label)
 *   b shadow      shadow-sm|md|lg|xl|2xl|inner or shadow-[…] instead of shadow-e1/e2/e3 (R5)
 *   c card-pad    a `.card` class string with a padding other than p-4 / p-5 / p-6 (R5)
 *   d tiny-text   a text size in px or rem below 12 px: text-[11px], text-[8.5px], text-[0.6875rem] … (R12: at least
 *                 12 px; chart ticks 11). Not in a picture exported with html-to-image (a share card is drawn at its own
 *                 scale and saved as an image)
 *   e accent-bg   a hand-made button: solid `bg-accent` (not -soft, not with an opacity) with a button's padding, outside
 *                 .btn-primary (R6/R7)
 *   f h1          a hand-written <h1> outside components/ui.tsx PageHeader (R3/R4)
 *   g convo       the old colour name `convo` (--c-convo, text-convo …): use songs (R2)
 *   h prabhupada  "Prabhupāda" in text or strings without "Śrīla" before it (Names; not the full name "… Swami
 *                 Prabhupāda" or a transcript's speaker label "Prabhupāda:")
 *   i grid-base   a `grid` class string with sm:/md:/lg:/xl:grid-cols-N but no base grid-cols-… (phone grids)
 * Comments are not checked. Counts are per file (line numbers move; counts do not). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BASELINE = path.join(ROOT, "scripts/qa/design_rules.baseline.json");
const argv = process.argv.slice(2);
const RULES = { a: "uppercase", b: "shadow", c: "card-pad", d: "tiny-text", e: "accent-bg", f: "h1", g: "convo", h: "prabhupada", i: "grid-base" };

const files = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(tsx?|css)$/.test(e.name)) files.push(p); } };
walk(path.join(ROOT, "src"));

/** blank out comments, keeping line numbers and string contents (a small scanner: strings, template literals, JSX text) */
function stripComments(src, css) {
  let out = "", i = 0, q = null;
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    // a quote or a regular expression the scanner misreads (an apostrophe in JSX text, /["']/) must not hide the comments
    // of the following lines: '…' and "…" end at the line's end, only `…` spans lines
    if (q) { out += c; if (c === "\\" && q !== "jsx") { out += n ?? ""; i += 2; continue; } if (c === q || (c === "\n" && q !== "`")) q = null; i++; continue; }
    if (c === "/" && n === "*") { const end = src.indexOf("*/", i + 2); const chunk = src.slice(i, end < 0 ? src.length : end + 2); out += chunk.replace(/[^\n]/g, " "); i += chunk.length; continue; }
    if (!css && c === "/" && n === "/" && src[i - 1] !== ":" ) { const end = src.indexOf("\n", i); const chunk = src.slice(i, end < 0 ? src.length : end); out += " ".repeat(chunk.length); i += chunk.length; continue; }
    if (c === '"' || c === "'" || c === "`") q = c;
    out += c; i++;
  }
  return out;
}
const STRING = /(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g;
const hits = [];
for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const raw = fs.readFileSync(file, "utf8");
  const css = file.endsWith(".css");
  const picture = /from\s+["']html-to-image["']/.test(raw);
  const src = stripComments(raw, css);
  const lines = src.split("\n");
  const add = (rule, line, text) => hits.push({ rule, file: rel, line, text: String(text).replace(/\s+/g, " ").trim().slice(0, 110) });
  lines.forEach((ln, k) => {
    const line = k + 1;
    if (!css) {
      for (const m of ln.matchAll(STRING)) {
        const s = m[2]; const tok = s.split(/\s+/);
        const has = (t) => tok.includes(t);
        if (tok.some((t) => /^(?:(?:sm|md|lg|xl|2xl|max-sm|hover|group-hover|dark):)*uppercase$/.test(t)) && !has("label") && !has("eyebrow")) add("a", line, s);
        if (tok.some((t) => /^(?:[\w-]+:)*card$/.test(t))) {
          const pads = tok.filter((t) => /^(?:[\w-]+:)*p[xytrbl]?-/.test(t));
          if (pads.some((t) => !/^(?:(?:sm|md|lg):)?p-[456]$/.test(t))) add("c", line, s);
        }
        if (has("grid") && tok.some((t) => /^(?:[\w-]+:)*(sm|md|lg|xl|2xl):grid-cols-/.test(t)) && !tok.some((t) => /^grid-cols-/.test(t))) add("i", line, s);
        // a hand-made button: solid accent with a button's padding (dots and bars in the accent colour are not buttons)
        if (tok.some((t) => /^(?:[\w-]+:)*bg-accent$/.test(t)) && !has("btn-primary") && tok.some((t) => /^(?:[\w-]+:)*(btn|p[xy]?-\d)/.test(t))) add("e", line, s);
      }
      for (const m of ln.matchAll(/<h1[\s>]/g)) if (!rel.endsWith("components/ui.tsx")) add("f", line, ln.slice(Math.max(0, m.index - 10), m.index + 80));
    }
    for (const m of ln.matchAll(/(?<![\w-])shadow-(?:sm|md|lg|xl|2xl|inner|\[[^\]]+\])(?![\w-])/g)) add("b", line, m[0]);
    if (!picture) for (const m of ln.matchAll(/text-\[(\d+(?:\.\d+)?)px\]|text-\[(0?\.\d+)rem\]/g)) if ((m[1] ? Number(m[1]) : Number(m[2]) * 16) < 12) add("d", line, m[0]);
    for (const m of ln.matchAll(/(?<![\w])(?:--c-convo|(?:text|bg|border|fill|stroke|from|to|via|ring|decoration)-convo)(?![\w])/g)) add("g", line, m[0]);
    // (the full name "… Swami Prabhupāda" and the speaker label of a transcript, "Prabhupāda:", are the source's own)
    for (const m of ln.matchAll(/Prabhupāda(?![:*])/g)) { const before = ln.slice(Math.max(0, m.index - 12), m.index); if (!/(Śrīla|Swami)(\s|&nbsp;|\\u00a0| )$/.test(before)) add("h", line, ln.slice(Math.max(0, m.index - 40), m.index + 40)); }
  });
}

const counts = {};
for (const h of hits) { (counts[h.file] ??= {}); const k = `${h.rule} ${RULES[h.rule]}`; counts[h.file][k] = (counts[h.file][k] ?? 0) + 1; }
const byRule = {};
for (const h of hits) byRule[h.rule] = (byRule[h.rule] ?? 0) + 1;
const summary = Object.keys(RULES).map((r) => `${r} ${RULES[r]} ${byRule[r] ?? 0}`).join(", ");

if (argv[0] === "--list") {
  const want = argv[1];
  for (const h of hits.filter((x) => !want || x.rule === want || RULES[x.rule] === want)) console.log(`${h.file}:${h.line}  ${h.rule} ${RULES[h.rule]}  ${h.text}`);
  process.exit(0);
}
if (argv[0] === "--update") {
  const sorted = Object.fromEntries(Object.keys(counts).sort().map((f) => [f, Object.fromEntries(Object.entries(counts[f]).sort())]));
  fs.writeFileSync(BASELINE, JSON.stringify({ note: "hits of scripts/qa/design_rules.mjs per file and rule; may only go down", at: new Date().toISOString().slice(0, 10), total: hits.length, byRule, files: sorted }, null, 1) + "\n");
  console.log(`design_rules: baseline written — ${hits.length} hits in ${Object.keys(counts).length} files (${summary})`);
  process.exit(0);
}
let base;
try { base = JSON.parse(fs.readFileSync(BASELINE, "utf8")); } catch { console.error("design_rules: no baseline — run with --update once"); process.exit(2); }
const worse = [], better = [];
for (const [file, cs] of Object.entries(counts)) for (const [k, n] of Object.entries(cs)) {
  const was = base.files?.[file]?.[k] ?? 0;
  if (n > was) worse.push({ file, k, was, n });
}
for (const [file, cs] of Object.entries(base.files ?? {})) for (const [k, was] of Object.entries(cs)) { const n = counts[file]?.[k] ?? 0; if (n < was) better.push(`${file}: ${k} ${was} → ${n}`); }
console.log(`design_rules: ${hits.length} hits in ${Object.keys(counts).length} files (${summary}); baseline ${base.total} of ${base.at}`);
if (better.length) console.log(`  fewer than the baseline (run --update to keep it so): ${better.length}\n${better.slice(0, 15).map((s) => "    " + s).join("\n")}`);
if (worse.length) {
  console.log(`FAIL more hits than the baseline in ${worse.length} place(s) — see docs/DESIGN_RULES.md:`);
  for (const w of worse.slice(0, 30)) {
    const sample = hits.filter((h) => h.file === w.file && `${h.rule} ${RULES[h.rule]}` === w.k).slice(-2).map((h) => `line ${h.line}: ${h.text}`).join(" | ");
    console.log(`    ${w.file}: ${w.k} ${w.was} → ${w.n}  (${sample})`);
  }
  process.exit(1);
}
console.log("design_rules: no file has more hits than its baseline");
