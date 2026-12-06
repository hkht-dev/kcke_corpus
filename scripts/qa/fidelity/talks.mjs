#!/usr/bin/env node
/* Fidelity check — talks (review findings A12-01, A12-05 and A12-08; package talks-text). Every talk of the mirror
   (public/corpus/stage3/lectures/<collection>/<id>.json, 3,854 files) against what its page /lectures/:id prints.

   What the page prints is the app's own transcript code — parseTalk and voicesOf (src/features/lectures/lib.ts) and
   SegmentView (src/features/lectures/Transcript.tsx) — bundled for node with rolldown (the bundler of the project's
   Vite) and drawn with react-dom/server, segment by segment, as the talk page draws them. There is no parser of the
   check's own for the page; the page's markup says under whom each turn stands (`data-voice` P · other · none,
   `data-speaker`) and which text is a name shown above the words (`data-name`) or a note of the page (`data-nofind`).

   1. WHOLE (A12-01, A12-08). The words of every segment's `text` — letters and digits, and every square bracket (the
      transcribers' own signs: "[break]", "[Bg. 18.44]", "**[ … ]**"); asterisks of emphasis, the source's line-break
      and colour tags and its wiki switches carry no word — and the words of the page's running text must be the same,
      in the same order, each once. The only words of the file that the page does not print as running text are
        · the words of a speaker's mark ("Prabhupāda:", "**Devotee (2):**"), which the page shows as the name above
          the words that follow — checked: the name shown is the mark's (or, for an empty turn, the next mark or the
          heading of the Hindi rendering follows at once);
        · words a segment repeats from the end of the segment before (five files were cut into overlapping windows;
          those words are printed once).
      So a word or a bracket missing, added, doubled or moved fails the check; so does mark-up of the source in the
      page's text (an asterisk, "##", "===", a wiki link "[[…]]", a tag, a wiki switch: A12-15).
   2. SPEAKERS (A12-05). The check reads the transcript's speaker marks by a rule of its own, independent of the app's
      parser: a bold "**Name:**" anywhere, a "Name:" (or "Name = ") that opens a paragraph, the "Name:" of a known
      speaker after a sentence, his Devanagari mark. A label counts as a speaker when it has the shape of a name and
      is bold, or used as a label again (in this talk or another one), or is one of the spellings of his own mark (a
      plain label in Devanagari only when it names a role: a visarga is often typed as a colon there).
        · OTHERS UNDER HIM — no word that the transcript gives to another speaker stands under Śrīla Prabhupāda;
        · NO SPEAKER — no word stands under a name that is not a person's: a label that is not of the shape of a
          name, a word of the talk's own text written there in lower case ("Tapasya:", "Always:", "Frog:" — words of
          his class followed by a colon) used as a label in two talks at most, or a label no other talk uses that
          opens a long passage going on in lower case. A label with a word for a person or a role in it ("Theology
          student", "Lady caller", "Father Greene", "अतिथि") is a person's.
      Words the transcript marks for no one stand without a name on the page; they are counted, not judged.
   Differences read by a person and accepted are listed in REVIEWED below with their exact number of words (a change
   of the parser that moves one more word is a new difference).

     node scripts/qa/fidelity/talks.mjs [--only=ID,ID] [--verbose] [--out=report.json] [--show=N]

   The release runs it (scripts/release/release.sh, stage "fidelity", no arguments). Everything is found from this
   file's place; with FIDELITY_OUT set, the bundle and report.json are written there (else the bundle goes to
   node_modules/.cache and is deleted at the end). Exit code 0 = every talk as in its file, 1 = a difference, 2 = the
   check could not run. The last line printed is the one-sentence summary. Time: about a minute of processor time
   (5 to 10 minutes of waiting on the shared machine at a load of 70 to 100; one process, no browser). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.env.NODE_ENV = "production"; // React's production build: the bundle loads react below, after this line
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const DIR = path.join(ROOT, "public/corpus/stage3/lectures");
const OUT = process.env.FIDELITY_OUT || null;
const t0 = Date.now();

function cannotRun(msg) {
  console.log(`fidelity talks: COULD NOT RUN — ${String(msg).split("\n")[0]}`);
  process.exit(2);
}
process.on("uncaughtException", (e) => cannotRun(e?.stack ? `${e.message} (${e.stack.split("\n")[1]?.trim() ?? ""})` : e));
process.on("unhandledRejection", (e) => cannotRun(e?.message ?? e));

const opts = { only: null, verbose: false, out: OUT ? path.join(OUT, "report.json") : null, show: 40 };
for (let i = 2, a = process.argv; i < a.length; i++) {
  const [k, v] = a[i].replace(/^--/, "").split(/=(.*)/s);
  const val = () => v ?? a[++i] ?? "";
  if (k === "only") opts.only = new Set(val().split(",").filter(Boolean));
  else if (k === "verbose") opts.verbose = true;
  else if (k === "out" || k === "json") opts.out = val();
  else if (k === "show") opts.show = parseInt(val(), 10) || 0;
  else if (k === "help" || k === "h") { console.log("node scripts/qa/fidelity/talks.mjs [--only=ID,ID] [--verbose] [--out=report.json] [--show=N]"); process.exit(0); }
  else cannotRun(`unknown option ${a[i]}`);
}

/* Differences read by a person and accepted (talks-text, 6 Dec 2026): [talk id, check, name, words, why]. Each holds
   for exactly that number of words; any other number is a new difference. */
