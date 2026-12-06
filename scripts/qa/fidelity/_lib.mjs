/* Shared helpers of the fidelity checks (scripts/qa/fidelity/*.mjs) — roadmap U16: every text on the page exactly as in
   the source, checked by a program at every release.

   A check never carries a parser of its own. It asks the application for its text code — the very modules the pages
   are built from (`appModule` bundles them with the project's Vite, the same way the site is built) — renders what a
   page prints with react-dom/server, and compares the words of that with the words of the stage 3 file, read here in
   one stated way (`readSource`). Everything a check reports is a difference between those two.

   The stated reading of a source text (the same for every kind; each check names what it adds):
     · Unicode NFC; a run of white space is one space (line breaks and blank lines are layout, not words), and so is a
       space before a closing mark (" ;", " .", " )") or after an opening bracket;
     · a long or short dash ("—", "–") is a word of its own: spaces around it are layout;
     · link code of the source's conversion, `[[target|label]]`, reads as its label (the app shows the label);
     · a pair of asterisks around a passage within one line (`*…*`, `**…**`) marks emphasis: the page sets it in
       italics or bold, so the marks are not words. An asterisk without a partner is a character (a footnote mark).
   Nothing else is changed: a character the page adds, drops or re-types is a difference.

   Known faults of the SOURCE (and only those) are listed in ./known.json, each with its reason; a difference listed
   there does not fail the check. Everything else does (exit code 1).

   The release runs the checks (scripts/release/release.sh, stage "fidelity"; docs/audit/fix/requests/
   fidelity--release-ops--U16.md): every top-level scripts/qa/fidelity/*.mjs whose name does not begin with "_" (this
   file and the lists are not run), with no arguments, from a test folder of the released commit. So everything is found
   from this file's own place, never from the working directory; exit code 0 = every text as in the file, 1 = a
   difference, 2 = the check could not run; the last line printed is the one-sentence summary; with FIDELITY_OUT set,
   the report (report.json) and the bundle of the app's code are written there and nothing into the repository. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
export const STAGE3 = path.join(ROOT, "public/corpus/stage3");
export const INDEX = path.join(ROOT, "public/index");

/* ------------------------------------------------------------------ command line, and a check that cannot run */
const OUT = process.env.FIDELITY_OUT || null;
let KIND = "check";
/** The check could not run (no data, the app's code would not build, a fault of the check itself): one line, exit 2. */
export function cannotRun(msg) {
  console.log(`fidelity ${KIND}: COULD NOT RUN — ${String(msg).split("\n")[0]}`);
  process.exit(2);
}
/** `kind` names the check in its summary line. --only=ID,ID (ids or file stems) · --limit=N · --out=report.json (default
 *  $FIDELITY_OUT/report.json) · --show=N (differences printed, default 30) · --quiet */
export function cli(kind, argv = process.argv.slice(2)) {
  KIND = kind;
  process.on("uncaughtException", (e) => cannotRun(e?.stack ? `${e.message} (${e.stack.split("\n")[1]?.trim() ?? ""})` : e));
  process.on("unhandledRejection", (e) => cannotRun(e?.message ?? e));
  const o = { only: null, limit: 0, out: OUT ? path.join(OUT, "report.json") : null, show: 30, quiet: false, verbose: false };
  for (const a of argv) {
    const [k, v = ""] = a.replace(/^--/, "").split("=");
    if (k === "only") o.only = new Set(v.split(",").filter(Boolean));
    else if (k === "limit") o.limit = parseInt(v, 10) || 0;
    else if (k === "out") o.out = v;
    else if (k === "show") o.show = parseInt(v, 10) || 0;
    else if (k === "quiet") o.quiet = true;
    else if (k === "verbose") o.verbose = true;
    else if (k === "help" || k === "h") { console.log("options: --only=ID,ID --limit=N --out=report.json --show=N --quiet --verbose"); process.exit(0); }
  }
  return o;
}

