/* Reader-only helpers: id handling, verse resolution, living word-for-word matching, saved positions. */
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import type { CiteCounts, RawVerse, VerseChapter, VerseStub, VerseToc } from "@/lib/types";
import { corpusUrl, getJSON, indexUrl } from "@/lib/data";
import { BOOK_TITLES, divisionKey, fold, rawPath, verseLabel } from "@/lib/refs";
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
/** The Invocation of Śrī Īśopaniṣad is the file ISO_00; it has a name, not a number. */
const isInvocation = (id: string) => /^ISO_0+$/.test(id);
/** verseLabel() of @/lib/refs, with the one verse that has no number named: "Īśo Invocation". */
export const shortLabel = (id: string) => (isInvocation(id) ? "Īśo Invocation" : verseLabel(id));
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
  if (isInvocation(id)) return `${BOOK_TITLES[p.book] ?? p.book}, Invocation`;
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
/** One place a synonym can sit in the verse: consecutive verse-word indexes (a compound may span several words). */
type Occ = number[];
/** `alt`: the places are alternatives (the same word several times in the verse) rather than the members of a compound.
 *  `stage`: how they were found — 0 the compound as consecutive words or as one word, 1 an exact word, 2 a word differing
 *  only in its sandhi ending, 3 a word the synonym is fused into. Up to 2 the verse word is the synonym, whole. */
interface Found { occ: Occ[]; alt: boolean; stage: 0 | 1 | 2 | 3 }
/** Where a synonym could sit, tried in that order and stopping at the first stage that finds anything. */
function candidates(parts: string[], keys: string[]): Found {
  const one = (test: (k: string) => boolean): Occ[] => keys.flatMap((k, i) => (test(k) ? [[i]] : []));
  const joined = parts.join(""), alt = parts.length === 1;
  if (parts.length > 1) {
    const runs: Occ[] = [];
    for (let i = 0; i + parts.length <= keys.length; i++) if (parts.every((p, j) => near(keys[i + j], p))) runs.push(parts.map((_, j) => i + j));
    const all = [...runs, ...one((k) => near(k, joined))].sort((x, y) => x[0] - y[0]);
    if (all.length) return { occ: all, alt: true, stage: 0 };
  }
  const cands = [...new Set([joined, ...parts])].filter(Boolean);
  let occ = one((k) => cands.includes(k));
  if (occ.length) return { occ, alt, stage: 1 };
  occ = one((k) => cands.some((c) => near(k, c)));
  if (occ.length) return { occ, alt, stage: 2 };
  return { occ: one((k) => cands.some((c) => affix(k, c))), alt, stage: 3 };
}
/** Positions (or null) → which of them form the longest run that never steps backwards. Two glosses of the same word
 *  cannot both stand on one verse word, so for them the run must move forward. */
function inOrder(pos: (number | null)[], word: string[]): boolean[] {
  const len = pos.map(() => 0), from = pos.map(() => -1);
  let best = -1;
  for (let i = 0; i < pos.length; i++) {
    const at = pos[i];
    if (at == null) continue;
    len[i] = 1;
    for (let j = 0; j < i; j++) {
      const pj = pos[j];
      if (pj != null && (pj < at || (pj === at && word[j] !== word[i])) && len[j] + 1 > len[i]) { len[i] = len[j] + 1; from[i] = j; }
    }
    if (best < 0 || len[i] > len[best]) best = i;
  }
  const keep = pos.map(() => false);
  for (let i = best; i >= 0; i = from[i]) keep[i] = true;
  return keep;
}
/** Could `part` be hidden inside `tok` by sandhi? Loose on purpose: only ever asked about the few words between two fixed points. */
const fused = (tok: string, part: string) => part.length >= 2 && tok !== part
  && (tok.includes(part) || (part.length >= 3 && (tok.includes(part.slice(1)) || tok.includes(part.slice(0, -1)))));

/** For every synonym, the verse-word indexes it corresponds to (sandhi-tolerant, best effort), plus the reverse map.
 *  The word-for-word follows the order of the verse, so after finding where each synonym *could* sit (see `candidates`):
 *  · the synonyms with a single possible place — taken in the longest run that never steps backwards — are fixed points;
 *  · a word that occurs several times (ca, na, tat…) is tied to the occurrence between its neighbours' fixed points,
 *    the n-th gloss of it to the n-th occurrence there;
 *  · a synonym that found no word of its own, or only one that an equal gloss already stands on, is looked for inside
 *    the sandhi-joined words of that same stretch (ca + eva + aham → caivāham). */