const REVIEWED = [
  ["680818_SB_7_9_12_MONTREAL", "others-under-him", "Jagadīśa", 3443, "“Jagadīśa: \"O my Lord of the universe.\"” opens his own explanation of the word of the prayer, in a talk that marks its speakers in bold: no speaker's mark; the words are his"],
  ["720511_SB_2_7_2_HONOLULU", "others-under-him", "Yogarddhim", 167, "“**Yogarddhim:** here is the speciality of devotees” — the first word of the verse he explains, set in bold like a mark: no speaker; the words are his"],
  ["740119_MW_HONOLULU", "no-speaker", "Praghoṣa", 104, "a devotee on the walk, telling what a man asked him; his only mark in the transcripts"],
  ["690110_CONV_LOS_ANGELES", "no-speaker", "Sūri", 19, "an initiate, named Sūri dāsa at this initiation, answering the regulative principles (the talk also explains the word sūri)"],
  ["700703_CONV_LOS_ANGELES", "no-speaker", "Gopāla", 16, "Charles, named Gopāla dāsa at this initiation, answering the restrictions"],
  ["710713_CONV_LOS_ANGELES", "no-speaker", "Guṇamayī", 14, "an initiate, named at this initiation, answering the restrictions"],
  ["710713_IN_LOS_ANGELES", "no-speaker", "Guṇamayī", 14, "the same recording in the initiation collection"],
  ["761009_AR_ALIGARH", "no-speaker", "Subhoda", 4, "a guest in the conversation with Surendra Kumar"],
];

/* Places where the transcript has his mark without its colon ("Prabhupāda Kṛṣṇa says, …"), found by reading (the page
   reads them as his mark as well: REVIEWED_MARKS in lib.ts). Segment id → the opening words of the paragraph. */
const MARKS_WITHOUT_COLON = {
  "710222_SB_6_3_30_GORAKHPUR_S13": ["Prabhupāda Kṛṣṇa says,"],
  "720511_SB_2_7_2_HONOLULU_S09": ["Prabhupāda *parama karuṇa,"],
};
/* Labels of mark shape that are not speakers (reviewed): headings of a reading, phrases that end with a colon, a
   Sanskrit visarga typed as a colon ("अतः" → "अत:"). */
const NOT_SPEAKERS = ["Purport", "Translation", "Synonyms", "Text", "Verse", "Chapter", "Note", "The same example", "Another example", "So",
  "Twenty-eight", "अत"];
/* Every spelling the transcripts use for Śrīla Prabhupāda's own mark (counted over all talks). */
const HIS = ["Prabhupāda", "Śrīla Prabhupāda", "Prabhupad", "Prabhuapda", "Pprabhupāda", "Prahupada", "Śrīla Prabhuapada", "Śrīla Prabhuapda",
  "प्रभुपाद", "श्रील प्रभुपाद"];

/* ---------- 1. the page's own code ---------- */
const MODULES = path.join(ROOT, "node_modules");
const BUILD = OUT ? path.join(OUT, `.build-talks-${process.pid}`) : path.join(MODULES, ".cache/vani-fidelity", `talks-${process.pid}`);
process.on("exit", () => { try { fs.rmSync(BUILD, { recursive: true, force: true }); } catch { /* gone */ } });
let app;
try {
  fs.mkdirSync(BUILD, { recursive: true });
  if (OUT) fs.symlinkSync(MODULES, path.join(BUILD, "node_modules"), "dir");
  fs.writeFileSync(path.join(BUILD, "entry.tsx"), [
    'export { parseTalk, voicesOf } from "@/features/lectures/lib";',
    'export { SegmentView } from "@/features/lectures/Transcript";',
    'export { renderToStaticMarkup } from "react-dom/server";',
    'export { createElement } from "react";',
    'export { MemoryRouter } from "react-router-dom";', ""].join("\n"));
  const { rolldown } = await import(pathToFileURL(path.join(MODULES, "rolldown/dist/index.mjs")).href);
  const bundle = await rolldown({
    input: path.join(BUILD, "entry.tsx"), platform: "node", logLevel: "silent",
    resolve: { alias: { "@": path.join(ROOT, "src") } },
    external: (id) => !id.startsWith(".") && !path.isAbsolute(id) && !id.startsWith("@/"),
  });
  await bundle.write({ dir: BUILD, format: "esm", entryFileNames: "app.mjs" });
  await bundle.close?.();
  app = await import(pathToFileURL(path.join(BUILD, "app.mjs")).href);
} catch (e) { cannotRun(`the app's transcript code could not be bundled or loaded: ${e?.message ?? e}`); }
const tBundle = Date.now() - t0;

/* ---------- words ---------- */
const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").normalize("NFC").toLowerCase();
/* A word: letters and digits (with an apostrophe inside); and every square bracket, which the transcripts use for their
   own signs ("[break]", "[Bg. 18.44]", "**[ … ]**") and the page must keep (finding A12-08). */
