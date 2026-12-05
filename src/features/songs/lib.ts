/* Songbook data layer: the contract of public/index/songs/** (scripts/build_songs.py), the raw song shape
   (public/corpus/stage3/songs/SONG_*.json, never modified), typed hooks, route builders and the stanza parser. */
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getJSON, indexUrl, corpusUrl } from "@/lib/data";
import { fold } from "@/lib/refs";

/* ---------- index contract ---------- */
export interface SongStub {
  id: string;
  t: string;                 // title (IAST)
  th: string | null;         // Devanagari title
  a: string;                 // author as found (Latin part), "Unknown" when none is named
  aid: string | null;        // author id (authors.json), null = unknown
  books: string[];           // songbook work ids
  n: number;                 // stanzas
  wc: number;
  first: string | null;      // first lyric line (IAST)
  moods: string[];           // mood ids (moods.json)
  raga: string | null;       // rāga name (ragas.json)
  dup: string | null;        // content_duplicate_of
  att?: boolean;             // the source marks the attribution "(attributed)"
  sub?: string;              // subtitle
  aka?: string[];            // also known as
  x?: "link" | "dup" | "none"; // text is not in this file: canonical verses only | duplicate | not extracted
}
export interface SongIndex { total: number; stanzas: number; words: number; songs: SongStub[] }
export interface SongAuthor { id: string; name: string; nameHi?: string; songs: number; books: string[]; family: string; code: string; attributed: number }
export interface SongBook { id: string; title: string; songs: [number | null, string][]; chapters: string[]; ch: number[] }
export interface SongMood { id: string; name: string; nameHi: string | null; songs: number }
export interface SongRaga { name: string; songs: number }
export type SongCanon = Record<string, string | null>;
export const UNKNOWN_AUTHOR = "UNKNOWN";

/* ---------- raw song file (only the fields the UI uses) ---------- */
export interface CanonLink { unit_id: string; match: "both" | "lyric" | "translation" | string }
export interface RawStanzaIndex { stanza_id: string; stanza_number: number; stanza_class: string; canonical_links: CanonLink[]; extracted: boolean; words: number; lyric_is_english?: boolean }
export interface SongMembership { work_id: string; song_number: number | null; book_title: string; chapter: string | null }
export interface AuthorityProfile {
  authority_code?: string; authority_family?: string; registry_family?: string; verification_status?: string; siddhanta_weight?: string;
  translator_status?: string; author_as_found?: string; author_attributed_marker?: boolean; registry_basis?: string; note?: string;
  [k: string]: unknown;
}
export interface RawSong {
  song_id: string; book_code: string; book_title: string; chapter_title: string;
  extraction_status?: string; content_duplicate_of: string | null;
  song_profile: {
    title: string; title_hi: string | null; author_as_found: string; author_id: string | null;
    book_memberships: SongMembership[]; subtitle: string | null; mood_categories: string[]; raga: string | null;
    also_known_as: string[]; source_url_en: string | null;
  };
  lyric_authority_profile?: AuthorityProfile; translation_authority_profile?: AuthorityProfile; authority_profile?: AuthorityProfile;
  defaults_applied?: string[];
  full_chapter_text: string; stanza_index: RawStanzaIndex[]; word_count: number;
  source_paths?: Record<string, string>;
  [k: string]: unknown;
}

/* ---------- hooks ---------- */
function useSongsJSON<R>(key: string, url: string | null): UseQueryResult<R> {
  return useQuery({ queryKey: ["songs", key], queryFn: () => getJSON<R>(url!), enabled: !!url, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });
}
export const useSongIndex = () => useSongsJSON<SongIndex>("index", indexUrl("songs/index.json"));
export const useSongAuthors = () => useSongsJSON<SongAuthor[]>("authors", indexUrl("songs/authors.json"));
export const useSongBooks = () => useSongsJSON<SongBook[]>("books", indexUrl("songs/books.json"));
export const useSongMoods = () => useSongsJSON<SongMood[]>("moods", indexUrl("songs/moods.json"));
export const useSongRagas = () => useSongsJSON<SongRaga[]>("ragas", indexUrl("songs/ragas.json"));
export const useSongCanon = (enabled: boolean) => useSongsJSON<SongCanon>("canon", enabled ? indexUrl("songs/canon.json") : null);
export const songRawPath = (id: string) => `songs/${id}.json`;
export const useSong = (id?: string | null) => useSongsJSON<RawSong>(`raw:${id}`, id ? corpusUrl(songRawPath(id)) : null);

/* ---------- routes ---------- */
export const songTo = {
  library: (by?: "books" | "authors" | "az") => `/songs${by ? `?by=${by}` : ""}`,
  song: (id: string, book?: string | null, stanza?: number | null) => `/songs/${id}${book ? `?book=${encodeURIComponent(book)}` : ""}${stanza ? `#st${stanza}` : ""}`,
  book: (id: string) => `/songs/books/${id}`,
  author: (id: string | null) => `/songs/authors/${id ?? UNKNOWN_AUTHOR}`,
};

/* ---------- reading preferences (kept on this device) ---------- */
export type SongView = "both" | "lyrics" | "translation";
interface SongPrefs { view: SongView; setView: (v: SongView) => void; wfw: boolean; setWfw: (b: boolean) => void; singScale: number; setSingScale: (n: number) => void }
export const useSongPrefs = create<SongPrefs>()(persist((set) => ({
  view: "both", setView: (view) => set({ view }),
  wfw: false, setWfw: (wfw) => set({ wfw }),
  singScale: 1, setSingScale: (n) => set({ singScale: Math.min(1.8, Math.max(0.7, Math.round(n * 10) / 10)) }),
}), { name: "vani-songs" }));

