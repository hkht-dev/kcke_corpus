import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useSearchParams } from "react-router-dom";
import { fold } from "@/lib/refs";
import type { LectureStub, LetterStub } from "@/lib/types";

/* =====================================================================================
   Shared helpers for the letters + people feature (dates, names, URL state).
   The text of a letter (its parts and paragraphs) is parsed in ./letterText and re-exported from here.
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
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.d ?? 1));
  return (p.d === null ? (short ? FMT.monthShort : FMT.monthLong) : short ? FMT.dayShort : FMT.dayLong).format(dt);
}
/* One formatter for each form, made once. `toLocaleDateString(locale, options)` builds a new formatter on every call
   (0.3 ms each): a list that formats a date for each of its 6,582 letters stood still for that long (finding A9c-06). */
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" });
const FMT = {
  dayLong: fmt({ year: "numeric", month: "long", day: "numeric" }), dayShort: fmt({ year: "numeric", month: "short", day: "numeric" }),
  monthLong: fmt({ year: "numeric", month: "long" }), monthShort: fmt({ year: "numeric", month: "short" }),
  weekday: fmt({ weekday: "long" }),
};
export const weekday = (s: string) => { const p = dateParts(s); return p && p.d !== null ? FMT.weekday.format(new Date(Date.UTC(p.y, p.m! - 1, p.d))) : ""; };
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
/** A people page that is not one person's (the index's `kind`, a reviewed list — finding A2b-14): what it is, in a
 *  neutral word, for its card and its page. A page without `kind` is a person's. */
export const KIND_LABEL: Record<"office" | "group" | "document" | "unknown", string> = {
  office: "Office or firm", group: "Addressed together", document: "Document", unknown: "Recipient not recorded",
};
/** Opening words for a card: markdown stars removed, a single ellipsis when the index cut the text. */
export const snippet = (sn: string) => { const s = sn.replace(/\*+/g, "").trim(); return s.length >= 150 && !/[….!?]$/.test(s) ? `${s}…` : s; };
/** Compare index dates, unknown dates last ("1949-00-00" sorts before every full date of 1949). */
export const byDate = (a: string | null, b: string | null) => (a ?? "9999").localeCompare(b ?? "9999");

/* ---------- names ---------- */
const TITLES = "mr|mrs|ms|miss|messrs|dr|prof|professor|sri|sriman|srimati|shri|shriman|smt|sir|rev|pandit|the|his|her|hon'?ble";
/** Titles in front of a name, also two joined by "&", "and" or "/" ("Smt. & Sri …", "Mr. and Mrs. …"): the joiner goes
 *  only when another title follows it, so "Sri Andrew" and "The And Company" keep their names. */
const HONORIFIC = new RegExp(`^(?:(?:${TITLES})\\b\\.?\\s+(?:(?:&|and|/)\\s+(?=(?:${TITLES})\\b))?)+`);
/** Sort key: diacritic-folded, without leading punctuation or honorifics ("Mr. Robert Keene" → "robert keene",
 *  "Smt. & Sri Sadajiwatlal Chandulal Bahl" → "sadajiwatlal chandulal bahl"). */
export function nameKey(name: string): string {
  const f = fold(name).replace(/^[^a-z0-9]+/, "");
  const s = f.replace(HONORIFIC, "").replace(/^[^a-z0-9]+/, "");
  return s || f;
}
/** The letter of the A–Z strip for a sort key (nameKey): "A" … "Z", or "#" for a digit or another character. */
export function azOfKey(key: string): string {
  const c = key[0];
  return c && c >= "a" && c <= "z" ? c.toUpperCase() : "#";
}
export const azOf = (name: string): string => azOfKey(nameKey(name));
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
/** Every person a letter is listed under. The letter index names them all in `toSlugs` once its generator writes that
 *  field (asked of index-b, finding A2b-04); until then it knows the first-named recipient only. */
export const recipientSlugs = (l: LetterStub): string[] => (l as LetterStub & { toSlugs?: string[] }).toSlugs ?? [l.toSlug];
/** Are two spellings the same name once diacritics, capitals, spaces and punctuation are set aside ("Brahmananda" ·
 *  "Brahmānanda"), or by the list of known variants ("Hansadutta" · "Haṁsadūta")? A title or an added name makes them
 *  different ("Mr. Gupta" · "Gupta"), and so they stay as written. */
export function sameSpelling(a: string, b: string): boolean {
  const key = (s: string) => { const k = fold(s).replace(/[^a-z0-9]+/g, ""); return NAME_ALIAS[k] ?? k; };
  const ka = key(a);
  return !!ka && ka === key(b);
}
/** An addressee line that is a long list of names ("Brahmananda, Hayagriva, Kīrtanānanda, Satsvarupa, Gargamuni, …"),
 *  for a heading that holds two lines: the first name and how many more are named. null for every other line — up to
 *  60 characters, or fewer than three entries between commas (two entries are as often one person and an office).
 *  `others` is a number only where the line can be counted: null when the source cut the line ("…"), ends it with
 *  "others", joins names without a comma, or names two people in one entry; 0 when the entries after the first are a
 *  postal address. A name given twice counts once. */
export function longList(to: string): { first: string; others: number | null } | null {
  if (to.length <= 60) return null;
  const parts = to.replace(PARENS, " ").split(",").map((t) => t.trim()).filter(Boolean);
  if (parts.length < 3) return null;
  const rest = parts.slice(1);
  if (rest.some((t) => /\d/.test(t))) return { first: parts[0], others: 0 };
  const vague = /(?:\.\.\.|…)\s*$/.test(to) || rest.some((t) => /^(?:and\s+)?others?\b/i.test(t)) || /\)\s*[^\s,)]/.test(to) || parts.some((t) => /\band\b|&|\//.test(t));
  if (vague) return { first: parts[0], others: null };
  const keys = new Set(parts.map((t) => fold(t).replace(/[^a-z0-9]+/g, "")));
  return { first: parts[0], others: keys.size - 1 };
}
/** "Ramesvara and 8 others" · "ISKCON Boston and others" · "Bali Mardan" */
export const listHeading = (l: { first: string; others: number | null }) => (l.others === 0 ? l.first : l.others === null ? `${l.first} and others` : `${l.first} and ${plural(l.others, "other")}`);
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

/* ---------- the text of a letter ----------
   The parser (salutation, closing, signature, typist's reference, postscript) and the re-flow of hard line breaks live in
   ./letterText — a file without imports, so that the release check runs the very same code over every letter. */
export { parseLetter, passagePlaces, reflow, type Block, type LetterPlace, type ParsedLetter } from "./letterText";
