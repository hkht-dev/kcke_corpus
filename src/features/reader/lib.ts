/* Reader-only helpers: id handling, verse resolution, living word-for-word matching, saved positions. */
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CiteCounts, RawVerse, SourceNotes, VerseChapter, VerseStub, VerseToc } from "@/lib/types";
import { corpusUrl, getJSON, indexUrl, useManifest } from "@/lib/data";
import { hasFiguresFile } from "@/features/provenance/figures";
import { BOOK_TITLES, divisionKey, rawPath, verseLabel } from "@/lib/refs";
import { authorityOf } from "@/components/AuthorityBadge";

/* ------------------------------------------------------------------ ids */
export interface ParsedId { book: string; group: string | null; nums: number[] }

/** Padding-agnostic parse: BG_2_13 / BG_02_13 -> {BG, [2,13]}; CC_MADHYA_20_108 -> {CC, MADHYA, [20,108]} */
export function parseId(id: string): ParsedId | null {
  const p = id.split("_");
  const book = p[0];
  if (!book) return null;
  let rest = p.slice(1);
  let group: string | null = null;
  if (rest.length && !/^\d/.test(rest[0])) { group = rest[0]; rest = rest.slice(1); }
  const nums = rest.map((s) => parseInt(s, 10));
  if (!nums.length || nums.some(Number.isNaN)) return null;
  return { book, group, nums };
}
export function sameVerse(a: string, b: string): boolean {
  if (a === b) return true;
  const x = parseId(a), y = parseId(b);
  return !!x && !!y && x.book === y.book && x.group === y.group && x.nums.length === y.nums.length && x.nums.every((n, i) => n === y.nums[i]);
}
const pad = (n: number, w: number) => String(n).padStart(w, "0");
export const lastNum = (id: string) => { const p = parseId(id); return p ? p.nums[p.nums.length - 1] : NaN; };

/** The file stem this id has under the corpus naming convention — BG_{chapter}_{verse:02}, SB_{canto}_{chapter:02}_{verse:03},
 *  CC_{LILA}_{chapter:02}_{verse:03}, ISO_{nn}, NOI_{nn}. Only padding and letter case are normalised ("CC_ADI_1_1" →
 *  "CC_ADI_01_001", "ISO_1" → "ISO_01"), so a hand-typed address never asks the server for a file that cannot exist.
 *  Anything else is returned unchanged. */
export function canonicalId(id: string): string {
  const p = parseId(id);
  if (!p) return id;
  const book = p.book.toUpperCase(), n = p.nums;
  if (book === "BG" && !p.group && n.length === 2) return `BG_${n[0]}_${pad(n[1], 2)}`;
  if (book === "SB" && !p.group && n.length === 3) return `SB_${n[0]}_${pad(n[1], 2)}_${pad(n[2], 3)}`;
  if (book === "CC" && p.group && n.length === 2) return `CC_${p.group.toUpperCase()}_${pad(n[0], 2)}_${pad(n[1], 3)}`;
  if ((book === "ISO" || book === "NOI") && !p.group && n.length === 1) return `${book}_${pad(n[0], 2)}`;
  return id;
}
/** Last verse number a chapter-index entry covers: "1.16–18" → 18 (grouped verses live in the first verse's file). */
export function stubEnd(s: Pick<VerseStub, "id" | "label">): number {
  const m = /[–-](\d+)$/.exec(s.label);
  return m ? parseInt(m[1], 10) : lastNum(s.id);
}

/** Last verse number a file covers (range files hold several verses). */
export function verseEnd(v: RawVerse): number {
  const r = v.verse_range as { end_verse_num?: number } | undefined;
  const e = r?.end_verse_num ?? (v.verse_num_end as number | undefined) ?? 0;
  const n = typeof v.verse_num === "number" ? v.verse_num : parseInt(String(v.verse_num), 10);
  return Math.max(Number(e) || 0, n || 0);
}
/** A file stem in the form the corpus names its verse files (see canonicalId); anything else — a bare book code
 *  ("BG", "SB"), a chapter ("BG_2"), a book that is not one of the five — is no verse, and nothing is asked for it. */
export const isVerseStem = (id: string) => /^(BG_\d+_\d{2}|SB_\d+_\d{2}_\d{3}|CC_(ADI|MADHYA|ANTYA)_\d{2}_\d{3}|(ISO|NOI)_\d{2})$/.test(id);
/** The two invocations are files numbered 0 — ISO_00 (Śrī Īśopaniṣad) and SB_2_01_000 (before the first verse of
 *  Canto 2): they have a name, not a number. There is no verse 0. */
