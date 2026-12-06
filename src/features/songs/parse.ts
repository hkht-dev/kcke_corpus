/* The text layer of the songbook: how a song file (public/corpus/stage3/songs/SONG_*.json, never modified) becomes
   stanzas, and which statement each piece of English on a song page stands under.

   Pure functions with no import, on purpose: the page uses them, and a program can load this very file in Node and run
   them over all the song files (scripts/qa/fidelity/songs.mjs draws every song page with them and compares it with its
   file word for word; the whole-corpus counts are in docs/audit/fix/handback/songs.md). Rules of the text:
     · every character of a lyric line, a word-for-word part, a translation, an extended translation and a note is
       shown as the file has it (only the markdown escapes \| \* \` \. \- are undone and runs of blanks are one blank);
     · nothing is added: no separator, no punctuation, no label in place of the file's own words;
     · what the page adds — which line is a refrain, where a word ends and its meaning begins — is styling only. */

/** Diacritics off, lower case (the same as `fold` in src/lib/refs.ts). */
export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Search key: diacritics folded, punctuation dropped — "Kṛṣṇa-nāma" and "krsna nama" meet. */
export const searchKey = (s: string) => fold(s).replace(/[^a-z0-9\u0900-\u097f]+/g, " ").trim();
/** Sort key: folded, leading punctuation skipped (same as build_songs.py). */
export const sortKey = (s: string) => fold(s).replace(/^[^a-z0-9]+/, "") || fold(s);
/** First a–z letter of the folded text, "_" when there is none. */
export const songLetter = (s: string) => fold(s).match(/[a-z]/)?.[0] ?? "_";
/** The source escapes markdown punctuation (\| \* \` \. \-): the character itself is what the file means. */
export const unescapeSource = (s: string) => s.replace(/\\(.)/g, "$1");
export const humanize = (s: string | undefined | null) => (s ?? "").replace(/_/g, " ").trim();

/** "Name · देवनागरी (attributed)" → parts. */
export function splitBilingual(s: string | null | undefined): { name: string; hi: string | null; attributed: boolean } {
  const raw = (s ?? "").replace(/\s+/g, " ").trim();
  const attributed = /\(attributed\)\s*$/i.test(raw);
  const parts = raw.replace(/\s*\(attributed\)\s*$/i, "").split(" · ").map((p) => p.trim()).filter(Boolean);
  const deva = parts.filter((p) => /[\u0900-\u097f]/.test(p));
  const latin = parts.filter((p) => !/[\u0900-\u097f]/.test(p));
  return { name: latin.join(" · ") || raw, hi: deva.join(" · ") || null, attributed };
}

/** The subtitle of a song as the page shows it: 123 files carry the file-name prefix "Song_" before it (reported
 *  upstream); a subtitle that only repeats the title, or is a stray character, is not shown. */
export function cleanSubtitle(subtitle: string | null | undefined, title: string): string | null {
  const s = (subtitle ?? "").replace(/\s+/g, " ").trim().replace(/^Song_\s*/, "");
  return s.length > 1 && s !== title.trim() ? s : null;
}

/* ---------- raw shapes the parser reads ---------- */
export interface CanonLink { unit_id: string; match: "both" | "lyric" | "translation" | string }
export interface RawStanzaIndex { stanza_id: string; stanza_number: number; stanza_class: string; canonical_links: CanonLink[]; extracted: boolean; words: number; lyric_is_english?: boolean }
/** unit id as written in a song file → verse id of this library (null: no such verse here). */
export type SongCanon = Record<string, string | null>;

/* ---------- stanza parser ---------- */
export type LyricKind = "line" | "refrain" | "label" | "cite";
/** One line of a lyric. `parts` are its half-lines (the source separates them with wide gaps); a "label" is the file's
 *  own "(Refrain)" line, a "cite" its own "(ŚB 12.3.51)" line — both keep the file's characters; `ref` is the verse id
 *  a cite line names. */
