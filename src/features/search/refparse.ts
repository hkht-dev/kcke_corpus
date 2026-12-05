/**
 * Direct references typed into the search box or the command palette:
 *   "bg 2.13" · "sb 1.2.6" · "cc madhya 20.108" · "iso 1" · "noi 5" · "bg 2" (chapter) · "1975-04-19" · "19 apr 1975"
 * Verse references are resolved against vani-refs.json in the search bundle (written by scripts/build_search.mjs), which lists
 * every verse file that really exists — so "bg 1.17" lands on the BG_1_16 file that covers verses 16–18.
 */
import { useQuery } from "@tanstack/react-query";
import { BOOK_TITLES, divisionLabel, fmtDate, fold, to, verseLabel } from "@/lib/refs";
import type { VerseBook } from "@/lib/types";
import { PAGEFIND_BASE } from "./pagefind";

/** division → file-stem prefix, zero-pad width of the verse number, runs of [from, to] (third item = one grouped file) */
export interface RefDivision { p: string; w: number; v: [number, number, 1?][] }
export interface RefsFile {
  generatedAt: string;
  mode: string;
  counts: Record<string, number>;
  proseBooks: Record<string, string>;
  /** songbook id → title */
  songBooks?: Record<string, string>;
  divisions: Record<string, RefDivision>;
}
/** [id, title, first lyric line, author, …also known as] */
export type SongRow = [string, string, string, string, ...string[]];
export interface SongsFile { generatedAt: string; songs: SongRow[] }

/** Tiny companion file of the search index (≈20 kB). `enabled` lets callers defer it until first use. */
export function useRefsFile(enabled = true) {
  return useQuery({
    queryKey: ["pagefind", "vani-refs"],
    enabled,
    staleTime: Infinity,
    retry: false,
    queryFn: async (): Promise<RefsFile | null> => {
      try {
        const r = await fetch(`${PAGEFIND_BASE}vani-refs.json`);
        if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) return null;
        return (await r.json()) as RefsFile;
      } catch { return null; }
    },
  });
}

/** Titles and first lines of every song (≈60 kB gzipped) — for jumping to a song by name from the palette. */
export function useSongsFile(enabled = true) {
  return useQuery({
    queryKey: ["pagefind", "vani-songs"],
    enabled,
    staleTime: Infinity,
    retry: false,
    queryFn: async (): Promise<SongsFile | null> => {
      try {
        const r = await fetch(`${PAGEFIND_BASE}vani-songs.json`);
        if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) return null;
        return (await r.json()) as SongsFile;
      } catch { return null; }
    },
  });
}

export type ParsedRef =
  | { type: "verse"; book: VerseBook; key: string; parts: (string | number)[]; verse: number }
  | { type: "chapter"; book: VerseBook; key: string; parts: (string | number)[] }
  | { type: "day"; date: string };

const LILAS: Record<string, string> = { adi: "ADI", madhya: "MADHYA", antya: "ANTYA", "1": "ADI", "2": "MADHYA", "3": "ANTYA" };
const SEP = String.raw`\s*[.:,\s]\s*`;
const RANGE = String.raw`(?:\s*[-–]\s*\d{1,3})?`;
const RE_BG = new RegExp(String.raw`^(?:bg|gita|bhagavad[- ]?gita(?: as it is)?)\.?\s*(\d{1,2})(?:${SEP}(\d{1,2})${RANGE})?$`);
const RE_SB = new RegExp(String.raw`^(?:sb|bhag|bhagavatam|srimad[- ]?bhagavatam)\.?\s*(\d{1,2})${SEP}(\d{1,2})(?:${SEP}(\d{1,3})${RANGE})?$`);
const RE_CC = new RegExp(String.raw`^(?:(?:cc|caitanya[- ]?caritamrta)\.?\s*(adi|madhya|antya|[123])|(adi|madhya|antya))(?:[- ]?lila)?${SEP}(\d{1,2})(?:${SEP}(\d{1,3})${RANGE})?$`);
const RE_ISO = /^(?:sri )?(?:iso|isopanisad)\.?\s*(\d{1,2}|inv(?:ocation)?)$/;
const RE_NOI = /^(?:noi|nectar of instruction|upadesamrta)\.?\s*(\d{1,2})$/;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MON = String.raw`(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?`;
const RE_ISO_DATE = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/;
const RE_DMY = new RegExp(String.raw`^(\d{1,2})(?:st|nd|rd|th)?\s+${MON},?\s+(\d{4})$`);
const RE_MDY = new RegExp(String.raw`^${MON}\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$`);