export const isInvocation = (id: string) => /^(ISO_0+|SB_\d+_\d+_0+)$/.test(id);
/** verseLabel() of @/lib/refs, with an invocation named: "Īśo Invocation", "SB 2.1 Invocation". */
export const shortLabel = (id: string) => {
  if (!isInvocation(id)) return verseLabel(id);
  const p = id.split("_");
  return p[0] === "ISO" ? "Īśo Invocation" : `SB ${parseInt(p[1], 10)}.${parseInt(p[2], 10)} Invocation`;
};
/** The label of a chapter-index entry: "Text 2.13", "Text 1.16–18" — and an invocation by its name, with the canto
 *  it opens ("SB 2.1 Invocation"; the link from SB 1.19.40 crosses into Canto 2), never "Text 2.1.0" (A1a-05). */
export const textLabel = (s: Pick<VerseStub, "id" | "label">) => (isInvocation(s.id) ? shortLabel(s.id) : `Text ${s.label}`);
/** "Bg. 1.16–18" when the file is a range, else the plain label. `v`: the verse file, or — before it has arrived —
 *  its entry in the chapter index, which already knows the range. */
export function fullLabel(id: string, v?: RawVerse | Pick<VerseStub, "id" | "label"> | null): string {
  const base = shortLabel(id);
  if (!v) return base;
  const end = "translation" in v ? verseEnd(v as RawVerse) : stubEnd(v as Pick<VerseStub, "id" | "label">), start = lastNum(id);
  return end > start ? `${base}–${end}` : base;
}
/** Long form for citations: "Bhagavad-gītā As It Is 2.13" */
export function longLabel(id: string, v?: RawVerse | null): string {
  const p = parseId(id);
  const short = fullLabel(id, v);
  if (!p) return short;
  if (isInvocation(id)) return p.book === "ISO" ? `${BOOK_TITLES[p.book]}, Invocation` : `${BOOK_TITLES[p.book] ?? p.book} ${p.nums[0]}.${p.nums[1]}, Invocation`;
  const nums = short.replace(/^[^\d]*/, "");
  const lila = p.group ? `${p.group[0]}${p.group.slice(1).toLowerCase()}`.replace("Adi", "Ādi") + "-līlā " : "";
  return `${BOOK_TITLES[p.book] ?? p.book} ${lila}${nums}`;
}

/* ------------------------------------------------------------------ resolving guessed ids */
export class VerseNotFound extends Error {
  chapterKey: string | null;
  constructor(id: string, chapterKey: string | null) { super(`Verse ${id} not found`); this.chapterKey = chapterKey; }
}
export interface ResolvedVerse { id: string; requested: string; verse: RawVerse; via: "exact" | "variant" | "range" }

const isVerse = (v: unknown): v is RawVerse => !!v && typeof v === "object" && "translation" in (v as object);

/** Read through the shared cache — the same keys as the hooks of @/lib/data — so that nothing is fetched twice. */
const viaCache = <R,>(qc: QueryClient, key: "index" | "raw", path: string) =>
  qc.fetchQuery<R>({ queryKey: [key, path], queryFn: () => getJSON<R>(key === "index" ? indexUrl(path) : corpusUrl(path)), staleTime: Infinity });
const readVerse = async (qc: QueryClient, stem: string) => {
  const v = await viaCache<RawVerse>(qc, "raw", rawPath.verse(stem));
  if (!isVerse(v)) throw new Error("not a verse file");
  return v;
};
/** A stem that is certainly a file: its verse is already in the cache, or the citation index (keyed by file stem) counts it. */
export const stemKnown = (qc: QueryClient, stem: string) =>
  qc.getQueryData(["raw", rawPath.verse(stem)]) !== undefined || !!qc.getQueryData<CiteCounts>(["index", "citecounts.json"])?.[stem];

/** Find the file that holds a (possibly guessed) verse id — without ever asking for a file that is not there.
 *  A citation in running text is only a guess: it may name one verse of a grouped range ("Bg. 1.17" lives in the file
 *  of 1.16–18), or a chapter the corpus does not have (the Eleventh and Twelfth Cantos are cited often). So:
 *    1. a stem already read, or counted in the citation index, is a file — read it;
 *    2. otherwise the book's contents say whether the chapter exists (a few kB, read once per book);
 *    3. the chapter index lists every file stem of the chapter — the id itself, or the grouped file that covers it. */