export function matchSynonyms(syns: Syn[], keys: string[]): { bySyn: number[][]; byTok: number[][] } {
  const parts = syns.map((s) => s.word.split(/[\s\-—–]+/).map(foldKey).filter(Boolean));
  const word = parts.map((p) => p.join(" "));
  const found = parts.map((p) => candidates(p, keys));
  const glosses = new Map<string, number>();
  word.forEach((w, i) => { if (found[i].alt) glosses.set(w, (glosses.get(w) ?? 0) + 1); });
  // verse words that are some synonym, whole (and which one): a fused word is never one of these
  const wholeOf = new Map<number, string>();
  found.forEach((f, i) => { if (f.stage <= 2) for (const o of f.occ) for (const t of o) if (!wholeOf.has(t)) wholeOf.set(t, word[i]); });
  const open = (t: number, w: string) => !wholeOf.has(t) || wholeOf.get(t) === w;
  // a word glossed more often than it was found: its other occurrences are altered or fused by sandhi (aham … 'ham … svadhāham)
  found.forEach((f, i) => {
    const p = parts[i][0], want = glosses.get(word[i]) ?? 0;
    if (!f.alt || parts[i].length !== 1 || f.stage > 2 || f.occ.length >= want) return;
    const have = new Set(f.occ.map((o) => o[0]));
    const add = (test: (k: string) => boolean) => keys.forEach((k, t) => { if (!have.has(t) && open(t, word[i]) && test(k)) { have.add(t); f.occ.push([t]); } });
    if (f.stage === 1) add((k) => near(k, p));
    if (f.occ.length < want) add((k) => affix(k, p));
    f.occ.sort((x, y) => x[0] - y[0]);
  });

  const anchor = inOrder(found.map((f) => (f.alt && f.occ.length === 1 ? f.occ[0][0] : null)), word);
  // the stretch of the verse each synonym must fall in: from the fixed point before it to the fixed point after it
  const lo: number[] = [], hi: number[] = [], since: number[] = [];
  for (let i = 0, at = -1, last = -1; i < syns.length; i++) { lo[i] = at; since[i] = last; if (anchor[i]) { at = found[i].occ[0][found[i].occ[0].length - 1]; last = i; } }
  for (let i = syns.length - 1, at = keys.length; i >= 0; i--) { hi[i] = at; if (anchor[i]) at = found[i].occ[0][0]; }
  const stands = new Set<string>();      // "word@verse-word" of every fixed point
  found.forEach((f, i) => { if (anchor[i]) stands.add(`${word[i]}@${f.occ[0][0]}`); });

  const hidden = (i: number): number[] => {
    const free: number[] = [];
    for (let t = Math.max(0, lo[i]); t <= Math.min(keys.length - 1, hi[i]); t++) if (!wholeOf.has(t)) free.push(t);
    if (!free.length || free.length > 5) return [];
    return free.filter((t) => parts[i].some((p) => fused(keys[t], p)));
  };
  const bySyn = found.map((f, i) => {
    if (!f.alt || anchor[i]) return f.occ.flat();
    const inside = f.occ.filter((o) => o[0] >= lo[i] && o[o.length - 1] <= hi[i] && !stands.has(`${word[i]}@${o[0]}`));
    if (inside.length > 1) {
      // the same word several times in this stretch: n-th gloss ↔ n-th occurrence; the last gloss also takes what is left over
      let rank = 0, later = 0;
      for (let j = since[i] + 1; j < syns.length && !anchor[j]; j++) if (j !== i && word[j] === word[i] && found[j].alt) { if (j < i) rank++; else later++; }
      if (rank >= inside.length) return inside[inside.length - 1];
      return later ? inside[rank] : inside.slice(rank).flat();
    }
    if (inside.length === 1) return inside[0];
    // nothing of its own in this stretch: no match at all, or only words outside it / already stood on by an equal gloss
    if (!f.occ.length || (glosses.get(word[i]) ?? 0) > 1) { const h = hidden(i); if (h.length) return h; }
    return f.occ.flat();
  });
  const byTok: number[][] = keys.map(() => []);
  bySyn.forEach((hits, si) => { for (const t of hits) byTok[t].push(si); });
  return { bySyn, byTok };
}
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