export interface LyricLine { kind: LyricKind; parts: string[]; ref?: string }
export interface Stanza {
  n: number;
  headNote: string | null;        // bracketed remark on the "Stanza N — [...]" line
  lyric: LyricLine[];
  lyricNote: string | null;       // remark on the "Lyric (...)" label, e.g. "the author's own English"
  lyricEnglish: boolean;          // the lyric itself is English, written by the author: there is nothing to translate
  wordForWord: string | null;
  translation: string[];          // paragraphs
  extended: string[];
  note: string[];
  links: CanonLink[];
  cls: string;                    // stanza_class of the index (OWN, CANONICAL_FULL, …)
  repeatOf: number | null;        // an earlier stanza with the same lyric
  sameAs: string | null;          // "identical text to SONG_X" → X
}
const HDR = /^Stanza (\d+)(?:\s+—\s+\[(.*)\])?\s*$/;
const LABEL = /^(Lyric|Word for word|Translation|Extended translation|Note)(?:\s*\(([^)\n]*)\))?:[ \t]*(.*)$/;
const REFRAIN_LABEL = /^\(\s*(?:(?:first|second|third|fourth)\s+)?refrain\s*\)$/i;
const CITE_LINE = /^\(\s*(ŚB|SB|Bg\.?|BG|Cc\.?|CC)\s+([^)]*)\)$/;
const pad = (s: string, n: number) => String(parseInt(s, 10)).padStart(n, "0");

/** "(ŚB 12.3.51)" → SB_12_03_051 (the file stems of the verse mirror); null when the line names no single verse. */
function citeRef(book: string, rest: string): string | null {
  const b = fold(book).replace(".", "");
  let m: RegExpMatchArray | null;
  if (b === "sb" && (m = rest.match(/^(\d{1,2})\.(\d{1,2})\.(\d{1,3})\s*$/))) return `SB_${parseInt(m[1], 10)}_${pad(m[2], 2)}_${pad(m[3], 3)}`;
  if (b === "bg" && (m = rest.match(/^(\d{1,2})\.(\d{1,2})\s*$/))) return `BG_${parseInt(m[1], 10)}_${pad(m[2], 2)}`;
  if (b === "cc" && (m = rest.match(/^(Ādi|Adi|Madhya|Antya)(?:-l[īi]l[āa])?\s+(\d{1,2})\.(\d{1,3})\s*$/))) return `CC_${fold(m[1]).toUpperCase()}_${pad(m[2], 2)}_${pad(m[3], 3)}`;
  return null;
}

const paragraphs = (lines: string[]) => lines.join("\n").split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
/** What two lyric lines are compared by: letters and figures only. */
const lineKey = (s: string) => fold(s).replace(/[^a-z0-9\u0900-\u097f]+/g, " ").trim();

interface DraftLine extends LyricLine { bracket?: boolean }
function lyricLines(lines: string[]): DraftLine[] {
  const out: DraftLine[] = []; let inRefrain = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (REFRAIN_LABEL.test(line)) { inRefrain = true; out.push({ kind: "label", parts: [line] }); continue; }
    const cite = line.match(CITE_LINE);
    if (cite) { const ref = citeRef(cite[1], cite[2]); out.push(ref ? { kind: "cite", parts: [line], ref } : { kind: "cite", parts: [line] }); continue; }
    const parts = line.split(/\s{3,}|\t+/).map((p) => p.trim()).filter(Boolean);
    out.push({ kind: inRefrain ? "refrain" : "line", parts, bracket: !inRefrain && /^\(.*\)$/.test(line) });
  }
  return out;
}