function isoDate(y: number, m: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  if (y < 1896 || y > 1977) return null; // Śrīla Prabhupāda's lifetime
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Parse a typed reference. Returns null for ordinary search text. */
export function parseRef(input: string): ParsedRef | null {
  const q = fold(input).trim().replace(/\s+/g, " ");
  if (!q || q.length > 60) return null;
  let m: RegExpMatchArray | null;
  if ((m = q.match(RE_ISO_DATE))) { const date = isoDate(+m[1], +m[2], +m[3]); return date ? { type: "day", date } : null; }
  if ((m = q.match(RE_DMY))) { const date = isoDate(+m[3], MONTHS.indexOf(m[2]) + 1, +m[1]); return date ? { type: "day", date } : null; }
  if ((m = q.match(RE_MDY))) { const date = isoDate(+m[3], MONTHS.indexOf(m[1]) + 1, +m[2]); return date ? { type: "day", date } : null; }
  if ((m = q.match(RE_BG))) {
    const parts = [+m[1]];
    return m[2] ? { type: "verse", book: "BG", key: `BG:${+m[1]}`, parts, verse: +m[2] } : { type: "chapter", book: "BG", key: `BG:${+m[1]}`, parts };
  }
  if ((m = q.match(RE_SB))) {
    const parts = [+m[1], +m[2]]; const key = `SB:${+m[1]}:${+m[2]}`;
    return m[3] ? { type: "verse", book: "SB", key, parts, verse: +m[3] } : { type: "chapter", book: "SB", key, parts };
  }
  if ((m = q.match(RE_CC))) {
    const lila = LILAS[m[1] ?? m[2]]; const parts = [lila, +m[3]]; const key = `CC:${lila}:${+m[3]}`;
    return m[4] ? { type: "verse", book: "CC", key, parts, verse: +m[4] } : { type: "chapter", book: "CC", key, parts };
  }
  if ((m = q.match(RE_ISO))) return { type: "verse", book: "ISO", key: "ISO", parts: [], verse: m[1].startsWith("inv") ? 0 : +m[1] };
  if ((m = q.match(RE_NOI))) return { type: "verse", book: "NOI", key: "NOI", parts: [], verse: +m[1] };
  return null;
}

export interface RefTarget {
  type: "verse" | "chapter" | "day";
  href: string;
  /** "Bg. 2.13" · "Bhagavad-gītā As It Is · Chapter 2" · "19 April 1975" */
  label: string;
  sub: string;
  /** canonical verse id (verse targets only) */
  verseId?: string;
}

const pad = (n: number, w: number) => String(n).padStart(w, "0");
/** File-stem conventions of the stage-3 mirror, used only when vani-refs.json is not available. */
function guessPrefix(r: Extract<ParsedRef, { type: "verse" | "chapter" }>): { p: string; w: number } {
  switch (r.book) {
    case "BG": return { p: `BG_${r.parts[0]}`, w: 2 };
    case "SB": return { p: `SB_${r.parts[0]}_${pad(r.parts[1] as number, 2)}`, w: 3 };
    case "CC": return { p: `CC_${r.parts[0]}_${pad(r.parts[1] as number, 2)}`, w: 3 };
    default: return { p: r.book, w: 2 };
  }
}

/**
 * Turn a parsed reference into a route. With the refs file the answer is exact (null when the verse does not exist);
 * without it the id is built from the mirror's naming convention.
 */
export function resolveRef(r: ParsedRef | null, refs?: RefsFile | null): RefTarget | null {
  if (!r) return null;
  if (r.type === "day") return { type: "day", href: to.day(r.date), label: fmtDate(r.date), sub: "Everything spoken and written on this day" };
  const div = refs?.divisions?.[r.key];
  if (refs && !div) return null; // the index knows every division: this chapter does not exist
  const { p, w } = div ?? guessPrefix(r);
  const bookTitle = BOOK_TITLES[r.book] ?? r.book;
  if (r.type === "chapter") {
    const single = r.book === "ISO" || r.book === "NOI";
    return { type: "chapter", href: single ? to.book(r.book) : to.chapter(p), label: single ? bookTitle : `${bookTitle} · ${divisionLabel(p)}`, sub: "Open the chapter" };
  }
  let start = r.verse, end = r.verse;
  if (div) {
    const run = div.v.find(([a, b]) => r.verse >= a && r.verse <= b);
    if (run) { if (run[2]) { start = run[0]; end = run[1]; } }
    else {
      // a number between two files belongs to the file before it (a group whose end was not recorded)
      const before = div.v.filter(([, b]) => b < r.verse).pop();
      const after = div.v.some(([a]) => a > r.verse);
      if (!before || !after) return null; // outside the chapter: no such verse
      start = before[1]; end = r.verse;
    }
  }
  const verseId = `${p}_${pad(start, w)}`;
  let label = verseLabel(verseId);
  if (r.book === "ISO" && start === 0) label = "Īśo Invocation";
  if (end > start) label += `–${end}`;
  const where = r.book === "ISO" || r.book === "NOI" ? bookTitle : `${bookTitle} · ${divisionLabel(p)}`;
  return { type: "verse", href: to.verse(verseId), label, sub: where, verseId };
}