/* ---------- text helpers ---------- */
/** Search key: diacritics folded, punctuation dropped — "Kṛṣṇa-nāma" and "krsna nama" meet. */
export const searchKey = (s: string) => fold(s).replace(/[^a-z0-9ऀ-ॿ]+/g, " ").trim();
/** Sort key: folded, leading punctuation skipped (same as build_songs.py). */
export const sortKey = (s: string) => fold(s).replace(/^[^a-z0-9]+/, "") || fold(s);
/** First a–z letter of the folded text, "_" when there is none (same as the firstlines shards). */
export const songLetter = (s: string) => fold(s).match(/[a-z]/)?.[0] ?? "_";
/** The source escapes markdown punctuation (\| \* \`); a literal asterisk must not turn into emphasis. */
export const unescapeSource = (s: string) => s.replace(/\\(.)/g, (_, c: string) => (c === "*" ? "∗" : c));
export const humanize = (s: string | undefined | null) => (s ?? "").replace(/_/g, " ").trim();

export const FAMILY_LABEL: Record<string, string> = {
  PRABHUPADA: "Śrīla Prabhupāda", GAUDIYA_ACHARYA: "Gauḍīya ācāryas", SCRIPTURE: "Scripture and its speakers",
  OTHER_SAMPRADAYA: "Ācāryas of other sampradāyas", DEVOTIONAL_POET: "Devotional poets", MODERN_DEVOTEE: "Modern devotees",
  UNIDENTIFIED: "Named, not yet identified", UNKNOWN: "Author not named",
};
export const FAMILY_ONE: Record<string, string> = {
  PRABHUPADA: "Śrīla Prabhupāda’s own composition", GAUDIYA_ACHARYA: "Gauḍīya ācārya", SCRIPTURE: "Scripture (śāstra)",
  OTHER_SAMPRADAYA: "Ācārya of another sampradāya", DEVOTIONAL_POET: "Devotional poet", MODERN_DEVOTEE: "Modern devotee",
  UNIDENTIFIED: "Author named but not identified", UNKNOWN: "Author not named in the source",
};
export const FAMILY_ORDER = ["PRABHUPADA", "GAUDIYA_ACHARYA", "SCRIPTURE", "OTHER_SAMPRADAYA", "DEVOTIONAL_POET", "MODERN_DEVOTEE", "UNIDENTIFIED", "UNKNOWN"];

/** "Name · देवनागरी (attributed)" → parts. */
export function splitBilingual(s: string | null | undefined): { name: string; hi: string | null; attributed: boolean } {
  const raw = (s ?? "").replace(/\s+/g, " ").trim();
  const attributed = /\(attributed\)\s*$/i.test(raw);
  const parts = raw.replace(/\s*\(attributed\)\s*$/i, "").split(" · ").map((p) => p.trim()).filter(Boolean);
  const deva = parts.filter((p) => /[ऀ-ॿ]/.test(p));
  const latin = parts.filter((p) => !/[ऀ-ॿ]/.test(p));
  return { name: latin.join(" · ") || raw, hi: deva.join(" · ") || null, attributed };
}

/* ---------- stanza parser ---------- */
export type LyricKind = "line" | "refrain" | "label" | "cite";
export interface LyricLine { kind: LyricKind; parts: string[] }  // parts = half-lines (the source separates them with wide gaps)
export interface Stanza {
  n: number;
  headNote: string | null;        // bracketed remark on the "Stanza N — [...]" line
  lyric: LyricLine[];
  lyricNote: string | null;       // e.g. "the author's own English"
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
const REFRAIN_LABEL = /^\(((?:first|second|third|fourth)\s+)?refrain\)$/i;
const CITE_LINE = /^\((?:ŚB|SB|Bg\.?|BG|Cc\.?|CC)\s[^)]*\)$/;

const paragraphs = (lines: string[]) => lines.join("\n").split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);

function lyricLines(lines: string[]): LyricLine[] {
  const out: LyricLine[] = []; let inRefrain = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const lab = line.match(REFRAIN_LABEL);
    if (lab) { inRefrain = true; out.push({ kind: "label", parts: [`${lab[1] ? `${lab[1].trim()[0].toUpperCase()}${lab[1].trim().slice(1).toLowerCase()} r` : "R"}efrain`] }); continue; }
    if (CITE_LINE.test(line)) { out.push({ kind: "cite", parts: [line.replace(/^\(ŚB/, "(SB")] }); continue; }
    const parts = line.split(/\s{3,}|\t+/).map((p) => p.trim()).filter(Boolean);
    out.push({ kind: inRefrain || /^\(.*\)$/.test(line) ? "refrain" : "line", parts });
  }
  return out;
}

export function parseSong(text: string, index: RawStanzaIndex[] = []): Stanza[] {
  const byNum = new Map(index.map((s) => [s.stanza_number, s]));
  const stanzas: Stanza[] = [];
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
    stanzas.push({
      n: cur.n, headNote: cur.head, lyric, lyricNote: cur.lyricNote,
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
  return stanzas;
}
export const stanzaHasText = (s: Stanza) => s.lyric.length > 0 || s.translation.length > 0;

/** "term—gloss; term—gloss" → pairs (gloss is null when the source did not use the long dash). */
export function wordPairs(wfw: string): [string, string | null][] {
  return wfw.split(/;\s*/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const i = p.indexOf("—");
    return i > 0 ? [p.slice(0, i).trim(), p.slice(i + 1).trim()] : [p, null];
  });
}
