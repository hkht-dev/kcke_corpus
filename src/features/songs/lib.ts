/* Songbook data layer: the contract of public/index/songs/** (scripts/build_songs.py), the raw song shape
   (public/corpus/stage3/songs/SONG_*.json, never modified), typed hooks, route builders and the reader's settings.
   The text layer — the stanza parser, the word-for-word parts and the statements about whose English a page shows —
   is ./parse: it has no imports, so a program can run it over the whole collection. Everything it exports is
   exported here too. */
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getJSON, indexUrl, corpusUrl } from "@/lib/data";
import type { CanonLink, RawStanzaIndex, SongCanon, VerseAuthority } from "./parse";

export * from "./parse";

/* ---------- index contract ---------- */
export interface SongStub {
  id: string;
  t: string;                 // title (as the source spells it)
  th: string | null;         // Devanagari title
  a: string;                 // author as found (Latin part), "Unknown" when none is named
  aid: string | null;        // author id (authors.json), null = unknown
  books: string[];           // songbook work ids
  n: number;                 // stanzas
  wc: number;
  first: string | null;      // first sung line; an opening call ("hari he") carries the next line after " / "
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
export interface SongRaga { id?: string; name: string; songs: number }
/** purports.json — the talks of Śrīla Prabhupāda whose own title names a song (reviewed table in build_songs.py). */
export interface SongTalk { t: string; d: string | null; loc: string | null; songs: [string, number][] }   // [song id, stanza the talk is about | 0]
export interface SongPurports { talks: Record<string, SongTalk>; twins: Record<string, string>; songs: Record<string, { t: string; talks: string[] }> }
/** by_verse.json — verse id → the stanzas that are, or stand for, that verse: [index into songs, stanza, "b" | "l" | "t"]. */
export interface SongsByVerse { songs: [string, string][]; verses: Record<string, [number, number, "b" | "l" | "t"][]> }
export const UNKNOWN_AUTHOR = "UNKNOWN";
export const OTHER_SONGS = "SONGBK_OTHER_SONGS";   // "Other Songs (not in a songbook)": a list, not a book

/* ---------- raw song file (only the fields the UI uses) ---------- */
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
export type { CanonLink, RawStanzaIndex, SongCanon, VerseAuthority };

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
/** Whose translation each linked verse file holds (the verse file's own authority profile). */
export const useVerseAuthority = (enabled: boolean) => useSongsJSON<VerseAuthority>("verse-authority", enabled ? indexUrl("songs/verse_authority.json") : null);
export const useSongPurports = (enabled = true) => useSongsJSON<SongPurports>("purports", enabled ? indexUrl("songs/purports.json") : null);
export const useSongsByVerse = (enabled = true) => useSongsJSON<SongsByVerse>("by-verse", enabled ? indexUrl("songs/by_verse.json") : null);
export const songRawPath = (id: string) => `songs/${id}.json`;
export const useSong = (id?: string | null) => useSongsJSON<RawSong>(`raw:${id}`, id ? corpusUrl(songRawPath(id)) : null);

/* ---------- routes ---------- */
export const songTo = {
  library: (by?: "books" | "authors" | "az") => `/songs${by ? `?by=${by}` : ""}`,
  song: (id: string, book?: string | null, stanza?: number | null) => `/songs/${id}${book ? `?book=${encodeURIComponent(book)}` : ""}${stanza ? `#st${stanza}` : ""}`,
  book: (id: string) => `/songs/books/${id}`,
  author: (id: string | null) => `/songs/authors/${id ?? UNKNOWN_AUTHOR}`,
  ragas: () => "/songs/ragas",
  raga: (id: string) => `/songs/ragas/${encodeURIComponent(id)}`,
  mood: (id: string) => `/songs/moods/${encodeURIComponent(id)}`,
};
/** The id of a rāga page: the slug the generator writes; the same slug made here for an index written before it. */
export const ragaId = (r: SongRaga) => r.id ?? r.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/* ---------- the reader's settings (kept on this device) ---------- */
export type SongView = "both" | "lyrics" | "translation";
export const SING_SCALE = { min: 0.7, max: 1.8, step: 0.1 } as const;
export const SING_TEMPO = { min: 1, max: 9 } as const;
const within = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
interface SongPrefs {
  view: SongView; setView: (v: SongView) => void;
  wfw: boolean; setWfw: (b: boolean) => void;
  singScale: number; setSingScale: (n: number) => void;
  /** sing-along: how fast the page moves by itself (1 slow … 9 fast) */
  singTempo: number; setSingTempo: (n: number) => void;
  /** sing-along: the English of each stanza in small print under the lyric */
  singEnglish: boolean; setSingEnglish: (b: boolean) => void;
  /** sing-along: the refrain (the first stanza) written out again after every stanza */
  singRepeat: boolean; setSingRepeat: (b: boolean) => void;
}
export const useSongPrefs = create<SongPrefs>()(persist((set) => ({
  view: "both", setView: (view) => set({ view }),
  wfw: false, setWfw: (wfw) => set({ wfw }),
  singScale: 1, setSingScale: (n) => set({ singScale: within(Math.round(n * 10) / 10, SING_SCALE.min, SING_SCALE.max) }),
  singTempo: 4, setSingTempo: (n) => set({ singTempo: within(Math.round(n), SING_TEMPO.min, SING_TEMPO.max) }),
  singEnglish: false, setSingEnglish: (singEnglish) => set({ singEnglish }),
  singRepeat: false, setSingRepeat: (singRepeat) => set({ singRepeat }),
}), { name: "vani-songs" }));

/* ---------- names and plain words ---------- */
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

/** The site's own name for an author (docs/DESIGN_RULES.md, Names: always "Śrīla Prabhupāda"). The source file is not
 *  touched; the name as the source spells it stays on the author's page and in every search. */
const SITE_NAME: Record<string, string> = { AUTH_A_C_BHAKTIVEDANTA_SWAMI_PRABHUPADA: "Śrīla Prabhupāda" };
export const authorName = (aid: string | null | undefined, asFound: string) => (aid && SITE_NAME[aid]) || asFound;
export const hasSiteName = (aid: string | null | undefined) => !!aid && aid in SITE_NAME;
/** The author of a song as the lists name him: the site's name where it has one, else the name as the source has it. */
export const authorLabel = (s: SongStub) => (s.aid ? `${authorName(s.aid, s.a)}${s.att ? " (attributed)" : ""}` : "Author not named");

/** The grades of the source's authority profiles, in plain words (the code itself stays in the badge beside them).
 *  A grade that is not in these tables is shown as the source writes it, underscores as blanks. */
const WEIGHT_WORDS: Record<string, string> = {
  primary_composition: "A primary source: his own composition",
  sastra_through_prabhupada_context: "Scripture, to be read in the context Śrīla Prabhupāda gives",
  acharya_reference_expert_review: "The words of an ācārya: a reference, subject to expert review",
  comparative_reference: "A reference for comparison",
  devotional_cultural_support: "Devotional poetry: a cultural support",
  secondary_explanatory: "A secondary, explanatory source",
  reference_only_author_unknown: "For reference only: the author is not known",
  reference_only_author_unidentified: "For reference only: the author is named but not identified",
  reference_only: "For reference only",
};
const STATUS_WORDS: Record<string, string> = {
  verified: "verified",
  unverified: "not yet verified",
  needs_source_check: "still to be checked against the source",
};
const plain = (table: Record<string, string>, code: string | undefined | null) => (code ? table[code] ?? code.replace(/_/g, " ").trim() : "");
export const weightWords = (code: string | undefined | null) => plain(WEIGHT_WORDS, code);
export const statusWords = (code: string | undefined | null) => plain(STATUS_WORDS, code);

/** "term—gloss; term—gloss" → pairs. Kept for callers of the first songs page; the page itself uses wfwParts (./parse). */
export function wordPairs(wfw: string): [string, string | null][] {
  return wfw.split(/;\s*/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const i = p.indexOf("—");
    return i > 0 ? [p.slice(0, i).trim(), p.slice(i + 1).trim()] : [p, null];
  });
}
