import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useSearchParams } from "react-router-dom";
import { fold } from "@/lib/refs";
import type { LectureStub, LetterStub, RawLetter } from "@/lib/types";

/* =====================================================================================
   Shared helpers for the letters + people feature (dates, names, URL state, letter parsing).
   Nothing here changes corpus text: the letter parser only separates the parts that the raw
   file already duplicates (salutation, closing, signature) and re-flows hard line breaks.
   ===================================================================================== */

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const FIRST_YEAR = 1947;
export const LAST_YEAR = 1977;

/* ---------- dates ----------
   An index date `d` is a full ISO date or null. Where the source knows only the year, or the year and month, the index
   carries a partial date `dp` ("1949", "1972-02") beside the null. Inside this feature every date travels as one string
   in the raw files' own form — "1973-01-09", "1972-02-00", "1949-00-00" — so that a partial date is shown as far as it
   goes ("February 1972", "1949"), sorts at the start of its period and counts in its year. */
export interface DateParts { y: number; m: number | null; d: number | null }
export function dateParts(s: string | null | undefined): DateParts | null {
  if (!s) return null;
  const m = /^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?/.exec(s);
  if (!m) return null;
  const mo = m[2] ? +m[2] : 0; const d = m[3] ? +m[3] : 0;
  const okM = mo >= 1 && mo <= 12; const okD = okM && d >= 1 && d <= 31;
  return { y: +m[1], m: okM ? mo : null, d: okD ? d : null };
}
export const isFullDate = (s: string | null | undefined): s is string => { const p = dateParts(s); return !!p && p.d !== null; };
export const yearOf = (s: string | null | undefined): string => dateParts(s)?.y.toString() ?? "undated";
export const monthKey = (s: string | null | undefined): string | null => { const p = dateParts(s); return p && p.m !== null ? `${p.y}-${String(p.m).padStart(2, "0")}` : null; };
/** "9 January 1973" · "January 1973" · "1949" · "Undated" — never invents a day or month that the source lacks. */
export function niceDate(s: string | null | undefined, short = false): string {
  const p = dateParts(s);
  if (!p) return "Undated";
  if (p.m === null) return String(p.y);
  const month = short ? "short" : "long";
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.d ?? 1));
  return p.d === null
    ? dt.toLocaleDateString("en-GB", { year: "numeric", month, timeZone: "UTC" })
    : dt.toLocaleDateString("en-GB", { year: "numeric", month, day: "numeric", timeZone: "UTC" });
}
export const weekday = (s: string) => { const p = dateParts(s); return p && p.d !== null ? new Date(Date.UTC(p.y, p.m! - 1, p.d)).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" }) : ""; };
export const isoOf = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
/** A partial date of the index ("1949", "1972-02") in the raw files' form ("1949-00-00", "1972-02-00"). */
export const looseDate = (dp: string | null | undefined): string | null => (dp ? (dp.length > 4 ? `${dp.slice(0, 7)}-00` : `${dp.slice(0, 4)}-00-00`) : null);
/** The date of a letter: the full date, else the index's partial date, else what the letter id carries (LTR_19490000_…). */
export function letterDate(l: { id: string; d: string | null; dp?: string | null }): string | null {
  if (l.d) return l.d;
  if (l.dp) return looseDate(l.dp);
  const m = /^LTR_(\d{4})(\d{2})(\d{2})_/.exec(l.id);
  return m && +m[1] >= 1900 ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
/** The date of a talk in the same form (full, or partial from `dp`). */
export const talkLooseDate = (l: Pick<LectureStub, "d" | "dp">): string | null => l.d ?? looseDate(l.dp);
/** Time-lens test for these dates: an item known only to its month or year is inside when that period touches the lens. */
export function inLensLoose(d: string | null, lens: { from: string | null; to: string | null; test: (d: string | null) => boolean }): boolean {
  const p = dateParts(d);
  if (!p || p.d !== null) return lens.test(d);          // full dates and undated items: the lens's own rule
  const start = isoOf(p.y, p.m ?? 1, 1), end = isoOf(p.y, p.m ?? 12, 31);
  return (!lens.to || start <= lens.to) && (!lens.from || end >= lens.from);
}
/** What a partial date lacks, for a tooltip. */
export const partialDateNote = (d: string | null): string | null => {
  const p = dateParts(d);
  return !p || p.d !== null ? null : p.m === null ? "Only the year of this item is recorded" : "Only the month and year of this item are recorded";
};
export const withDates = (ls: LetterStub[]): LetterStub[] => ls.map((l) => { const d = letterDate(l); return d === l.d ? l : { ...l, d }; });
/** "1967–1977" from a person's first and last dated appearance. */
export const activeYears = (p: { first: string | null; last: string | null }) => {
  const a = dateParts(p.first)?.y, b = dateParts(p.last)?.y;
  return a && b ? (a === b ? String(a) : `${a}–${b}`) : a || b ? String(a ?? b) : null;
};
/** Opening words for a card: markdown stars removed, a single ellipsis when the index cut the text. */
export const snippet = (sn: string) => { const s = sn.replace(/\*+/g, "").trim(); return s.length >= 150 && !/[….!?]$/.test(s) ? `${s}…` : s; };
/** Compare index dates, unknown dates last ("1949-00-00" sorts before every full date of 1949). */
export const byDate = (a: string | null, b: string | null) => (a ?? "9999").localeCompare(b ?? "9999");

/* ---------- names ---------- */
const HONORIFIC = /^(?:(?:mr|mrs|ms|miss|messrs|dr|prof|professor|sri|sriman|srimati|shri|shriman|smt|sir|rev|pandit|the|his|her|hon'?ble)\b\.?\s+)+/;
/** Sort key: diacritic-folded, without leading punctuation or honorifics ("Mr. Robert Keene" → "robert keene"). */
export function nameKey(name: string): string {
  const f = fold(name).replace(/^[^a-z0-9]+/, "");
  const s = f.replace(HONORIFIC, "");
  return s || f;
}
export function azOf(name: string): string {
  const c = nameKey(name)[0];
  return c && c >= "a" && c <= "z" ? c.toUpperCase() : "#";
}
export const AZ = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "#"];
export function initials(name: string): string {
  const w = nameKey(name).split(/[^a-z0-9]+/).filter(Boolean);
  return ((w[0]?.[0] ?? "") + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase() || "·";
}
/* ---------- several recipients ----------
   The letter index files a letter under its first-named recipient (`toSlug`); the people index lists it under every person
   the address names (people/{slug}.json → letterIds). To get from one letter to all of them, the names in its address are
   matched against the people list (nameKeys) and each match is then confirmed against that person's own record. */
/** Does an addressee line name several people or a group ("Satsvarupa, Hansadutta", "Boys and Girls", "A / B")? */
export const isJointAddress = (to: string) => /,|\band\b|\/|&/.test(to);
const PARENS = /\s*\([^)]*\)?/g;
const NAME_PREFIX = /^(?:(?:mr|mrs|ms|miss|messrs|dr|prof|professor|sri|sriman|srimati|shri|shriman|shrimati|smt|sm|sir|rev|pandit|the|his|her|hon'?ble)\b\.?\s+)+/;
const NAME_SUFFIX = /\s+(?:dasa|das|dasi|devi dasi|dasadhikari|dasa adhikari|das adhikari|adhikari|adhikary|das adhikary|brahmacari|brahmachari|brahmachary|das brahmachary|dasa brahmacari|prabhu|swami|maharaja|maharaj|gosvami|goswami)$/;
const NAME_ALIAS: Record<string, string> = { hansadutta: "hamsaduta", hansadutt: "hamsaduta", hamsadutta: "hamsaduta" };
/** Comparison keys of a name: folded and closed up, with and without honorific and devotional title ("Sriman Satsvarupa Brahmacari" → "satsvarupa"). */
export function nameKeys(name: string): string[] {
  const f = fold(name.replace(PARENS, " ")).replace(/[^a-z0-9.' -]+/g, " ").replace(/\s+/g, " ").replace(/^[ .,-]+|[ .,-]+$/g, "");
  const out = new Set<string>();
  for (const v of [f, f.replace(NAME_PREFIX, "").trim()]) {
    const s = v.replace(NAME_SUFFIX, "");
    for (const x of [v, s, s.replace(NAME_SUFFIX, "")]) { const k = x.replace(/[^a-z0-9]+/g, ""); if (k) out.add(NAME_ALIAS[k] ?? k); }
  }
  return [...out];
}
/** One key per name for comparing without a second source to confirm: the honorific goes, a devotional title stays. */
export const nameKeyStrict = (name: string) => fold(name.replace(PARENS, " ")).replace(/[^a-z0-9.' -]+/g, " ").replace(/\s+/g, " ").replace(/^[ .,-]+|[ .,-]+$/g, "").replace(NAME_PREFIX, "").replace(/[^a-z0-9]+/g, "");
/** The names in an addressee line ("Satsvarupa, Hansadutta" → ["Satsvarupa", "Hansadutta"]). */
export const addressParts = (to: string): string[] => to.replace(PARENS, " ").split(/,|\band\b|\/|&/).map((t) => t.trim()).filter(Boolean);
export const titleCase = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase());
export const plural = (n: number, one: string, many = one + "s") => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/* ---------- search ---------- */
/** All whitespace-separated tokens must occur in the (already folded) haystack. */
export function matcher(query: string): (hay: string) => boolean {
  const tokens = fold(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return () => true;
  return (hay) => { for (const t of tokens) if (!hay.includes(t)) return false; return true; };
}

/* ---------- URL search-param state (filters live in the URL; replace, never push; keep scroll) ---------- */
export function useFilters(): [URLSearchParams, (patch: Record<string, string | null | undefined>) => void] {
  const [sp, setSp] = useSearchParams();
  const set = useCallback((patch: Record<string, string | null | undefined>) => {
    setSp((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
      return next;
    }, { replace: true, preventScrollReset: true });
  }, [setSp]);
  return [sp, set];
}
/** A text input bound to a URL param: typing filters instantly (local state), the URL follows after a short pause. */
export function useQueryParam(key = "q", delay = 250): [string, (v: string) => void] {
  const [sp, set] = useFilters();
  const fromUrl = sp.get(key) ?? "";
  const [value, setValue] = useState(fromUrl);
  const last = useRef(fromUrl);
  useEffect(() => { if (fromUrl !== last.current) { last.current = fromUrl; setValue(fromUrl); } }, [fromUrl]);
  useEffect(() => {
    if (value === last.current) return;
    const t = setTimeout(() => { last.current = value; set({ [key]: value || null }); }, delay);
    return () => clearTimeout(t);
  }, [value, key, delay, set]);
  return [value, setValue];
}

/* ---------- layout ---------- */
export function useWidth<E extends HTMLElement>(): [RefObject<E | null>, number] {
  const ref = useRef<E | null>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
export const cssVar = (name: string) => `var(${name})`;
/** A tint of a theme colour over the current surface — works in light, sepia and dark. */
export const tint = (cssColor: string, pct: number, base = "var(--surface)") => `color-mix(in oklab, ${cssColor} ${pct}%, ${base})`;

/* ---------- letter parsing ---------- */
export interface ParsedLetter {
  /** lines that precede the salutation inside body_text (formal address blocks in early letters) */
  address: string[];
  salutation: string | null;
  body: string;
  closing: string | null;
  /** "A.C. Bhaktivedanta Swami" (and any line that introduces it, e.g. "For the League of Devotees") */
  signature: string[];
  /** typist reference, e.g. "ACBS/sda" */
  typist: string | null;
  /** lines after the signature that are still part of body_text (enclosures, N.B., designations) */
  after: string | null;
  /** label the source glued in front of the postscript: "P.S.", "N.B.", "cc:" … */
  psLabel: string | null;
  postscript: string | null;
}

const SIG_RE = /^(?:A\.?\s?C\.?\s?B(?:haktivedanta|\.)|Abhay\b|Goswami Abhay|Tridandi)/;
const TYPIST_RE = /^ACBS?\s*[/:]/;
const PS_LABEL_RE = /^(?:P\.?\s?S\.?|N\.?\s?B\.?|n\.b\.|p\.s\.|c\.c\.|cc|CC|p\.t\.o\.|E[Nn][Cc][Ll]?[Ss]?|encl?s?|Enclosures?)[.:]*$/;

/** "ACBS/adbP.S." → ["ACBS/adb", "P.S."] — initials are 2–4 letters; anything glued on is the start of a note. */
function splitTypist(line: string): [string, string] {
  const m = /^(ACBS?\s*[/:]\s*)(.*)$/.exec(line);
  if (!m) return [line, ""];
  const tail = m[2];
  const re = /P\.?S\.?|N\.?B\.?|n\.b\.|c\.c\.|cc:|cc$|CC:?|p\.t\.o\.|E[Nn][Cc]|encl?s?\b|copy\b|reply\b|c\/o|\d|[A-Z][a-z]/g;
  let hit: RegExpExecArray | null;
  while ((hit = re.exec(tail))) {
    if (hit.index >= 2) return [m[1] + tail.slice(0, hit.index), tail.slice(hit.index).trim()];
  }
  return [line, ""];
}

export function parseLetter(raw: RawLetter): ParsedLetter {
  const meta = raw.metadata ?? ({} as RawLetter["metadata"]);
  let body = (raw.body_text ?? "").replace(/\r/g, "").trim();
  let address: string[] = [];
  let salutation = meta.salutation?.trim() || null;
  // A few files captured the whole letter as the "salutation" — then there is nothing to separate.
  if (salutation && salutation.length > 90) salutation = null;
  if (salutation) {
    if (body.startsWith(salutation)) body = body.slice(salutation.length).trim();
    else {
      const i = body.indexOf(salutation);
      if (i > 0 && i < 500 && body[i - 1] === "\n") {
        address = body.slice(0, i).split("\n").map((l) => l.trim()).filter(Boolean);
        body = body.slice(i + salutation.length).trim();
      }
    }
  }

  let closing = meta.closing_signature?.trim() || null;
  let signature: string[] = []; let typist: string | null = null; let after: string | null = null; let glued = "";
  const takeTail = (tail: string): boolean => {
    const lines = tail.split("\n").map((l) => l.trim()).filter(Boolean);
    const si = lines.slice(0, 3).findIndex((l) => SIG_RE.test(l));
    if (lines.length && si < 0 && !TYPIST_RE.test(lines[0])) return false; // not a sign-off block
    let rest = lines;
    if (si >= 0) { signature = lines.slice(0, si + 1); rest = lines.slice(si + 1); }
    if (rest.length && TYPIST_RE.test(rest[0])) { [typist, glued] = splitTypist(rest[0]); rest = rest.slice(1); }
    after = rest.join("\n") || null;
    return true;
  };
  let split = false;
  if (closing) {
    const i = body.lastIndexOf(closing);
    if (i >= 0 && takeTail(body.slice(i + closing.length))) { body = body.slice(0, i).trim(); split = true; }
    else if (i >= 0) closing = null; // the phrase occurs mid-letter; leave the body alone
  }
  if (!split) {
    // No recognisable closing: still lift a trailing signature block out of the body.
    const m = /\n\s*((?:A\.?\s?C\.?\s?Bhaktivedanta|Abhay Charan)[^\n]{0,40})(?:\n(ACBS?\s*[/:][^\n]*))?\s*$/.exec(body);
    if (m) {
      signature = [m[1].trim()];
      if (m[2]) [typist, glued] = splitTypist(m[2].trim());
      body = body.slice(0, m.index).trim();
    }
  }

  let postscript = raw.postscript?.trim() || null;
  let psLabel: string | null = null;
  if (glued) {
    if (PS_LABEL_RE.test(glued)) psLabel = glued;
    else if (postscript) postscript = `${glued} ${postscript}`;
    else after = after ? `${glued}\n${after}` : glued;
  }
  if (postscript && !psLabel) {
    const m = /^(P\.?\s?S\.?|N\.?\s?B\.?|n\.b\.|p\.s\.)[:.]?\s+/.exec(postscript);
    if (m) { psLabel = m[1]; postscript = postscript.slice(m[0].length); }
  }
  if (psLabel && !postscript) { after = after ? `${psLabel} ${after}` : null; psLabel = null; }
  // Some files repeat the postscript inside body_text after the signature — show it once.
  if (postscript && after && after.includes(postscript.slice(0, 40))) after = null;

  return { address, salutation, body, closing, signature, typist, after, psLabel, postscript };
}

/* ---------- re-flow ----------
   Older letters arrive with one line break per paragraph and with italic phrases broken out onto
   their own lines ("called the\nmaya.\nBy this falsity"). This rebuilds paragraphs — whitespace only.
   A "verse" keeps its lines (quoted śloka), "lines" keeps them too (address blocks), "p" is a paragraph. */
export interface Block { kind: "p" | "verse" | "lines"; lines: string[] }
const TERMINAL = /[.!?:;"”’)\]]$/;
const SHORT = 64;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const glue = (a: string, b: string) => (/[([“]$/.test(a) || /^[.,;:!?)\]”]/.test(b) ? a + b : `${a} ${b}`);
const continues = (s: string) => /^[a-z.,;:!?)\]”]/.test(s);
/** a line that stops on a function word is mid-sentence, however short it is */
const dangling = (s: string) => /\b(?:of|the|a|an|to|in|and|or|as|is|are|was|by|for|with|from|that|this|these|those|my|our|your|his|her|their|on|at|called|named|like|than|into|upon|about|be|been|not)$/i.test(s);

/** Indices of lines that belong to a quoted verse: a run of short multi-word lines, introduced by punctuation and not continued in lower case. */
function verseLines(lines: string[]): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].length >= SHORT) continue;
    let j = i; while (j < lines.length && lines[j].length < SHORT) j++;
    let end = j;
    // a short closing sentence after the verse is prose, not part of it
    while (end - i > 2 && /^[A-Z"“].*[.!?]["”]?$/.test(lines[end - 1])) end--;
    const run = lines.slice(i, end);
    const before = lines[i - 1]; const after = lines[end];
    const ok = run.length >= 2 && run.length <= 14
      && (before === undefined ? false : /[.!?:;,—–-]["”]?$/.test(before))
      && run.every((l) => words(l) >= 2)
      && run.slice(0, -1).every((l) => !/[.!?]$/.test(l))
      && !(after !== undefined && continues(after));
    if (ok) for (let k = i; k < end; k++) out.add(k);
    i = j;
  }
  return out;
}

export function reflow(text: string): Block[] {
  const blocks: Block[] = [];
  for (const chunk of text.replace(/\r/g, "").split(/\n{2,}/)) {
    const rawLines = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!rawLines.length) continue;
    // a citation the source spread over three lines: "[" / "Bg. 7.19" / "]"
    const lines: string[] = [];
    for (let i = 0; i < rawLines.length; i++) {
      if ((rawLines[i] === "[" || rawLines[i] === "(") && rawLines[i + 2] && /^[\])]/.test(rawLines[i + 2])) { lines.push(rawLines[i] + rawLines[i + 1] + rawLines[i + 2]); i += 2; }
      else lines.push(rawLines[i]);
    }
    const verse = verseLines(lines);
    let pending: string[] = [];                         // short, untouched lines waiting to become an address block or paragraphs
    const flushPending = () => {
      if (!pending.length) return;
      const addressLike = pending.length > 1 && (pending.some((l) => /\d/.test(l)) || pending.slice(0, -1).every((l) => /[,;:]$/.test(l)));
      if (addressLike) blocks.push({ kind: "lines", lines: pending });
      else for (const l of pending) blocks.push({ kind: "p", lines: [l] });
      pending = [];
    };
    const emit = (textOut: string, joined: boolean) => {
      if (!joined && textOut.length < SHORT) pending.push(textOut);
      else { flushPending(); blocks.push({ kind: "p", lines: [textOut] }); }
    };
    let cur: string | null = null; let joined = false; let afterFragment = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (verse.has(i)) {
        if (cur !== null) { emit(cur, joined); cur = null; }
        flushPending();
        const last = blocks[blocks.length - 1];
        if (verse.has(i - 1) && last?.kind === "verse") last.lines.push(line); else blocks.push({ kind: "verse", lines: [line] });
        joined = false; afterFragment = false;
        continue;
      }
      if (cur === null) { cur = line; joined = false; afterFragment = false; continue; }
      const prev = lines[i - 1];
      const open = !TERMINAL.test(prev) && (prev.length >= SHORT || joined || continues(line) || dangling(prev));
      if (afterFragment || open) {
        cur = glue(cur, line); joined = true;
        afterFragment = line.length < 40 && words(line) <= 4;
      } else { emit(cur, joined); cur = line; joined = false; afterFragment = false; }
    }
    if (cur !== null) emit(cur, joined);
    flushPending();
  }
  return blocks;
}