export async function resolveVerse(id: string, qc: QueryClient): Promise<ResolvedVerse> {
  const stem = canonicalId(id);
  const via = stem === id ? "exact" : "variant";
  if (stemKnown(qc, stem)) return { id: stem, requested: id, verse: await readVerse(qc, stem), via };
  const key = divisionKey(stem), book = stem.split("_")[0];
  if (!(book in BOOK_TITLES)) throw new VerseNotFound(id, null);                    // not one of the five books
  const chPath = `verses/ch/${key}.json`;
  let ch = qc.getQueryData<VerseChapter>(["index", chPath]) ?? null;
  if (!ch) {
    const toc = await viaCache<VerseToc>(qc, "index", `verses/toc/${book}.json`).catch(() => null);
    if (toc && !toc.groups.some((g) => g.divisions.some((d) => d.key === key))) throw new VerseNotFound(id, null);       // no such chapter
    ch = await viaCache<VerseChapter>(qc, "index", chPath).catch(() => null);
  }
  if (!ch || !Array.isArray(ch.verses)) throw new VerseNotFound(id, null);
  if (ch.verses.some((s) => s.id === stem)) return { id: stem, requested: id, verse: await readVerse(qc, stem), via };
  const target = lastNum(stem);
  const group = Number.isFinite(target) ? ch.verses.find((s) => lastNum(s.id) < target && stubEnd(s) >= target) : undefined;
  if (group) return { id: group.id, requested: id, verse: await readVerse(qc, group.id), via: "range" };
  throw new VerseNotFound(id, ch.key ?? key);
}
export function useResolvedVerse(id?: string | null, enabled = true) {
  const qc = useQueryClient();
  return useQuery<ResolvedVerse, Error>({ queryKey: ["resolveVerse", id], queryFn: () => resolveVerse(id!, qc), enabled: !!id && enabled, staleTime: Infinity, gcTime: 30 * 60_000, retry: false });
}
/** Same key + fetcher as useVerse(), for warming the cache before a verse is expanded. */
export const verseQuery = (id: string) => ({ queryKey: ["raw", rawPath.verse(id)], queryFn: () => getJSON<RawVerse>(corpusUrl(rawPath.verse(id))), staleTime: Infinity });

/* ------------------------------------------------------------------ living word-for-word */
/* The parser of the word-for-word list and its matching to the verse line live in ./wordforword — a file without
   imports, so that the checks over every verse of the corpus can run it as it stands. */
export { foldKey, matchSynonyms, parseSynonyms, plainTerm, tokenizeLines, type Syn, type Tok } from "./wordforword";
export const isBengali = (s: string) => /[ঀ-৿]/.test(s);

/* ------------------------------------------------------------------ misc */
/* Colour steps for "how often cited". A few very famous verses are cited hundreds of times and most a handful, so the
   steps are spaced on a log scale — and because a log scale cannot be read off a colour, there are at most five of
   them, each with its range written out in the legend. Lengths (bars) are never drawn on this scale: they stay linear. */
export interface HeatScale {
  /** 0 for "not cited", else the strength of the step the count falls in: 0.2, 0.4 … 1 (the top step is always 1) */
  level: (count: number) => number;
  /** the steps, weakest first, with the counts each one covers */
  legend: { from: number; to: number; level: number }[];
}
export function heatScale(max: number): HeatScale {
  const STEPS = 5;
  const bounds: number[] = [];      // inclusive upper bound of each step: 1,175 → [3, 15, 68, 284, 1175]
  for (let k = 1; max > 0 && k <= STEPS; k++) {
    const b = k === STEPS ? max : Math.max(Math.floor(Math.expm1((Math.log1p(max) * k) / STEPS)), (bounds[bounds.length - 1] ?? 0) + 1);
    bounds.push(Math.min(b, max));
    if (b >= max) break;
  }
  const strength = (i: number) => (i + 1 + STEPS - bounds.length) / STEPS;
  return {
    level: (c) => { if (!(c > 0) || !bounds.length) return 0; const i = bounds.findIndex((b) => c <= b); return strength(i < 0 ? bounds.length - 1 : i); },
    legend: bounds.map((to, i) => ({ from: (bounds[i - 1] ?? 0) + 1, to, level: strength(i) })),
  };
}
export const heatBg = (h: number, v = "--c-verses") => (h > 0 ? `color-mix(in oklab, var(${v}) ${Math.round(h * 100)}%, transparent)` : "transparent");

export async function copyText(s: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(s); return true; } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = s; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove();
      return ok;
    } catch { return false; }
  }
}
export function useCopied(ms = 1600): [boolean, (s: string) => void] {
  const [copied, set] = useState(false);
  const t = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(t.current), []);
  const copy = useCallback((s: string) => {
    void copyText(s).then((ok) => { if (!ok) return; set(true); window.clearTimeout(t.current); t.current = window.setTimeout(() => set(false), ms); });
  }, [ms]);
  return [copied, copy];
}
export const isTyping = (e: KeyboardEvent) => {
  const el = e.target as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
};
export const readMinutes = (words: number) => Math.max(1, Math.round(words / 220));
export function useDocTitle(title?: string | null) {
  useEffect(() => {
    if (!title) return;
    const prev = document.title;
    document.title = `${title} — Vāṇī Atlas`;
    return () => { document.title = prev; };
  }, [title]);
}