export function parseSong(text: string, index: RawStanzaIndex[] = []): Stanza[] {
  const byNum = new Map(index.map((s) => [s.stanza_number, s]));
  const stanzas: Stanza[] = [];
  const drafts: DraftLine[][] = [];
  type Sec = "lyric" | "wfw" | "tr" | "ext" | "note";
  let cur: { n: number; head: string | null; lyricNote: string | null; secs: Record<Sec, string[]> } | null = null;
  let sec: Sec | null = null;
  const seen = new Map<string, number>();
  const flush = () => {
    if (!cur) return;
    const meta = byNum.get(cur.n);
    const lyric = lyricLines(cur.secs.lyric);
    const key = lyric.filter((l) => l.kind !== "label" && l.kind !== "cite").map((l) => fold(l.parts.join(" ")).replace(/[^a-z0-9]+/g, " ").trim()).join("|");
    let repeatOf: number | null = null;
    if (key.length > 8) { if (seen.has(key)) repeatOf = seen.get(key)!; else seen.set(key, cur.n); }
    drafts.push(lyric);
    stanzas.push({
      n: cur.n, headNote: cur.head, lyric, lyricNote: cur.lyricNote,
      lyricEnglish: lyric.length > 0 && (meta?.lyric_is_english === true || /\bown English\b/i.test(cur.lyricNote ?? "")),
      wordForWord: cur.secs.wfw.join(" ").replace(/\s+/g, " ").trim() || null,
      translation: paragraphs(cur.secs.tr), extended: paragraphs(cur.secs.ext), note: paragraphs(cur.secs.note),
      links: meta?.canonical_links ?? [], cls: meta?.stanza_class ?? "OWN", repeatOf,
      sameAs: cur.head?.match(/identical text to (SONG_[A-Z0-9_]+)/)?.[1] ?? null,
    });
  };
  for (const rawLine of unescapeSource(text.replace(/\r/g, "")).split("\n")) {
    const h = rawLine.match(HDR);
    if (h) {
      flush();
      cur = { n: Number(h[1]), head: h[2] ?? null, lyricNote: null, secs: { lyric: [], wfw: [], tr: [], ext: [], note: [] } };
      sec = null;
      continue;
    }
    if (!cur) continue;
    const m = rawLine.match(LABEL);
    if (m) {
      sec = m[1] === "Lyric" ? "lyric" : m[1] === "Word for word" ? "wfw" : m[1] === "Translation" ? "tr" : m[1] === "Extended translation" ? "ext" : "note";
      if (sec === "lyric" && m[2]) cur.lyricNote = m[2];
      if (m[3]) cur.secs[sec].push(m[3]);
      continue;
    }
    if (sec) cur.secs[sec].push(rawLine);
  }
  flush();
  // A line in round brackets is drawn as a refrain only when the song itself repeats it; a line the file sets in
  // brackets once — a speaker line "(piṅgalovāca)", a sung aside — is a line like any other.
  const times = new Map<string, number>();
  for (const lyric of drafts) for (const l of lyric) if (l.bracket) { const k = lineKey(l.parts.join(" ")); times.set(k, (times.get(k) ?? 0) + 1); }
  for (const lyric of drafts) for (const l of lyric) {
    if (l.bracket && (times.get(lineKey(l.parts.join(" "))) ?? 0) > 1) l.kind = "refrain";
    delete l.bracket;
  }
  return stanzas;
}
export const stanzaHasText = (s: Stanza) => s.lyric.length > 0 || s.translation.length > 0;
/** The list that resolves verse ids (canon.json) is needed: a stanza links a verse, or a lyric names one on a line of its own. */
export const needsCanon = (stanzas: Stanza[]) => stanzas.some((s) => s.links.length > 0 || s.lyric.some((l) => !!l.ref));

/* ---------- word for word ---------- */
/** One "word — meaning" part of a word-for-word line. term + sep + gloss + tail is the text of the file, character for
 *  character; `term` is null where the file does not say plainly where the word ends (the part is then shown as it is). */
export interface WfwPart { term: string | null; sep: string; gloss: string; tail: string }

/** Where the word ends in one part: at the file's own long dash, short dash, " - " or "--", whichever comes first;
 *  else at a hyphen with a blank on one side; else at the hyphen of a part that has exactly one ("āpani-himself").
 *  A part with several plain hyphens and nothing else ("mātā-pitā-mother and father", "kāli-Kaliya-naga": 234 of the
 *  54,154 parts) does not say which hyphen it is, so it is not divided. Returns [start, end) of the separator with the
 *  blanks around it, or null. */