const WORD = /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*|[[\]]/gu;
const NAME_WORD = /[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}\p{N}]+)*/gu;
const stripQual = (s) => s.replace(/(\s*(\[[^\]]*\]|\([^)]*\)))+\s*$/, "").trim();
const key = (s) => fold(stripQual(s)).replace(/\s*\d+$/, "").replace(/[^\p{L}\p{M}\p{N}]/gu, "");
const HIS_KEYS = new Set(HIS.map(key));
const NOT_KEYS = new Set(NOT_SPEAKERS.map(key));
/** The words of a file's text with their places; the asterisks of its emphasis are taken out first, as the page takes
 *  them out ("*S*vāmī" is the word "Svāmī"). */
function wordsOf(text) {
  const stars = [];
  for (let i = text.indexOf("*"); i >= 0; i = text.indexOf("*", i + 1)) stars.push(i);
  const plain = stars.length ? text.replace(/\*/g, "") : text;
  let si = 0;
  const orig = (p) => { while (si < stars.length && stars[si] <= p + si) si++; return p + si; };
  return [...plain.matchAll(WORD)].map((m) => { const at = orig(m.index); return { w: m[0], at, end: orig(m.index + m[0].length - 1) + 1 }; });
}
/* The file's text without markup that carries no word: line-break tags, the colour tags of a web page (their words
   stay), wiki-link targets and the wiki's switches ("__NOTOC__"). */
const srcText = (s) => (s ?? "").replace(/\r/g, "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/?[a-z][^<>\n]{0,200}>/gi, "")
  .replace(/\[\[[^\]|\n]*\|([^\][\n]*)\]\]/g, "$1").replace(/__[A-Z]{3,}__/g, " ").normalize("NFC");

/* ---------- 2. the talks ---------- */
if (!fs.existsSync(DIR)) cannotRun(`no folder ${path.relative(ROOT, DIR)}`);
const talks = [];
for (const col of fs.readdirSync(DIR).sort()) {
  const d = path.join(DIR, col);
  if (!fs.statSync(d).isDirectory()) continue;
  for (const f of fs.readdirSync(d).sort()) {
    if (!f.endsWith(".json")) continue;
    const j = JSON.parse(fs.readFileSync(path.join(d, f), "utf8"));
    const id = j.lecture_id ?? f.slice(0, -5);
    // every talk counts for the vocabulary of speaker labels; --only limits what is drawn and compared
    talks.push({ id, segments: j.segments ?? [], texts: (j.segments ?? []).map((s) => srcText(s.text)), selected: !opts.only || opts.only.has(id) || opts.only.has(f.slice(0, -5)) });
  }
}
if (!talks.length) cannotRun(`no talk files in ${path.relative(ROOT, DIR)}`);
const tLoad = Date.now() - t0;

