import type { LectureCol, VerseBook } from "./types";

export const BOOK_TITLES: Record<string, string> = {
  BG: "Bhagavad-gītā As It Is", SB: "Śrīmad-Bhāgavatam", CC: "Śrī Caitanya-caritāmṛta", ISO: "Śrī Īśopaniṣad", NOI: "The Nectar of Instruction",
};
export const BOOK_SHORT: Record<string, string> = { BG: "Bg.", SB: "SB", CC: "Cc.", ISO: "Īśo", NOI: "NoI" };
const LILA: Record<string, string> = { ADI: "Ādi", MADHYA: "Madhya", ANTYA: "Antya" };

export const verseBook = (id: string) => id.split("_")[0] as VerseBook;

/** BG_2_13 -> "BG_2"; SB_1_02_006 -> "SB_1_02"; CC_MADHYA_20_108 -> "CC_MADHYA_20"; ISO_02 -> "ISO" */
export function divisionKey(id: string): string {
  const p = id.split("_");
  if (p[0] === "ISO" || p[0] === "NOI") return p[0];
  return p.slice(0, -1).join("_");
}
/** shard file name under index/xref/ */
export function xrefShard(id: string): string {
  const p = id.split("_");
  if (p[0] === "SB" || p[0] === "CC") return `${p[0]}_${p[1]}`;
  return p[0];
}
/** Human label: "Bg. 2.13", "SB 1.2.6", "Cc. Madhya 20.108", "Īśo 2" */
export function verseLabel(id: string): string {
  const p = id.split("_"); const n = (s: string) => String(parseInt(s, 10));
  switch (p[0]) {
    case "BG": return `Bg. ${n(p[1])}.${n(p[2])}`;
    case "SB": return `SB ${n(p[1])}.${n(p[2])}.${n(p[3])}`;
    case "CC": return `Cc. ${LILA[p[1]] ?? p[1]} ${n(p[2])}.${n(p[3])}`;
    case "ISO": return `Īśo ${n(p[1])}`;
    case "NOI": return `NoI ${n(p[1])}`;
    default: return id;
  }
}
/** Label for a division key: "Chapter 2", "Canto 1 · Chapter 2", "Madhya-līlā · Chapter 20" */
export function divisionLabel(key: string): string {
  const p = key.split("_"); const n = (s: string) => String(parseInt(s, 10));
  if (p[0] === "BG") return `Chapter ${n(p[1])}`;
  if (p[0] === "SB") return `Canto ${n(p[1])} · Chapter ${n(p[2])}`;
  if (p[0] === "CC") return `${LILA[p[1]] ?? p[1]}-līlā · Chapter ${n(p[2])}`;
  return BOOK_TITLES[p[0]] ?? key;
}

/* ---------- raw mirror paths (relative to CORPUS_BASE) ---------- */
export const rawPath = {
  verse: (id: string) => `verses/${verseBook(id)}/${id}.json`,
  lecture: (id: string, col: LectureCol) => `lectures/${col}_v2/${id}.json`,
  letter: (id: string) => `letters/${id}.json`,
  prose: (code: string, stem: string) => `other_texts/${code}/${stem}.json`,
};