/* ------------------------------------------------------------------ the application's own code */
/** Bundle the given module source (ES exports of the app's modules, "@/…" imports allowed) with the project's Vite into a
 *  server-side module and import it. The bundle lives in node_modules/.cache — with FIDELITY_OUT set, in that folder,
 *  next to a link to node_modules — so that its imports of react, react-dom … resolve to the project's own copies; it
 *  is deleted again when the process ends. */
export async function appModule(name, source) {
  const modules = path.join(ROOT, "node_modules");
  const stamp = `${name}-${process.pid}-${Date.now().toString(36)}`;
  const dir = OUT ? path.join(OUT, `.build-${stamp}`) : path.join(modules, ".cache/vani-fidelity", stamp);
  process.on("exit", () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* gone */ } });
  try {
    const { build } = await import(pathToFileURL(path.join(modules, "vite/dist/node/index.js")).href);
    const react = (await import(pathToFileURL(path.join(modules, "@vitejs/plugin-react/dist/index.js")).href)).default;
    fs.mkdirSync(dir, { recursive: true });
    if (OUT) fs.symlinkSync(modules, path.join(dir, "node_modules"), "dir");
    const entry = path.join(dir, "entry.tsx");
    fs.writeFileSync(entry, source);
    await build({
      configFile: false, envFile: false, root: ROOT, publicDir: false, logLevel: "error", mode: "production",
      plugins: [react()],
      resolve: { alias: { "@": path.join(ROOT, "src") } },
      build: { ssr: entry, outDir: path.join(dir, "dist"), emptyOutDir: true, minify: false, sourcemap: false, copyPublicDir: false, reportCompressedSize: false,
        rollupOptions: { output: { format: "esm", entryFileNames: "app.mjs" } } },
    });
    return await import(pathToFileURL(path.join(dir, "dist/app.mjs")).href);
  } catch (e) { return cannotRun(`the app's code could not be built or loaded: ${e?.message ?? e}`); }
}
/** The exports every check needs besides its own components. */
export const REACT_EXPORTS = `
export { createElement, Fragment } from "react";
export { renderToStaticMarkup } from "react-dom/server";
export { QueryClient, QueryClientProvider } from "@tanstack/react-query";
export { MemoryRouter, Routes, Route } from "react-router-dom";
`;

/* ------------------------------------------------------------------ files */
export const readJSON = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
/** Every *.json under a folder, sorted (path relative to the folder). */
export function jsonFiles(dir) {
  if (!fs.existsSync(dir)) cannotRun(`no folder ${path.relative(ROOT, dir)}`);
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith(".json")) out.push(p); } };
  walk(dir);
  return out.sort();
}
export const stemOf = (p) => path.basename(p, ".json");