/* ---------- 3. the transcript's own marks, read independently ---------- */
const BOLD = /(^|\s)\*{2,3}\s*['"“‘]?([^*\n:]{1,60}?)\s*(?::\s*[“"‘'([]?\s*\*{2,}|\*{2,}\s*:)/g;
const BOLD_OPEN = /(^|\n[ \t]*\n)[ \t]*\*\*\s*([^*\n:=]{1,60}?)\s?(?::|\s=)[ \t]+(?=\S)/g;
const PARA = /(^|\n[ \t]*\n)[ \t]*['‘’]?([\p{Lu}\p{Lo}][^:\n*"“”?!;=]{0,48}?)[ \t]*(?::['’]?(?=\s|$|\.\.\.)|[ \t]=[ \t])/gu;
const AFTER_SENTENCE = /([.?!…)\]]['"”’)\]]*[ \t]+)['‘’]?([\p{Lu}][^:\n*"“”?!;=.]{0,40}?):['’]?[ \t]/gu;
const HIS_INLINE = /(\s)((?:श्रील )?प्रभुपाद)\s?:(?=\s|$)/gu;
const DAMAGED = /(^|\n[ \t]*\n)[ \t]*(\p{Lu}\p{Ll}{0,3}\*\*\p{Ll}+)[ \t]*:[ \t]*\*\*/gu; // "De**votees: **" — a bold mark cut inside the word
const bTalks = new Map(), pTalks = new Map();
const labelsOf = (text) => {
  const out = [];
  for (const m of text.matchAll(BOLD)) out.push({ at: m.index + m[1].length, end: m.index + m[0].length, name: m[2].trim(), kind: "bold" });
  for (const m of text.matchAll(PARA)) out.push({ at: m.index + m[1].length, end: m.index + m[0].length, name: m[2].trim(), kind: "para" });
  for (const m of text.matchAll(BOLD_OPEN)) if (!out.some((l) => l.at === m.index + m[1].length)) out.push({ at: m.index + m[1].length, end: m.index + m[0].length, name: m[2].trim(), kind: "bold" });
  for (const m of text.matchAll(DAMAGED)) out.push({ at: m.index + m[1].length, end: m.index + m[0].length, name: m[2].replace(/\*/g, ""), kind: "bold" });
  return out;
};
for (const t of talks) {
  const b = new Set(), p = new Set(), n = new Map();
  t.labels = t.texts.map(labelsOf);
  for (const ls of t.labels) for (const l of ls) {
    const k = key(l.name);
    (l.kind === "bold" ? b : p).add(k);
    n.set(k, (n.get(k) ?? 0) + 1);
  }
  t.labelCount = n;
  for (const k of b) bTalks.set(k, (bTalks.get(k) ?? 0) + 1);
  for (const k of p) pTalks.set(k, (pTalks.get(k) ?? 0) + 1);
}
const labelTalks = (k) => (bTalks.get(k) ?? 0) + (pTalks.get(k) ?? 0);
/* The shape of a name or a role: up to five words, the first capitalised and not a word that opens a sentence, every
   other word capitalised or a word of a role ("Indian man", "Govinda dāsī", "Dr. Patel"); in Devanagari up to three. */
const OPENERS = new Set(("the a an this that these those there here it he she we you they i and but or so then now just another one two three four " +
  "five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty hundred " +
  "thousand first second what why how who where when if because therefore otherwise similarly again also not no yes thus " +
  "hence even only some every each many such as in on at by for with from to of after before during while about").split(" "));
/* Words that name a person or a role (a label with one of them in it is a person's: "Theology student", "Lady caller"),
   and the small words a role description has besides ("Passerby on a boat", "Devotee in distance"). */
const PERSON = new Set(("man men woman women lady ladies boy boys girl girls child children baby guest guests devotee devotees disciple disciples " +
  "student students reporter reporters interviewer interviewers professor professors priest father mother gentleman visitor visitors member " +
  "members audience press crowd people public speaker host translator translating interpreter doctor driver friend brother sister wife son daughter " +
  "assistant secretary officer minister mayor judge others several all everybody everyone person ambassador banker spokesman caller callers " +
  "psychiatrist psychologist leader nurse cameraman director passerby follower coordinator manager foreman resident vendor farmer nun monk " +
  "policeman lawyer scholar announcer couple dasa dasi devi prabhu maharaja swami svami ji bhakta bhaktin gosvami goswami brahmacari sannyasi " +
  "pandit pandita sastri baba babaji acarya sri srimati srila das mataji guru mr mrs dr prof question questions indian american english french " +
  "german african australian swiss sauri " +
  "अतिथि महिला भक्त भक्तगण श्रोता श्रोतागण गेस्ट आयोजक संयोजक डेवोटी डेवोटीस डिवोटी प्रश्न ऑर्गनाइज़र").split(" "));
const JOIN = new Set("of and from in the de da van von or with on a many young older new life theology south temple boat event distance responds recites उत्तर देते हैं कहता है".split(" "));
const fw = (w) => { const f = fold(w); return /[a-z]/.test(f) ? f.replace(/[^a-z]/g, "") : f; };
const isPerson = (w) => PERSON.has(fw(w));
/** The words of a label without its notes ("Guest (1) [Indian man]", "Indian (3" → "Guest", "Indian"). */
const labelWords = (label) => label.replace(/\s*[([][^)\]]*(?:[)\]]|$)/g, " ").split(/\s+/).filter((w) => w && /[\p{L}\p{N}]/u.test(w));
/* The shape of a name or a role: up to six words, the first capitalised and not a word that opens a sentence, every
   other word capitalised or a word of a role ("Indian man", "Govinda dāsī", "Dr. Patel"); in Devanagari up to five. */
function nameShaped(label) {
  const words = labelWords(label);
  if (!words.length || words.length > 6 || label.length > 60) return false;
  if (/[\u0900-\u097F]/.test(label)) return words.length <= 5;
  if (!/^\p{Lu}/u.test(words[0]) || OPENERS.has(fw(words[0]))) return false;
  return words.every((w) => /^[\p{Lu}\d]/u.test(w) || isPerson(w) || JOIN.has(fw(w)));
}
/** a label that is a speaker mark by the independent reading: his; or name-shaped and either bold, or used again (in
 *  this talk or another one) */
const speakerLike = (l, t) => {
  const k = key(l.name);
  if (HIS_KEYS.has(k)) return true;
  if (!k || NOT_KEYS.has(k) || !nameShaped(l.name)) return false;
  // in Devanagari a visarga is often typed as a colon ("तस्यैव हेतो:", "धर्म:"): a plain label there counts only as a role
  if (/[\u0900-\u097F]/.test(l.name) && l.kind !== "bold") { const lw = labelWords(l.name); return lw.some(isPerson) && lw.every((w) => isPerson(w) || JOIN.has(fw(w))); }
  return l.kind === "bold" || labelTalks(k) >= 2 || (t.labelCount.get(k) ?? 0) >= 2;
};
/** Is the word written in lower case somewhere in this talk — a word of its text, not only a name ("tapasya")? Never
 *  for a script without capitals. */
function lowerIn(t, w) {
  const low = w[0].toLowerCase() + w.slice(1);
  if (low === w) return false;
  t.plain ??= t.texts.join("\n").replace(/\*/g, "");
  return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}'’])${low.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{M}\\p{N}'’])`, "u").test(t.plain);
}
/** Why a name the page shows over words is not a person's, or null. */
function notAPerson(name, t, words, firstAfter) {
  const k = key(name);
  if (HIS_KEYS.has(k)) return null;
  if (NOT_KEYS.has(k)) return "a label of the reviewed list of non-speakers";
  if (!nameShaped(name)) return "not the shape of a name";
  const lw = labelWords(name.normalize("NFC"));
  if (lw.some(isPerson)) return null; // a person or a role: "Devotee (2)", "Lady caller", "Father Greene", "अतिथि"
  const own = lw.filter((w) => !JOIN.has(fw(w)));
  if (!own.length) return null;
  if (labelTalks(k) <= 2 && own.length === 1 && lowerIn(t, own[0])) return `a word of the talk's text ("${own[0][0].toLowerCase() + own[0].slice(1)}" stands in it in lower case), used as a label in ${labelTalks(k)} talk(s)`;
  if (labelTalks(k) <= 1 && (t.labelCount.get(k) ?? 0) <= 1 && words >= 40 && /^\p{Ll}/u.test(firstAfter ?? "")) return "a label no other talk uses, opening a long passage that goes on in lower case";
  return null;
}