/* ---------- app routes (single source of truth for links) ---------- */
export const to = {
  home: () => "/",
  library: () => "/read",
  book: (book: string) => `/read/${book}`,
  chapter: (divKey: string) => `/read/${verseBook(divKey)}/${divKey}`,
  verse: (id: string) => `/verse/${id}`,
  compare: (id: string) => `/compare/${id}`,
  proseBooks: () => "/books",
  proseBook: (code: string) => `/books/${code}`,
  proseChapter: (code: string, stem: string) => `/books/${code}/${stem}`,
  lectures: () => "/lectures",
  lecture: (id: string, seg?: number | null) => `/lectures/${id}${seg ? `#S${String(seg).padStart(2, "0")}` : ""}`,
  qa: () => "/qa",
  letters: () => "/letters",
  letter: (id: string) => `/letters/${id}`,
  people: () => "/people",
  person: (slug: string) => `/people/${slug}`,
  timeline: () => "/timeline",
  globe: () => "/globe",
  place: (slug: string) => `/places/${slug}`,
  day: (date: string) => `/day/${date}`,
  today: () => "/today",
  dictionary: () => "/dictionary",
  word: (w: string) => `/dictionary/${encodeURIComponent(w)}`,
  slokas: () => "/slokas",
  search: (q?: string) => `/search${q ? `?q=${encodeURIComponent(q)}` : ""}`,
  explore: () => "/explore",
  /** a file or folder of the stage 3 mirror in the source browser; without a path, the browser's root */
  source: (relPath = "") => (relPath ? `/source/${relPath}` : "/source"),
  /** the source-file browser itself (no trailing slash, unlike source("")) */
  sources: () => "/source",
  whatsNew: () => "/whats-new",
  openData: () => "/open-data",
  about: () => "/about",
  me: () => "/me",
  login: () => "/login",
  /* added at integration: features that had been spelling these out by hand (the feature folders keep their own richer helpers) */
  places: () => "/places",
  songs: () => "/songs",
  song: (id: string) => `/songs/${id}`,
  knowledge: () => "/knowledge",
  /** the six knowledge catalogues, listed (each catalogue has its own builder in lib/kg: kgTo.catalog) */
  catalogues: () => "/knowledge/browse",
  pipeline: () => "/pipeline",
  /** stage 3 → stage 4 view of one unit; kind: v verse · l talk · t letter · b prose chapter · s song */
  stage4: (kind: string, id: string) => `/stage4/${kind}/${encodeURIComponent(id)}`,
  journeys: () => "/journeys",
  journey: (slug: string) => `/journeys/${slug}`,
  network: () => "/people/network",
  constellation: (kind?: string, id?: string) => (kind && id ? `/constellation/${kind}/${encodeURIComponent(id)}` : "/constellation"),
  embed: () => "/embed",
  highlights: () => "/me/highlights",
  admin: () => "/admin/access",      // the one admin page so far: who may read the site (features/me)
};

/** Fold IAST diacritics: "kṛṣṇa" -> "krsna" */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const CAT_LABEL: Record<string, string> = {
  regular_class: "Class", room_conversation: "Room conversation", morning_walk: "Morning walk", initiation: "Initiation",
  interview: "Interview", arrival_address: "Arrival address", festival: "Festival", university_talk: "University talk",
  song_purport: "Song purport", press_conference: "Press conference", general_conversation: "Conversation", discussion: "Discussion",
  ceremony: "Ceremony", departure_address: "Departure address", public_lecture: "Public lecture", darsana: "Darśana",
};
export const catLabel = (c: string) => CAT_LABEL[c] ?? c.replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase());

export function fmtDate(d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" }) {
  if (!d) return "Undated";
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, day || 1)).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
}

/* ---------- citation detection in running text (best-effort; the drawer handles misses) ---------- */
const pad = (s: string, n: number) => String(parseInt(s, 10)).padStart(n, "0");
export const CITE_RE = /\b(?:(Bg\.?|BG|Bhagavad-g[īi]t[āa])\s*(\d{1,2})\.(\d{1,2})|(SB|Bh[āa]g\.?|Śrīmad-Bhāgavatam|Srimad-Bhagavatam)\s*(\d{1,2})\.(\d{1,2})\.(\d{1,3})|(Cc\.?|CC)\s*(Ādi|Adi|Madhya|Antya)(?:-l[īi]l[āa])?\s*(\d{1,2})\.(\d{1,3}))/g;
/** Turn a regex match of CITE_RE into a (guessed) canonical verse id. */
export function citeToId(m: RegExpMatchArray): string {
  // File stems: BG_{chapter}_{verse:02}, SB_{canto}_{chapter:02}_{verse:03}, CC_{LILA}_{chapter:02}_{verse:03}
  if (m[1]) return `BG_${parseInt(m[2], 10)}_${pad(m[3], 2)}`;
  if (m[4]) return `SB_${parseInt(m[5], 10)}_${pad(m[6], 2)}_${pad(m[7], 3)}`;
  return `CC_${fold(m[9]).toUpperCase()}_${pad(m[10], 2)}_${pad(m[11], 3)}`;
}