function wfwCut(p: string): [number, number] | null {
  let at = -1, len = 0;
  for (const [mark, n] of [["—", 1], ["–", 1], [" - ", 3], ["--", 2]] as const) {
    const i = p.indexOf(mark);
    if (i > 0 && (at < 0 || i < at)) { at = i; len = n; }
  }
  if (at < 0) {
    const half = p.search(/\s-|-\s/);
    if (half >= 0) { at = p[half] === "-" ? half : half + 1; len = 1; }
  }
  if (at < 0) {
    const i = p.indexOf("-");
    if (i > 0 && p.indexOf("-", i + 1) < 0) { at = i; len = 1; }
  }
  if (at < 0) return null;
  let a = at, b = at + len;
  while (a > 0 && /\s/.test(p[a - 1])) a--;
  while (b < p.length && /\s/.test(p[b])) b++;
  return a > 0 && b < p.length ? [a, b] : null;
}
/** The parts of a word-for-word text, in order; joined again they are the text itself. */
export function wfwParts(wfw: string): WfwPart[] {
  const out: WfwPart[] = []; const re = /;\s*/g; let last = 0; let m: RegExpExecArray | null;
  const add = (body: string, tail: string) => {
    const cut = wfwCut(body);
    out.push(cut ? { term: body.slice(0, cut[0]), sep: body.slice(cut[0], cut[1]), gloss: body.slice(cut[1]), tail } : { term: null, sep: "", gloss: body, tail });
  };
  while ((m = re.exec(wfw))) { add(wfw.slice(last, m.index), m[0]); last = m.index + m[0].length; }
  if (last < wfw.length) add(wfw.slice(last), "");
  return out;
}

/* ---------- whose English is on the page ---------- */
/** The link that supplies the lyric (the stanza is the verse itself) — only when the file has no lyric of its own. */
export const lyricLinkOf = (s: Stanza): CanonLink | undefined => (s.lyric.length ? undefined : s.links.find((l) => l.match === "both" || l.match === "lyric"));
/** The link that supplies the translation — only when the file has no translation of its own. One stanza is one verse:
 *  further links of the same stanza name the places where that verse is quoted again; they are listed, not shown. */
export const trLinkOf = (s: Stanza): CanonLink | undefined => (s.translation.length || s.extended.length ? undefined : s.links.find((l) => l.match === "both" || l.match === "translation"));

/** own    the song file's own English: a reference translation, translator not named (translation_authority_profile)
 *  verse  the translation of the linked verse, shown from the verse file of this library
 *  author the lyric is English, written by the author: no translation
 *  none   no English for this stanza */
export type EnglishKind = "own" | "verse" | "author" | "none";
export interface StanzaEnglish { kind: EnglishKind; unit: string | null; verseId: string | null }
export function stanzaEnglish(s: Stanza, canon: SongCanon | undefined): StanzaEnglish {
  if (s.translation.length || s.extended.length) return { kind: "own", unit: null, verseId: null };
  const link = trLinkOf(s);
  const verseId = link ? canon?.[link.unit_id] ?? null : null;
  if (link && verseId) return { kind: "verse", unit: link.unit_id, verseId };
  return { kind: s.lyricEnglish ? "author" : "none", unit: link?.unit_id ?? null, verseId: null };
}

/** verse id → authority code of the verse file (public/index/songs/verse_authority.json, written by build_songs.py
 *  from each verse file's own authority_profile). */
export interface VerseAuthority { codes: Record<string, { family: string; by: string | null }>; verses: Record<string, string> }
/** Whose translation a verse file holds, from its own authority family. */
export type VerseBy = "prabhupada" | "disciples" | "unstated";
export const verseByOfFamily = (family: string | undefined | null): VerseBy =>
  (family === "SRILA_PRABHUPADA_PRIMARY" ? "prabhupada" : family === "DISCIPLE_TRANSLATION" ? "disciples" : "unstated");

export interface EnglishMakeup {
  total: number; own: number; author: number; none: number;
  /** stanzas whose English is the translation of the linked verse, by whose translation it is */
  verse: Record<VerseBy, number>; verseAll: number;
  /** a stanza names a verse, and the list that resolves it has not arrived yet: nothing may be said about it so far */
  pending: boolean;
}
export function englishMakeup(stanzas: Stanza[], canon: SongCanon | undefined, authority: VerseAuthority | undefined): EnglishMakeup {
  const m: EnglishMakeup = { total: stanzas.length, own: 0, author: 0, none: 0, verse: { prabhupada: 0, disciples: 0, unstated: 0 }, verseAll: 0, pending: false };
  for (const s of stanzas) {
    const e = stanzaEnglish(s, canon);
    if (e.kind === "verse") {
      const code = authority?.verses[e.verseId!];
      m.verse[verseByOfFamily(code ? authority?.codes[code]?.family : null)]++; m.verseAll++;
    } else {
      if (e.unit && !canon) m.pending = true;
      m[e.kind]++;
    }
  }
  return m;
}