/* ---------- 4. the drawn page, as words with the speaker they stand under ---------- */
const VOID = new Set(["br", "img", "hr", "input", "meta", "link", "area", "base", "col", "embed", "source", "track", "wbr"]);
const BLOCK = new Set(["div", "p", "section", "header", "figure", "figcaption", "blockquote", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "br"]);
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) => (s.includes("&") ? s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? m)) : s);
const attr = (a, name) => { const m = a.match(new RegExp(`\\s${name}="([^"]*)"`)); return m ? decode(m[1]) : undefined; };
/** segment index → [{ voice, speaker, text }] in page order; text outside a turn that a reader sees → chrome */
function pageOf(html) {
  const segs = new Map(); const chrome = [];
  const stack = [];
  let seg = null, turn = null, skip = 0;
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>|([^<]+)/g)) {
    if (m[5] !== undefined) {
      if (skip) continue;
      const s = decode(m[5]);
      if (turn) turn.text += s; else if (s.trim()) chrome.push(s.trim());
      continue;
    }
    const [, close, tagRaw, a, self] = m; const tag = tagRaw.toLowerCase();
    if (close) {
      const top = stack.pop();
      if (!top) continue;
      if (top.skip) skip--;
      if (top.turn) turn = null;
      if (top.seg) seg = null;
      if (BLOCK.has(tag) && turn) turn.text += "\n";
      continue;
    }
    if (BLOCK.has(tag) && turn && !skip) turn.text += "\n";
    if (self || VOID.has(tag)) continue;
    const e = { skip: false, turn: false, seg: false };
    const ds = attr(a, "data-seg");
    if (ds !== undefined) { seg = []; segs.set(Number(ds), seg); e.seg = true; }
    const dv = attr(a, "data-voice");
    if (dv !== undefined && seg && !skip) { turn = { voice: dv, speaker: attr(a, "data-speaker") ?? "", text: "" }; seg.push(turn); e.turn = true; }
    if (/\sdata-(nofind|name)(=|\s|$)/.test(a)) { e.skip = true; skip++; }
    stack.push(e);
  }
  return { segs, chrome };
}

