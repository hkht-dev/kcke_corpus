/* Reader-only helpers: id handling, verse resolution, living word-for-word matching, saved positions. */
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import type { RawVerse, VerseChapter } from "@/lib/types";
import { corpusUrl, getJSON, indexUrl } from "@/lib/data";
import { BOOK_TITLES, divisionKey, fold, rawPath, verseLabel } from "@/lib/refs";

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

/** The id as given, followed by every zero-padding convention a file stem could use. */
export function idVariants(id: string): string[] {
  const p = parseId(id);
  const out = [id];
  if (p) {
    const n = p.nums;
    if (p.book === "BG" && n.length === 2) out.push(`BG_${n[0]}_${pad(n[1], 2)}`, `BG_${pad(n[0], 2)}_${pad(n[1], 2)}`);
    else if (p.book === "SB" && n.length === 3) out.push(`SB_${n[0]}_${pad(n[1], 2)}_${pad(n[2], 3)}`, `SB_${pad(n[0], 2)}_${pad(n[1], 2)}_${pad(n[2], 3)}`);
    else if (p.book === "CC" && p.group && n.length === 2) out.push(`CC_${p.group}_${pad(n[0], 2)}_${pad(n[1], 3)}`, `CC_${p.group}_${n[0]}_${pad(n[1], 3)}`);
    else if ((p.book === "ISO" || p.book === "NOI") && n.length === 1) out.push(`${p.book}_${pad(n[0], 2)}`);
  }
  return [...new Set(out)];
}
function withLastNum(id: string, n: number): string {
  const p = id.split("_");
  const w = p[p.length - 1].length;
  p[p.length - 1] = pad(n, w);
  return p.join("_");
}