/* ------------------------------------------------------------------ HTML → tree (the markup react-dom/server writes) */
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) => (s.includes("&") ? s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? m)) : s);
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
/** Parse markup into { tag, attrs, children } nodes; text nodes are strings. */
export function parseHtml(html) {
  const root = { tag: "#root", attrs: {}, children: [] };
  const stack = [root];
  let i = 0;
  const n = html.length;
  while (i < n) {
    const lt = html.indexOf("<", i);
    if (lt < 0) { stack[stack.length - 1].children.push(decode(html.slice(i))); break; }
    if (lt > i) stack[stack.length - 1].children.push(decode(html.slice(i, lt)));
    if (html.startsWith("<!--", lt)) { const e = html.indexOf("-->", lt + 4); i = e < 0 ? n : e + 3; continue; }
    const gt = html.indexOf(">", lt);
    if (gt < 0) throw new Error(`unclosed tag at ${lt}`);
    const raw = html.slice(lt + 1, gt);
    i = gt + 1;
    if (raw[0] === "/") {
      const tag = raw.slice(1).trim().toLowerCase();
      for (let k = stack.length - 1; k > 0; k--) if (stack[k].tag === tag) { stack.length = k; break; }
      continue;
    }
    const self = raw.endsWith("/");
    const body = self ? raw.slice(0, -1) : raw;
    const sp = body.search(/\s/);
    const tag = (sp < 0 ? body : body.slice(0, sp)).toLowerCase();
    const attrs = {};
    if (sp >= 0) for (const m of body.slice(sp).matchAll(/([^\s=]+)(?:="([^"]*)")?/g)) attrs[m[1]] = m[2] === undefined ? "" : decode(m[2]);
    const node = { tag, attrs, children: [] };
    stack[stack.length - 1].children.push(node);
    if (!self && !VOID.has(tag)) stack.push(node);
  }
  return root;
}
export const hasClass = (node, c) => typeof node === "object" && (` ${node.attrs.class ?? ""} `).includes(` ${c} `);
/** Depth-first search for the nodes that pass `test` (not looking inside a node that passed). */
export function findAll(node, test, out = []) {
  if (typeof node !== "object") return out;
  for (const c of node.children) {
    if (typeof c !== "object") continue;
    if (test(c)) out.push(c); else findAll(c, test, out);
  }
  return out;
}
export const find = (node, test) => findAll(node, test)[0] ?? null;
const BLOCK = new Set(["address", "article", "aside", "blockquote", "br", "dd", "details", "div", "dl", "dt", "figcaption", "figure", "footer", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr", "li", "main", "nav", "ol", "p", "pre", "section", "summary", "table", "tbody", "td", "th", "thead", "tr", "ul"]);
/** What is never text of a page: hidden elements, text for screen readers only, pictures. */
export const invisible = (n) => n.attrs["aria-hidden"] === "true" || "hidden" in n.attrs || hasClass(n, "sr-only") || n.tag === "svg" || n.tag === "style" || n.tag === "script";
/** Where the page sets text apart (a block boundary, a line break): U+2029, which is white space for words(). */
export const SEP = "\u2029";
/** A flex or grid container (Tailwind's `flex`, `inline-flex`, `grid`, `inline-grid`, without a screen-size prefix): its
 *  children are laid out as blocks of their own (CSS "blockification"), as the browser's own text of the page
 *  (innerText, a copied selection) has them. */
const FLEXBOX = ["flex", "inline-flex", "grid", "inline-grid"];
/** The text a node prints: blocks and line breaks are separated by SEP, inline elements run on; the children of a
 *  flex or grid container are blocks (a run of text among them one block). `skip(node)` leaves a node out. */
export function textOf(node, skip = invisible) {
  let out = "";
  const inner = (x) => {
    if (!FLEXBOX.some((c) => hasClass(x, c))) { for (const c of x.children) walk(c); return; }
    let text = false;
    for (const c of x.children) {
      if (typeof c === "string") { if (!text) out += SEP; out += c; text = true; continue; }
      if (text) out += SEP;
      text = false;
      walk(c, true);
    }
    if (text) out += SEP;
  };
  const walk = (x, item = false) => {
    if (typeof x === "string") { out += x; return; }
    if (skip(x)) return;
    const block = item || BLOCK.has(x.tag);
    if (block) out += SEP;
    inner(x);
    if (block) out += SEP;
  };
  if (typeof node === "string") return node;
  inner(node);
  return out;
}

/* ------------------------------------------------------------------ words */
/** The words of a text: NFC, white space collapsed, a dash a word of its own, no space before a closing mark
 *  ("heat ;" = "heat;") or after an opening bracket. */
export function words(s) {
  return s.normalize("NFC").replace(/[\u00a0\u2009\u200a\u202f]/g, " ").replace(/\s*([\u2014\u2013])\s*/g, " $1 ")
    .replace(/\s+(?=[;:,.!?)\]\u2019\u201d])/g, "").replace(/([([\u2018\u201c])\s+/g, "$1").split(/\s+/).filter(Boolean);
}
/** The words of a page text together with the places where the page itself sets them apart: `breaks` holds i when a
 *  block boundary or a line break stands between word i and word i + 1 (see textOf). */
export function pageWords(text) {
  const out = [], breaks = new Set();
  for (const seg of text.split(SEP)) { const w = words(seg); if (!w.length) continue; if (out.length) breaks.add(out.length - 1); for (const x of w) out.push(x); }
  return { words: out, breaks };
}
/** Emphasis marks: a pair of asterisks around a passage within one line (`*…*` italic, `**…**` bold) — how the pages
 *  read them. An asterisk without a partner in its line is a character of the text (a footnote mark, "***"). */
export const unstar = (s) => (s.includes("*") ? s.split("\n").map((l) => l.replace(/\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g, (_, b, i) => b ?? i)).join("\n") : s);
/** Link code `[[target|label]]` → label: everything between "|" and the next "]]", every character of it (a label
 *  may hold brackets of its own: "[[bg/9/4|[Bg. 9.4] ]]" → "[Bg. 9.4]"). A target has no space in it ("[[Someone may
 *  say …" in a transcript is text). Code inside a label is read first. */
const LINK = /\[\[([^\s[\]|]+)\|((?:(?!\[\[)[^\n])*?)\]\]/g;
export function unlink(s) {
  for (let k = 0; k < 4 && s.includes("[["); k++) { const t = s.replace(LINK, (_, _t, label) => label.trim()); if (t === s) break; s = t; }
  return s;
}
/** The stated reading of a source text (see the head of this file). `stars`: "pairs" — asterisks in pairs within a
 *  line are emphasis marks, a lone one is a character (purports, prose); "all" — every asterisk is a mark
 *  (a field whose convention is that, such as the word-for-word and the translation of a verse); "notes" — a letter's:
 *  an asterisk is a sign of the text (the sign of a note, "***…" a divider) and stays a character, only "**…**" around
 *  a passage within one line is a mark (bold) — how the letter page reads them (Inline `notes`, finding A12-10);
 *  false — every asterisk is a character. */
export function readSource(s, { stars = "pairs" } = {}) {
  let t = unlink(String(s ?? ""));
  if (stars === "all") t = t.replace(/\*+/g, "");
  else if (stars === "notes") t = t.split("\n").map((l) => l.replace(/(^|[^*])\*\*([^*\n]+)\*\*(?!\*)/g, (_, pre, b) => pre + b)).join("\n");
  else if (stars) t = unstar(t);
  return words(t);
}
/** Words of a page text in the same reading (the page's own asterisks, if any, are kept: a raw "*" is a difference). */
export const readPage = (s) => words(s);

/* ------------------------------------------------------------------ differences */
/** Myers' diff of two word lists → hunks { at (index in a), bt (index in b), del: [...], ins: [...] }. null when they are
 *  too far apart. */
export function diffWords(a, b, maxD = 1500) {
  let lo = 0;
  while (lo < a.length && lo < b.length && a[lo] === b[lo]) lo++;
  let ea = a.length, eb = b.length;
  while (ea > lo && eb > lo && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
  const A = a.slice(lo, ea), B = b.slice(lo, eb);
  const N = A.length, M = B.length, max = Math.min(N + M, maxD), off = max + 1;
  const V = new Int32Array(2 * max + 3); const trace = [];
  let found = N === 0 && M === 0 ? 0 : -1;
  for (let d = 0; d <= max && found < 0; d++) {
    trace.push(V.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && V[off + k - 1] < V[off + k + 1]) ? V[off + k + 1] : V[off + k - 1] + 1;
      let y = x - k;
      while (x < N && y < M && A[x] === B[y]) { x++; y++; }
      V[off + k] = x;
      if (x >= N && y >= M) { found = d; break; }
    }
  }
  if (found < 0) return null;
  // walk back from the end: each step is one word added (down) or dropped (right), after a run of equal words
  const edits = []; let x = N, y = M;
  for (let d = found; d > 0; d--) {
    const Vd = trace[d]; const k = x - y;
    const down = k === -d || (k !== d && Vd[off + k - 1] < Vd[off + k + 1]);
    const prevK = down ? k + 1 : k - 1;
    const px = Vd[off + prevK], py = px - prevK;
    const mx = down ? px : px + 1, my = down ? py + 1 : py;
    while (x > mx && y > my) { x--; y--; }
    edits.push(down ? { op: "+", ai: px, bi: py, w: B[py] } : { op: "-", ai: px, bi: py, w: A[px] });
    x = px; y = py;
  }
  edits.reverse();
  const hunks = [];
  for (const e of edits) {
    const at = lo + e.ai, last = hunks[hunks.length - 1];
    const h = last && last.end >= at ? last : (hunks.push({ at, bt: lo + e.bi, end: at, del: [], ins: [] }), hunks[hunks.length - 1]);
    if (e.op === "-") { h.del.push(e.w); h.end = at + 1; } else h.ins.push(e.w);
  }
  return hunks.map(({ at, bt, del, ins }) => ({ at, bt, del, ins }));
}
/** A hunk in one line: …context [-dropped-] {+added+} context… */
export function showHunk(a, h, ctx = 4) {
  const before = a.slice(Math.max(0, h.at - ctx), h.at).join(" ");
  const after = a.slice(h.at + h.del.length, h.at + h.del.length + ctx).join(" ");
  const cut = (ws) => { const s = ws.join(" "); return s.length > 160 ? `${s.slice(0, 100)} … ${s.slice(-50)} (${ws.length} words)` : s; };
  return `…${before} ${h.del.length ? `[-${cut(h.del)}-]` : ""}${h.ins.length ? `{+${cut(h.ins)}+}` : ""} ${after}…`.replace(/\s+/g, " ");
}

/* ------------------------------------------------------------------ known faults of the source */
const KNOWN_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "known.json");
/** The reviewed list for one kind: [{ id, field, del, ins, reason }] — `del`/`ins` are the words of one hunk, exactly. */
export function knownFor(kind) {
  if (!fs.existsSync(KNOWN_FILE)) return [];
  const all = readJSON(KNOWN_FILE);
  return (all[kind] ?? []).map((k) => ({ ...k, used: 0 }));
}
const sameWords = (x = [], y = []) => x.length === y.length && x.every((w, i) => w === y[i]);
/** Is this hunk a known fault of the source? (marks the entry as used) */
export function isKnown(known, id, field, h) {
  const k = known.find((e) => e.id === id && e.field === field && sameWords(e.del, h.del) && sameWords(e.ins, h.ins));
  if (k) k.used++;
  return !!k;
}

/** A difference of layout only: the page shows the very characters of the file, and where it has a word boundary that
 *  the file lacks, the page sets the two parts apart itself (a block boundary or a line break: `breaks` of pageWords) —
 *  the file runs two parts together without a space ("…Hope you are wellYours affectionately," → the body ends with
 *  "well", the closing begins with "Yours"). The page never joins what the file separates. */
export function layoutOnly(h, breaks) {
  if (!breaks || !h.del.length || !h.ins.length || h.del.join("") !== h.ins.join("")) return false;
  const cuts = (ws) => { const c = new Set(); let n = 0; for (let i = 0; i < ws.length - 1; i++) { n += ws[i].length; c.add(n); } return c; };
  const src = cuts(h.del), page = cuts(h.ins);
  for (const c of src) if (!page.has(c)) return false;
  let n = 0;
  for (let i = 0; i < h.ins.length - 1; i++) { n += h.ins[i].length; if (!src.has(n) && !breaks.has(h.bt + i)) return false; }
  return true;
}

/* ------------------------------------------------------------------ the report */
export class Report {
  constructor(kind, opts) { this.kind = kind; this.opts = opts; this.t0 = Date.now(); this.items = 0; this.fields = 0; this.same = 0; this.diffs = []; this.knownHits = 0; this.layout = 0; this.layoutPlaces = []; this.seen = new Set(); this.errors = []; this.notes = []; this.known = knownFor(kind); }
  /** compare one field of one item: `src` and `page` are word lists. `breaks` (pageWords): accept differences of
   *  layout only (layoutOnly) — for a page that sets apart parts the file may run together. */
  compare(id, field, src, page, { breaks } = {}) {
    this.fields++;
    this.seen.add(id);
    if (src.length === page.length && src.every((w, i) => w === page[i])) { this.same++; return true; }
    const hunks = diffWords(src, page);
    if (!hunks) { this.diffs.push({ id, field, hunks: null, line: `too different to list (${src.length} words in the file, ${page.length} on the page)` }); return false; }
    const real = hunks.filter((h) => !layoutOnly(h, breaks));
    this.layout += hunks.length - real.length;
    for (const h of hunks) if (!real.includes(h)) this.layoutPlaces.push({ id, field, show: showHunk(src, h) });
    const open = real.filter((h) => !isKnown(this.known, id, field, h));
    this.knownHits += real.length - open.length;
    if (!open.length) { this.same++; return true; }
    this.diffs.push({ id, field, hunks: open.map((h) => ({ at: h.at, del: h.del, ins: h.ins, show: showHunk(src, h) })) });
    return false;
  }
  error(id, msg) { this.errors.push({ id, msg }); }
  note(msg) { this.notes.push(msg); }
  /** print the differences (up to --show), one summary line; write --out; exit 1 on any open difference or error */
  finish(what) {
    const o = this.opts, secs = ((Date.now() - this.t0) / 1000).toFixed(1);
    const nHunks = this.diffs.reduce((s, d) => s + (d.hunks ? d.hunks.length : 1), 0);
    const items = new Set(this.diffs.map((d) => d.id)).size;
    const stale = this.known.filter((k) => !k.used && this.seen.has(k.id));   // an entry for a file that was compared
    if (!o.quiet) {
      let shown = 0;
      for (const d of this.diffs) {
        if (shown >= o.show) break;
        for (const h of d.hunks ?? [{ show: d.line }]) { if (shown++ >= o.show) break; console.log(`  ${d.id} · ${d.field}: ${h.show}`); }
      }
      if (nHunks > o.show) console.log(`  … ${nHunks - o.show} more${o.out ? ` (all in ${o.out})` : " (--out=report.json lists all)"}`);
      for (const e of this.errors.slice(0, o.show)) console.log(`  ${e.id}: ERROR ${e.msg}`);
      for (const n of this.notes) console.log(`  note: ${n}`);
      if (stale.length) console.log(`  note: ${stale.length} entr${stale.length === 1 ? "y" : "ies"} of known.json for ${this.kind} no longer occur${stale.length === 1 ? "s" : ""} — remove ${stale.length === 1 ? "it" : "them"}: ${stale.slice(0, 5).map((k) => `${k.id} ${k.field}`).join(", ")}${stale.length > 5 ? " …" : ""}`);
    }
    if (o.out) { fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, JSON.stringify({ kind: this.kind, what, items: this.items, fields: this.fields, same: this.same, known: this.knownHits, layout: this.layout, differences: this.diffs, errors: this.errors, notes: this.notes, staleKnown: stale.map(({ used, ...k }) => k), layoutPlaces: this.layoutPlaces }, null, 1)); }
    if (!this.items) cannotRun(`no ${what} to compare${o.only || o.limit ? " (--only / --limit left none)" : ""}`);
    const ok = this.diffs.length === 0 && this.errors.length === 0;
    const nf = (n) => n.toLocaleString("en-US");
    console.log(`fidelity ${this.kind}: ${ok ? "PASS" : "FAIL"} — ${nf(this.items)} ${what}, ${nf(this.fields)} texts compared word for word with the stage 3 files; ${nf(items)} with a difference (${nf(nHunks)} places)${this.knownHits ? `, ${nf(this.knownHits)} known source faults` : ""}${this.layout ? `, ${nf(this.layout)} places where the page sets apart parts the file runs together` : ""}${this.errors.length ? `, ${nf(this.errors.length)} errors` : ""} (${secs} s)`);
    process.exitCode = ok ? 0 : 1;
    return ok;
  }
}
/** Keep the event loop free now and then (a long synchronous loop starves nothing else here, but logs stay readable). */
export const tick = () => new Promise((r) => setImmediate(r));
export const tmpdir = () => fs.mkdtempSync(path.join(os.tmpdir(), "vani-fidelity-"));