/* ---------- 5. differences ---------- */
/** Myers' diff of two lists of word ids → ops ["=", i, j] · ["-", i, -1] · ["+", -1, j]; null when too far apart. */
function diff(a, b, maxD = 6000) {
  const n = a.length, m = b.length, max = n + m, off = max + 1;
  const v = new Int32Array(2 * max + 3); const trace = [];
  let found = -1;
  for (let d = 0; d <= Math.min(max, maxD); d++) {
    trace.push(v.slice(off - d - 1, off + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      v[off + k] = x;
      if (x >= n && y >= m) { found = d; break; }
    }
    if (found >= 0) break;
  }
  if (found < 0) return null;
  const ops = []; let x = n, y = m;
  for (let d = found; d > 0; d--) {
    const vv = trace[d], o = d + 1, k = x - y;
    const pk = k === -d || (k !== d && vv[o + k - 1] < vv[o + k + 1]) ? k + 1 : k - 1;
    const px = vv[o + pk], py = px - pk;
    while (x > px && y > py) { ops.push(["=", --x, --y]); }
    if (x === px) ops.push(["+", -1, --y]); else ops.push(["-", --x, -1]);
    x = px; y = py;
  }
  while (x > 0 && y > 0) ops.push(["=", --x, --y]);
  return ops.reverse();
}
const ids = new Map();
const wid = (w) => { let v = ids.get(w); if (v === undefined) ids.set(w, (v = ids.size)); return v; };

/* Every text of the shape of a speaker label: bold "**X:**" anywhere, a bold or plain "X:" / "X = " that opens a
   paragraph, a capitalised "X:" inside a paragraph, his Devanagari mark. Broad on purpose: a span is only a place where
   the page MAY leave words out (because it shows them as a name); whether it did is decided by the alignment. */
const SPAN_RES = [
  /(^|\s)\*{2,3}\s*['"“‘]?((?:[^*\n:]|\*\*(?!\s*:))+?)\s*(?::\s*[“"‘'([]?\s*\*{2,}|\*{2,}\s*:)/g,
  /(^|\n[ \t]*\n)[ \t]*\*\*\s*([^*\n:=]{1,60}?)\s?(?::|\s=)[ \t]/g,
  /(^|\n[ \t]*\n)[ \t]*\*\*([^*\n:]{1,40})\*\*\.\s/g,
  /(^|\n[ \t]*\n)[ \t]*['‘’]?([\p{Lu}\p{Lo}][^:\n*"“”=]{0,58}?)\s?(?::|\s=\s)/gu,
  /(^|\s)['‘’]?([\p{Lu}][^:\n*"“.?!]{0,40}?|[ऀ-ॿ][ऀ-ॿ ]{0,20}?)\s?:/gu,
  DAMAGED,
];
function labelSpans(text) {
  const out = [];
  for (const re of SPAN_RES) for (const m of text.matchAll(re)) {
    const at = m.index + m[1].length + m[0].slice(m[1].length).indexOf(m[2]);
    if (m[2].length <= 60) out.push({ at, end: at + m[2].length });
  }
  return out;
}
/** Align the file's words S with the page's words P so that the page is the file without some speaker labels: from
 *  each label span the page may leave out its first k words (k = 0 … all). Returns file index → page index (-1: left
 *  out), or null when no such alignment exists. Breadth-first over (file position, page position); the sets stay tiny.
 *  Where two ways lead to the same place, the one that prints the earlier span wins: a mark stands right before the
 *  words it names ("[commentary by Puṣṭa Kṛṣṇa]: Puṣṭa Kṛṣṇa: Which one was…"). */
function alignExact(S, P, spanOf) {
  const n = S.length, m = P.length;
  let cur = new Map([[0, [-1, -1, 0]]]); // page position → back pointer [file pos, page pos, words left out]
  const states = [cur];
  for (let i = 0; i < n; ) {
    const sp = spanOf[i];
    if (sp < 0) {
      const nxt = new Map();
      for (const [j] of cur) if (j < m && S[i].w === P[j].w) nxt.set(j + 1, [i, j, 0]);
      states.push(nxt); cur = nxt; i++;
      if (!cur.size) return null;
      continue;
    }
    let e = i; while (e + 1 < n && spanOf[e + 1] === sp) e++;
    const len = e - i + 1, nxt = new Map();
    for (const [j] of cur) for (let k = 0; k <= len; k++) {        // leave out the first k words, print the rest
      let ok = true;
      for (let q = 0; q < len - k; q++) if (j + q >= m || S[i + k + q].w !== P[j + q].w) { ok = false; break; }
      const nj = j + len - k;
      if (ok && !nxt.has(nj)) nxt.set(nj, [i, j, k]);
    }
    for (let q = 0; q < len - 1; q++) states.push(null);
    states.push(nxt); cur = nxt; i = e + 1;
    if (!cur.size) return null;
  }
  if (!cur.has(m)) return null;
  const match = new Int32Array(n).fill(-1);
  let j = m;
  for (let i = n; i > 0; ) {
    const [pi, pj, k] = states[i].get(j);
    const step = i - pi;
    if (spanOf[pi] < 0) match[pi] = pj;
    else for (let q = k; q < step; q++) match[pi + q] = pj + q - k;
    i = pi; j = pj;
  }
  return match;
}

/* ---------- 6. compare ---------- */
const tot = { talks: 0, segments: 0, words: 0, marks: 0, emptyMarks: 0, overlap: 0, unmarked: 0, his: 0, others: 0 };
const diffs = []; // { talk, seg, check, label, words, sample }
const add = (talk, seg, check, label, words, sample) => {
  const last = diffs[diffs.length - 1];
  if (last && last.talk === talk && last.check === check && last.label === label) { last.words += words; return; }
  diffs.push({ talk, seg, check, label, words, sample });
};
const info = { otherNameUnderOther: 0, nameWhereNone: 0 };
const infoAt = new Map(); // "talk · name on the page · speaker by the independent reading" → words
const HEADING_AFTER = /^[^\n]*\n[ \t]*\n[ \t*=]*hindi\s+trans/i;
const MARKUP = /\*+|#{2,}|={3,}|__[A-Z]{3,}__|<\/?[a-z][^<>\n]{0,200}>|\[\[[^[\]\n]{0,200}\]\]/g;
const { parseTalk, voicesOf, SegmentView, renderToStaticMarkup, createElement: h, MemoryRouter } = app;
const tm = { render: 0, compare: 0 };
for (const t of talks) {
  if (!t.selected) continue;
  tot.talks++;
  let html;
  let tq = Date.now();
  try {
    const parsed = parseTalk(t.segments);
    const voices = voicesOf(parsed);
    const voiceMap = new Map(voices.map((v) => [v.key, v]));
    const dialogue = voices.some((v) => !v.isP);
    html = renderToStaticMarkup(h(MemoryRouter, null, t.segments.map((seg, i) => h(SegmentView, {
      key: i, seg, turns: parsed[i] ?? [], refs: [], voices: voiceMap, links: new Map(), dialogue, focus: null, onlyP: false, flash: false }))));
  } catch (e) { add(t.id, 0, "error", "the page could not be drawn", 0, String(e?.message ?? e)); continue; }
  tm.render += Date.now() - tq; tq = Date.now();
  const page = pageOf(html);
  for (const c of page.chrome) add(t.id, 0, "added", "text outside a turn", (c.match(NAME_WORD) ?? []).length, c.slice(0, 80));

  // the file's words per segment, with their places; the words a segment repeats from the end of the one before
  const src = t.texts.map(wordsOf);
  const from = src.map(() => 0);
  for (let i = 1; i < src.length; i++) {
    const a = src[i - 1], b = src[i];
    for (let k = Math.min(150, a.length, b.length); k >= 20; k--) {
      let same = true;
      for (let j = 0; j < k; j++) if (a[a.length - k + j].w !== b[j].w) { same = false; break; }
      if (same) { from[i] = k; break; }
    }
    tot.overlap += from[i];
  }
  let who = null; // the speaker by the independent reading: the last speaker-like mark before a word (across segments)
  const under = new Map(); // name shown on the page → { words, firstAfter }
  t.segments.forEach((seg, si) => {
    tot.segments++;
    const text = t.texts[si];
    const reviewedHis = (MARKS_WITHOUT_COLON[seg.segment_id] ?? []).map((o) => text.indexOf(o)).filter((at) => at >= 0)
      .map((at) => ({ at, end: at + HIS[0].length, name: HIS[0], kind: "reviewed" }));
    const marks = [...t.labels[si].filter((l) => speakerLike(l, t)), ...reviewedHis];
    for (const m of text.matchAll(AFTER_SENTENCE)) { const k = key(m[2]); if (labelTalks(k) >= 3 && !NOT_KEYS.has(k) && nameShaped(m[2])) marks.push({ at: m.index + m[1].length, end: m.index + m[0].length, name: m[2].trim() }); }
    for (const m of text.matchAll(HIS_INLINE)) marks.push({ at: m.index + m[1].length, end: m.index + m[0].length, name: m[2] });
    marks.sort((a, b) => a.at - b.at);
    const S = src[si].slice(from[si]);
    let mi = 0;
    for (const s of S) {
      while (mi < marks.length && marks[mi].at <= s.at) { const k = key(marks[mi].name); who = HIS_KEYS.has(k) ? "P" : marks[mi].name; mi++; }
      s.who = who;
    }
    // every place where the text has the shape of a speaker label (whether or not it is one)
    const spans = [...labelSpans(text), ...reviewedHis].sort((a, b) => a.at - b.at || b.end - a.end);
    const spanOf = new Int32Array(S.length).fill(-1);
    for (let i = 0, k = 0; i < S.length; i++) {
      while (k < spans.length && spans[k].end <= S[i].at) k++;
      for (let q = k; q < spans.length && spans[q].at <= S[i].at; q++) if (S[i].end <= spans[q].end) { spanOf[i] = q; break; }
    }
    const P = [];
    for (const turn of page.segs.get(seg.segment_index) ?? []) {
      for (const m of turn.text.normalize("NFC").matchAll(WORD)) P.push({ w: m[0], voice: turn.voice, speaker: turn.speaker });
      // mark-up of the source is never text of the page: an asterisk, "##", "===", a wiki link "[[…]]", a tag, a wiki switch
      // (A12-15); a bracket inside a bracket ("[[Lord Kṛṣṇa said:] My dear father …]") is the transcript's own
      for (const m of turn.text.matchAll(MARKUP)) add(t.id, si + 1, "markup", m[0], 1, turn.text.slice(Math.max(0, m.index - 60), m.index + 60));
    }
    tot.words += S.length + from[si];
    const match = alignExact(S, P, spanOf);
    if (match) {
      for (let i = 0; i < S.length; i++) {
        const y = match[i];
        if (y >= 0) {
          const p = P[y], s = S[i];
          if (p.voice === "none") { tot.unmarked++; continue; }
          if (p.voice === "P") { tot.his++; if (s.who && s.who !== "P") add(t.id, si + 1, "others-under-him", s.who, 1, text.slice(Math.max(0, s.at - 60), s.at + 120)); continue; }
          tot.others++;
          const u = under.get(p.speaker) ?? { words: 0, firstAfter: s.w };
          u.words++; under.set(p.speaker, u);
          if (s.who && key(s.who) !== key(p.speaker)) { info.otherNameUnderOther++; const k = `${t.id} · ${p.speaker} · ${s.who === "P" ? "Prabhupāda" : s.who}`; infoAt.set(k, (infoAt.get(k) ?? 0) + 1); }
          if (!s.who) info.nameWhereNone++;
          continue;
        }
        // words of a label left out: they must be the name the page shows over the words that follow
        let b = i;
        while (b + 1 < S.length && match[b + 1] === -1 && spanOf[b + 1] === spanOf[i]) b++;
        tot.marks += b - i + 1;
        // an empty turn: the next mark, or the transcript's heading over the Hindi rendering, follows at once
        if ((b + 1 < S.length && match[b + 1] < 0) || HEADING_AFTER.test(text.slice(S[b].end, S[b].end + 200))) { tot.emptyMarks++; i = b; continue; }
        let next = b + 1; while (next < S.length && match[next] < 0) next++;
        if (next < S.length) {
          const p = P[match[next]], name = S.slice(i, b + 1).map((s) => s.w).join(" ");
          const same = p.voice === "P" ? HIS_KEYS.has(key(name)) : key(name) === key(p.speaker) || fold(name).replace(/[^\p{L}\p{M}\p{N}]/gu, "") === fold(p.speaker).replace(/[^\p{L}\p{M}\p{N}]/gu, "");
          if (!same) add(t.id, si + 1, "mark-name", name, b - i + 1, `shown as ${p.voice === "P" ? "Śrīla Prabhupāda" : p.speaker || "(no name)"} ‖ ${text.slice(Math.max(0, S[i].at - 60), S[b].end + 80)}`);
        }
        i = b;
      }
      return;
    }
    // no alignment: show where the page and the file differ
    const ops = diff(S.map((s) => wid(s.w)), P.map((p) => wid(p.w)));
    if (!ops) { add(t.id, si + 1, "missing", "(too different to align)", S.length, ""); return; }
    for (let i = 0; i < ops.length; i++) {
      const [op] = ops[i];
      if (op === "=") continue;
      let j = i; while (j + 1 < ops.length && ops[j + 1][0] === op) j++;
      if (op === "+") add(t.id, si + 1, "added", "", j - i + 1, P.slice(ops[i][2], ops[j][2] + 1).map((p) => p.w).join(" ").slice(0, 100));
      else if (!ops.slice(i, j + 1).every(([, x]) => spanOf[x] >= 0)) {
        const a = ops[i][1], b = ops[j][1];
        add(t.id, si + 1, "missing", "", b - a + 1, `${S.slice(a, b + 1).map((s) => s.w).join(" ").slice(0, 100)} ‖ ${text.slice(Math.max(0, S[a].at - 70), S[b].end + 70)}`);
      }
      i = j;
    }
  });
  for (const [name, u] of under) {
    const why = notAPerson(name, t, u.words, u.firstAfter);
    if (why) add(t.id, 0, "no-speaker", name, u.words, why);
  }
  tm.compare += Date.now() - tq;
}

/* ---------- 7. report ---------- */
const reviewed = new Map(REVIEWED.map((r) => [`${r[0]}|${r[1]}|${r[2]}`, r]));
const sums = new Map();
for (const d of diffs) { const k = `${d.talk}|${d.check}|${d.label}`; const s = sums.get(k) ?? { ...d, words: 0, segs: new Set() }; s.words += d.words; s.segs.add(d.seg); sums.set(k, s); }
const open = [], ok = [];
for (const [k, s] of sums) { const r = reviewed.get(k); if (r && r[3] === s.words) ok.push(s); else open.push(s); }
const stale = REVIEWED.filter((r) => !sums.has(`${r[0]}|${r[1]}|${r[2]}`) && (!opts.only || opts.only.has(r[0])));
const by = (c) => open.filter((s) => s.check === c).reduce((a, s) => a + s.words, 0);
const nf = (n) => n.toLocaleString("en-US");
open.sort((a, b) => a.check.localeCompare(b.check) || b.words - a.words);
const show = opts.verbose ? open.length : opts.show;
for (const s of open.slice(0, show)) {
  const r = reviewed.get(`${s.talk}|${s.check}|${s.label}`);
  console.log(`  ${s.check.padEnd(17)} ${String(s.words).padStart(6)}  ${s.talk} S${[...s.segs].slice(0, 6).join(",S")}  ${s.label ? `[${s.label}] ` : ""}${r ? `(reviewed with ${r[3]} words) ` : ""}${String(s.sample).replace(/\s+/g, " ").slice(0, 240)}`);
}
if (open.length > show) console.log(`  … ${open.length - show} more${opts.out ? ` (all in ${opts.out})` : " (--verbose lists all)"}`);
for (const r of stale) console.log(`  reviewed entry that no longer occurs (remove it): ${r.slice(0, 4).join(" | ")}`);
if (opts.verbose) {
  console.log(`  info: timings (ms) ${JSON.stringify({ bundle: tBundle, load: tLoad - tBundle, ...tm })}`);
  console.log(`  info: words under another speaker's name that the independent reading gives to someone else: ${nf(info.otherNameUnderOther)}; under a name where it reads no mark: ${nf(info.nameWhereNone)}`);
  for (const [k, n] of [...infoAt].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`    ${String(n).padStart(6)}  ${k}`);
}
if (opts.out) {
  fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
  const plain = (s) => ({ ...s, segs: [...s.segs] });
  fs.writeFileSync(opts.out, JSON.stringify({ kind: "talks", totals: tot, open: open.map(plain), reviewed: ok.map(plain), stale, info }, null, 1));
}
if (!tot.talks) cannotRun(`no talk to compare${opts.only ? " (--only left none)" : ""}`);
const fail = open.length > 0 || stale.length > 0;
const talksWith = new Set(open.map((s) => s.talk)).size;
console.log(`fidelity talks: ${fail ? "FAIL" : "PASS"} — ${nf(tot.talks)} talks, ${nf(tot.words)} words of the transcripts; ` +
  `${nf(talksWith)} with a difference: ${nf(by("missing"))} words missing, ${nf(by("added"))} added, ${nf(by("others-under-him"))} of another speaker under Śrīla Prabhupāda, ` +
  `${nf(by("no-speaker"))} under a name that is not a person's, ${nf(open.filter((s) => s.check === "mark-name").length)} marks shown under another name, ${nf(by("markup"))} signs of mark-up${by("error") || open.some((s) => s.check === "error") ? `, ${open.filter((s) => s.check === "error").length} talks not drawn` : ""}` +
  `${stale.length ? `, ${stale.length} reviewed entries that no longer occur` : ""}; ${ok.length} reviewed exceptions (A12-05); ` +
  `${nf(tot.marks)} words of speaker marks shown as names, ${nf(tot.overlap)} repeated window words printed once, ${nf(tot.unmarked)} words without a speaker mark ` +
  `(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
process.exit(fail ? 1 : 0);