/** One statement about the English of a song: what it is, on how many stanzas, and in plain words whose it is. */
export interface EnglishStatement { kind: "own" | VerseBy | "author"; n: number; all: boolean; short: string; title: string; detail: string }
const stanzasOf = (n: number, total: number) => (n === total ? (total === 1 ? "The one stanza" : `All ${total} stanzas`) : `${n} of ${total} stanzas`);
const verses = (n: number) => (n === 1 ? "verse" : "verses");
/** Every statement that is true of this song's English, largest group first. Empty while a link is still unresolved
 *  (`pending`) and when the song has no English at all. */
export function englishStatements(m: EnglishMakeup): EnglishStatement[] {
  if (m.pending) return [];
  const out: EnglishStatement[] = [];
  const add = (kind: EnglishStatement["kind"], n: number, short: string, title: string, detail: string) => { if (n > 0) out.push({ kind, n, all: n === m.total, short, title, detail }); };
  const shown = (n: number, purport: boolean) => `${stanzasOf(n, m.total)}. The English is shown from the verse ${n === 1 ? "page" : "pages"} of this library; each stanza names its verse and links to it${purport ? " and its purport" : ""}.`;
  add("prabhupada", m.verse.prabhupada, `Śrīla Prabhupāda’s translation of the linked ${verses(m.verse.prabhupada)}`,
    `Śrīla Prabhupāda’s translation of the linked ${verses(m.verse.prabhupada)}`, shown(m.verse.prabhupada, true));
  add("disciples", m.verse.disciples, `the translation of the linked ${verses(m.verse.disciples)}, by disciples of Śrīla Prabhupāda`,
    `The translation of the linked ${verses(m.verse.disciples)}, by disciples of Śrīla Prabhupāda`, shown(m.verse.disciples, true));
  add("unstated", m.verse.unstated, `the translation of the linked ${verses(m.verse.unstated)}, from the verse ${m.verse.unstated === 1 ? "page" : "pages"}`,
    `The translation of the linked ${verses(m.verse.unstated)}`, shown(m.verse.unstated, false));
  add("own", m.own, "a reference translation, translator unnamed — not by Śrīla Prabhupāda", "Reference translation — translator unnamed",
    `${stanzasOf(m.own, m.total)}. An English rendering given for reference, with the word-for-word where the song has one. It is not a translation by Śrīla Prabhupāda.`);
  add("author", m.author, "written in English by the author", "Written in English by the author",
    `${stanzasOf(m.author, m.total)}. The lyric itself is English; there is no translation.`);
  return out.sort((a, b) => b.n - a.n);
}
/** The statement(s) in one line, for the head of the page. Null when there is nothing to say (yet). */
export function englishHeadline(m: EnglishMakeup): string | null {
  const st = englishStatements(m);
  if (!st.length) return null;
  if (st.length === 1 && st[0].all) return st[0].kind === "author" ? "Written in English by the author" : `English: ${st[0].short}`;
  return `English: ${st.map((s) => `${s.n} ${s.n === 1 ? "stanza" : "stanzas"} ${s.kind === "author" ? "" : "in "}${s.short}`).join("; ")}`;
}
/** The label that stands with the English of one stanza. `by` comes from the verse file that is on screen. */
export function englishLabel(kind: EnglishKind, by?: VerseBy): string | null {
  if (kind === "own") return "Reference translation · translator unnamed";
  if (kind === "verse") return by === "prabhupada" ? "Śrīla Prabhupāda’s translation" : by === "disciples" ? "Translation by disciples of Śrīla Prabhupāda" : "Translation of the linked verse";
  if (kind === "author") return "Written in English by the author";
  return null;
}
