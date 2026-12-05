import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useSearchParams } from "react-router-dom";
import { fold } from "@/lib/refs";
import type { LetterStub, RawLetter } from "@/lib/types";

/* =====================================================================================
   Shared helpers for the letters + people feature (dates, names, URL state, letter parsing).
   Nothing here changes corpus text: the letter parser only separates the parts that the raw
   file already duplicates (salutation, closing, signature) and re-flows hard line breaks.
   ===================================================================================== */

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const FIRST_YEAR = 1947;
export const LAST_YEAR = 1977;

/* ---------- dates (index dates may be full, year-only "1949-00-00", or null) ---------- */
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
/** The index stores year-only dates ("1949-00-00" in the raw file) as null; the letter id still carries the year. */
export function letterDate(l: { id: string; d: string | null }): string | null {
  if (l.d) return l.d;
  const m = /^LTR_(\d{4})(\d{2})(\d{2})_/.exec(l.id);
  return m && +m[1] >= 1900 ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
/** Time-lens test for these dates: a letter dated to the year only ("1949-00-00", from its id) is inside when that year touches the lens. */
export const inLensLoose = (d: string | null, lens: { from: string | null; to: string | null; test: (d: string | null) => boolean }) =>
  lens.test(d) || (!!d && d.endsWith("-00-00") && (!lens.from || d.slice(0, 4) >= lens.from.slice(0, 4)) && (!lens.to || d.slice(0, 4) <= lens.to.slice(0, 4)));
export const withDates = (ls: LetterStub[]): LetterStub[] => ls.map((l) => { const d = letterDate(l); return d === l.d ? l : { ...l, d }; });
/** Opening words for a card: markdown stars removed, a single ellipsis when the index cut the text. */
export const snippet = (sn: string) => { const s = sn.replace(/\*+/g, "").trim(); return s.length >= 150 && !/[….!?]$/.test(s) ? `${s}…` : s; };
/** Compare index dates, unknown dates last. */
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