/** Last verse number a file covers (range files hold several verses). */
export function verseEnd(v: RawVerse): number {
  const r = v.verse_range as { end_verse_num?: number } | undefined;
  const e = r?.end_verse_num ?? (v.verse_num_end as number | undefined) ?? 0;
  const n = typeof v.verse_num === "number" ? v.verse_num : parseInt(String(v.verse_num), 10);
  return Math.max(Number(e) || 0, n || 0);
}
/** "Bg. 1.16–18" when the file is a range, else the plain label. */
export function fullLabel(id: string, v?: RawVerse | null): string {
  const base = verseLabel(id);
  if (!v) return base;
  const end = verseEnd(v), start = lastNum(id);
  return end > start ? `${base}–${end}` : base;
}
/** Long form for citations: "Bhagavad-gītā As It Is 2.13" */
export function longLabel(id: string, v?: RawVerse | null): string {
  const p = parseId(id);
  const short = fullLabel(id, v);
  if (!p) return short;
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
const fetchVerse = async (id: string) => {
  const v = await getJSON<RawVerse>(corpusUrl(rawPath.verse(id)));
  if (!isVerse(v)) throw new Error("not a verse file");
  return v;
};

/** Find the file that holds a (possibly guessed) verse id: exact stem, padding variants, then a range file covering it. */
export async function resolveVerse(id: string): Promise<ResolvedVerse> {
  const variants = idVariants(id);
  for (let i = 0; i < variants.length; i++) {
    try { return { id: variants[i], requested: id, verse: await fetchVerse(variants[i]), via: i === 0 ? "exact" : "variant" }; } catch { /* try next */ }
  }
  const target = lastNum(id);
  let chapterKey: string | null = null;
  if (Number.isFinite(target)) {
    for (const key of [...new Set(variants.map(divisionKey))]) {
      let ch: VerseChapter;
      try { ch = await getJSON<VerseChapter>(indexUrl(`verses/ch/${key}.json`)); } catch { continue; }
      if (!ch || !Array.isArray(ch.verses)) continue;
      chapterKey = ch.key ?? key;
      let best: string | null = null, bestN = -1;
      for (const s of ch.verses) { const n = lastNum(s.id); if (n <= target && n > bestN) { best = s.id; bestN = n; } }
      if (best) {
        try { const verse = await fetchVerse(best); if (verseEnd(verse) >= target) return { id: best, requested: id, verse, via: "range" }; } catch { /* fall through */ }
      }
      break;
    }
    if (!chapterKey) {
      // No chapter index available: range files are named after their first verse, so probe a few numbers back.
      probe: for (let n = target - 1; n >= Math.max(0, target - 4); n--) {
        for (const c of [...new Set(variants.map((v) => withLastNum(v, n)))]) {
          try {
            const verse = await fetchVerse(c);
            if (verseEnd(verse) >= target) return { id: c, requested: id, verse, via: "range" };
            break probe;
          } catch { /* next */ }
        }
      }
    }
  }
  throw new VerseNotFound(id, chapterKey);
}
export function useResolvedVerse(id?: string | null, enabled = true) {
  return useQuery<ResolvedVerse, Error>({ queryKey: ["resolveVerse", id], queryFn: () => resolveVerse(id!), enabled: !!id && enabled, staleTime: Infinity, gcTime: 30 * 60_000, retry: false });
}
/** Same key + fetcher as useVerse(), for warming the cache before a verse is expanded. */
export const verseQuery = (id: string) => ({ queryKey: ["raw", rawPath.verse(id)], queryFn: () => getJSON<RawVerse>(corpusUrl(rawPath.verse(id))), staleTime: Infinity });

/* ------------------------------------------------------------------ living word-for-word */
export interface Syn { word: string; meaning: string }
export function parseSynonyms(v: Pick<RawVerse, "synonyms_text" | "synonyms">): Syn[] {
  const t = (v.synonyms_text ?? "").trim();
  if (t) {
    const out: Syn[] = [];
    for (const part of t.split(/;\s*(?=\*[^*]+\*\s*(?:—|–|--))/)) {
      const m = part.match(/^\s*\*([^*]+)\*\s*(?:—|–|--)+\s*([\s\S]*)$/);
      if (m) out.push({ word: m[1].trim(), meaning: m[2].trim() });
      else if (out.length) out[out.length - 1].meaning += `; ${part.trim()}`;
    }
    if (out.length) {
      const last = out[out.length - 1];
      last.meaning = last.meaning.replace(/[.;]\s*$/, "");
      return out;
    }
  }
  return Object.entries(v.synonyms ?? {}).map(([word, meaning]) => ({ word, meaning: String(meaning) }));
}
export const foldKey = (s: string) => fold(s).replace(/[^a-z]/g, "");
export interface Tok { text: string; key: string | null; i: number }
/** Split verse lines into word tokens (key = folded letters, i = running word index) and separators (key null). */
export function tokenizeLines(text: string): { lines: Tok[][]; keys: string[] } {
  const keys: string[] = [];
  const lines = text.replace(/\r/g, "").split("\n").map((line) =>
    line.split(/([\s\-—–]+|[.,;:!?'"‘’“”()[\]|/]+)/).filter(Boolean).map((text): Tok => {
      const k = foldKey(text);
      if (!k) return { text, key: null, i: -1 };
      keys.push(k);
      return { text, key: k, i: keys.length - 1 };
    }));
  return { lines, keys };
}
function near(tok: string, part: string): boolean {
  if (tok === part) return true;
  if (part.endsWith("ah") && tok === `${part.slice(0, -2)}o`) return true; // visarga sandhi: paraḥ → paro, yataḥ → yato
  const max = Math.max(tok.length, part.length), min = Math.min(tok.length, part.length);
  if (min < 2) return false;
  let n = 0;
  while (n < min && tok[n] === part[n]) n++;
  return n >= Math.max(2, max <= 5 ? max - 1 : max - 2); // differs only in a sandhi ending
}
function affix(tok: string, part: string): boolean {
  if (part.length < 4) return false;
  if (tok.length > part.length && tok.startsWith(part.slice(0, -1))) return true; // yayātmā ← yayā
  return tok.length >= part.length - 1 && tok.endsWith(part.slice(1));             // …ātmā, 'smin ← asmin
}
/** For every synonym, the verse-word indexes it corresponds to (sandhi-tolerant, best effort), plus the reverse map.
 *  Tried in order, stopping at the first that finds anything: the compound as consecutive verse words or as one word,
 *  an exact member, a member differing only in its sandhi ending, and finally a member fused into a longer word. */
export function matchSynonyms(syns: Syn[], keys: string[]): { bySyn: number[][]; byTok: number[][] } {
  const byTok: number[][] = keys.map(() => []);
  const where = (test: (k: string) => boolean) => keys.flatMap((k, i) => (test(k) ? [i] : []));
  const bySyn = syns.map((s, si) => {
    const parts = s.word.split(/[\s\-—–]+/).map(foldKey).filter(Boolean);
    const joined = parts.join("");
    const cands = [...new Set([joined, ...parts])].filter(Boolean);
    let hits: number[] = [];
    if (parts.length > 1) {
      const run = new Set<number>();
      for (let i = 0; i + parts.length <= keys.length; i++) {
        if (parts.every((p, j) => near(keys[i + j], p))) for (let j = 0; j < parts.length; j++) run.add(i + j);
      }
      hits = [...new Set([...run, ...where((k) => near(k, joined))])].sort((x, y) => x - y);
    }
    if (!hits.length) hits = where((k) => cands.includes(k));
    if (!hits.length) hits = where((k) => cands.some((c) => near(k, c)));
    if (!hits.length) hits = where((k) => cands.some((c) => affix(k, c)));
    for (const i of hits) byTok[i].push(si);
    return hits;
  });
  return { bySyn, byTok };
}
export const isBengali = (s: string) => /[ঀ-৿]/.test(s);

/* ------------------------------------------------------------------ misc */
/** 0..1 on a log scale so a handful of very famous verses don't flatten everything else. */
export const heat = (c: number, max: number) => (c > 0 && max > 0 ? 0.12 + 0.88 * (Math.log1p(c) / Math.log1p(max)) : 0);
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

export interface Authority { code?: string; status?: string; family?: string; weight?: string; author?: string; edition?: string }
export function authorityOf(p: Record<string, unknown> | undefined | null): Authority {
  const s = (k: string) => (p && typeof p[k] === "string" ? (p[k] as string) : undefined);
  return { code: s("authority_code"), status: s("verification_status"), family: s("authority_family"), weight: s("siddhanta_weight"), author: s("author_attribution"), edition: s("source_edition") };
}
export const humanize = (s?: string) => (s ?? "").replace(/_/g, " ").toLowerCase().replace(/^\w/, (m) => m.toUpperCase());

/* ------------------------------------------------------------------ reading mode + saved positions */
export type ReadMode = "study" | "focus" | "recite";
export const useReaderMode = create<{ mode: ReadMode; setMode: (m: ReadMode) => void }>((set) => ({ mode: "study", setMode: (mode) => set({ mode }) }));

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