/** A known fault of a unit's source file (a scanning error, words of the purport run into the translation …):
 *  index/source_notes.json, unit id → one plain sentence (A6b-08; the list: scripts/overrides/source_errata.json). Asked
 *  for only when the index on the server was written by the generator that writes the file (hasFiguresFile, as the
 *  prose page and the Data files page do): an older index has none, and a 404 counts as a fault. The same query as the
 *  prose page's, so the list is read once. `ready` once the answer is in or is not to be had. */
export function useSourceNote(id?: string | null): { note: string | null; ready: boolean } {
  const m = useManifest();
  const on = !!id && hasFiguresFile(m.data);
  const q = useQuery({ queryKey: ["index", "source_notes.json"], queryFn: () => getJSON<SourceNotes>(indexUrl("source_notes.json")), enabled: on, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });
  const note = id ? q.data?.[id] : undefined;
  return { note: typeof note === "string" && note.trim() ? note.trim() : null, ready: !id || (!m.isLoading && !(on && q.isLoading)) };
}

/* the authority profile is read in one place for the whole site: @/components/AuthorityBadge */
export { authorityOf, humanize, type Authority } from "@/components/AuthorityBadge";
/** Whose translation this is, as the file's own authority profile attributes it. All but 29 verses are Śrīla Prabhupāda's;
 *  the Tenth Canto after SB 10.13.34 is attributed to his disciples. (The Gītā files spell the name without its macron.) */
export function translatorOf(v: Pick<RawVerse, "authority_profile">): string {
  const a = authorityOf(v.authority_profile).author?.trim();
  if (!a) return "His Divine Grace A.C. Bhaktivedanta Swami Prabhupāda";
  return a.replace(/Prabhupada\b/, "Prabhupāda").replace(/^A\.C\./, "His Divine Grace A.C.");
}
/** The edition line to show. A file that is not Śrīla Prabhupāda's own work (authority code other than P0A) says so in
 *  its authority profile, while its top-level `source_edition` still carries the book's general wording — the profile wins. */
export function editionOf(v: Pick<RawVerse, "authority_profile" | "source_edition">): string {
  const a = authorityOf(v.authority_profile);
  return (a.code && a.code !== "P0A" && a.edition) || v.source_edition || a.edition || "";
}

/* ------------------------------------------------------------------ reading mode + saved positions */
export type ReadMode = "study" | "focus" | "recite";
/** The reading mode of the verse page, remembered on this device as the other reading choices are (A1a-25): a reader
 *  who recites daily finds Recitation again after a reload. */
export const useReaderMode = create<{ mode: ReadMode; setMode: (m: ReadMode) => void }>()(persist((set) => ({ mode: "study", setMode: (mode) => set({ mode }) }),
  { name: "vani-reader-mode", partialize: (s) => ({ mode: s.mode }) }));

/** Screen readers: skip the verse in its script and read the transliteration only (A9b-34). The same verse is otherwise
 *  read twice, the first time with a Sanskrit or Bengali voice the device may not have. Off by default: the script is
 *  only hidden from screen readers (aria-hidden) when the transliteration is on the page to be read instead. */
export const useSkipScript = create<{ skip: boolean; setSkip: (v: boolean) => void }>()(persist((set) => ({ skip: false, setSkip: (skip) => set({ skip }) }),
  { name: "vani-sr-skip-script", partialize: (s) => ({ skip: s.skip }) }));

const POS_KEY = "vani-reader-pos";
export interface SavedPos { id: string; label: string; title: string; t: number }
export function loadPositions(): Record<string, SavedPos> {
  try { const o = JSON.parse(localStorage.getItem(POS_KEY) ?? "{}"); return o && typeof o === "object" ? o : {}; } catch { return {}; }
}
export function savePosition(key: string, pos: SavedPos) {
  try {
    const all = loadPositions();
    all[key] = pos;
    const keep = Object.entries(all).sort((a, b) => b[1].t - a[1].t).slice(0, 80);
    localStorage.setItem(POS_KEY, JSON.stringify(Object.fromEntries(keep)));
  } catch { /* storage unavailable */ }
}
export function clearPosition(key: string) {
  try { const all = loadPositions(); delete all[key]; localStorage.setItem(POS_KEY, JSON.stringify(all)); } catch { /* ignore */ }
}
