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
/** Human label: "Bg. 2.13", "SB 1.2.6", "Cc. Madhya 20.108", "Īśo 2"; the two files numbered 0 are invocations
 *  ("SB 2.1 Invocation", "Īśo Invocation"); an id without its numbers is returned as it is (never "Bg. NaN.NaN"). */
export function verseLabel(id: string): string {
  const p = id.split("_"); const n = (s: string) => String(parseInt(s, 10));
  const want = p[0] === "BG" ? 2 : p[0] === "SB" || p[0] === "CC" ? 3 : 1;
  if (p.length < want + 1 || p.slice(-(p[0] === "CC" ? 2 : want)).some((s) => Number.isNaN(parseInt(s, 10)))) return id;
  switch (p[0]) {
    case "BG": return `Bg. ${n(p[1])}.${n(p[2])}`;
    case "SB": return n(p[3]) === "0" ? `SB ${n(p[1])}.${n(p[2])} Invocation` : `SB ${n(p[1])}.${n(p[2])}.${n(p[3])}`;
    case "CC": return `Cc. ${LILA[p[1]] ?? p[1]} ${n(p[2])}.${n(p[3])}`;
    case "ISO": return n(p[1]) === "0" ? "Īśo Invocation" : `Īśo ${n(p[1])}`;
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

/* ---------- app routes (single source of truth for links) ----------
 * Every link of the site is built here or by a feature's own builder: kgTo (lib/kg.ts, the knowledge pages), songTo
 * (features/songs/lib.ts), s4To (lib/stage4.ts). A page's address is not written by hand (finding A10a-08). */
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
  /** search by meaning (features/sem), with a thought already asked; its map of every passage */
  meaning: (q?: string) => `/meaning${q ? `?q=${encodeURIComponent(q)}` : ""}`,
  meaningMap: () => "/meaning/map",
  explore: () => "/explore",
  /** one of the pictures of Explore (features/explore/routes.tsx) */
  exploreView: (view: "atlas" | "heat" | "trends" | "flows" | "words") => `/explore/${view}`,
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
  // index-b's request on A2a-08: a song sung without a purport (a bhajana), and a kīrtana recorded without a spoken
  // transcript — given to their files by the index's reviewed list (scripts/overrides/talk_kinds.json)
  song: "Song", kirtana: "Kīrtana",
};
export const catLabel = (c: string) => CAT_LABEL[c] ?? c.replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase());

/** One formatter per set of options, made once: toLocaleDateString builds a new one on every call (0.3–0.5 ms each;
 *  letters-people's note for A9c-06). The same options give the same formatter, so every output is as before. */
const DATE_FMT = new Map<string, Intl.DateTimeFormat>();
export function fmtDate(d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" }) {
  if (!d) return "Undated";
  const [y, m, day] = d.split("-").map(Number);
  const key = JSON.stringify(opts);
  let f = DATE_FMT.get(key);
  if (!f) DATE_FMT.set(key, (f = new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: "UTC" })));
  return f.format(new Date(Date.UTC(y, (m || 1) - 1, day || 1)));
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

/* ---------- the link code of the source: "[[bg/4/9|[Bg. 4.9] ]]" (pure — the pages, the excerpts of /meaning and the checks read it alike) ---------- */
/** Link code that the source's conversion left in the text: 3,221 links in 1,550 verse files and 88 prose chapters
 *  (counted over the stage 3 mirror, 6 Dec 2026) — "[[bg/11/39|(Bg. 11.39)]]" and, with the label in square brackets,
 *  "[[sb/2/3/19|[SB 2.3.19] ]]". The page shows the label and links it to the verse the path names (wikiTarget).
 *  Read as the search index reads it (scripts/build_search.mjs, WIKI and plain()): a path has no space in it, so the
 *  "[[Someone may say …" of 18 talk passages — words of the transcript — is left alone. Group 3: closing brackets
 *  between the label and the link's "]]" — a "]" that ends a bracket the text opened before the link stays on the page
 *  ("hearing [*śravaṇaṁ kīrtanaṁ viṣṇoḥ* [[sb/7/5/23|SB 7.5.23] ]]," in SB 10.6.3; "[\"Hari, Kṛṣṇa, is constantly to
 *  be praised\" … [[cc/adi/17/31|[Cc. Ādi 17.31] ] ]]" in The Science of Self-Realization); any other is the
 *  conversion's own and is not shown. */
const WIKI = /\[\[([^\s\][|]+)\|\s*((?:[^\][]|\[[^\][]*\])*?)(\]*)\s*\]\]/g;
/** What is left of a link whose other end the source lost: the opening of a link written around another link
 *  ("[[bg/2/13|[[bg/2/13|(Bg. 2.13)]]] ]]", once) and a closing "]]" right after a label that closes no bracket of the
 *  text ("(Bg. 15.15)]]", twice). */
const WIKI_OPEN = /\[\[[^\s\][|]+\|/g;
const WIKI_CLOSE = /(\([^()\n]{2,40}\)|\[[^\][\n]{2,40}\])\s?\]\](?!\])/g;
/** How many square brackets the text has opened and not closed, after `s`, from `depth` before it. */
function depthAfter(depth: number, s: string): number {
  for (const c of s) depth = c === "[" ? depth + 1 : c === "]" ? Math.max(0, depth - 1) : depth;
  return depth;
}
/** The text with each link replaced by what `put` makes of it (path, label without its outer spaces) and the link
 *  code that lost its other end taken out. One reading for the page (Inline of @/components/RichText) and for plain text (unwiki). */
export function readLinks(raw: string, put: (path: string, label: string) => string): string {
  let depth = 0, at = 0;
  const text = raw.replace(WIKI, (all: string, path: string, label: string, extra: string, offset: number) => {
    depth = depthAfter(depth, raw.slice(at, offset).replace(WIKI_OPEN, ""));
    at = offset + all.length;
    const l = label.trim(), keep = extra.slice(0, depth);
    depth = depthAfter(depthAfter(depth, l), keep);
    return put(path, l) + keep;
  }).replace(WIKI_OPEN, "");
  return text.replace(WIKI_CLOSE, (all: string, label: string, offset: number) => (depthAfter(0, text.slice(0, offset) + label) >= 2 ? all : label));
}
export const hasWiki = (s: string) => s.includes("[[") || s.includes("]]");
const numOf = (s: string | undefined) => (s && /^\d/.test(s) ? parseInt(s, 10) : NaN);
/** The verse a link's path names, as a file stem: "bg/4/9" → BG_4_09; "sb/7/5/23-24" → SB_7_05_023 (a group of verses
 *  lives in the file of its first; the drawer finds the group of any verse in it); "cc/madhya/22/31" →
 *  CC_MADHYA_22_031; "iso/1" → ISO_01; "iso/0b", the Invocation → ISO_00; "noi/2" → NOI_02; "Bhāg./2/3/10" →
 *  SB_2_03_010. Anything else → null, and the label is read like any other text.
 *  The path is the target, not the number in the label: in 19 of the 3,221 links the label carries a slip of the source
 *  and the path names the verse that is quoted — "[Bg. 9.59]" (nine times; the Gītā's ninth chapter has 34 verses) for
 *  Bg. 2.59, "[Cc. Antya 20.29, Śikṣāṣṭaka 5]" (nine) for Antya 20.32 ("ayi nanda-tanuja"), "(Bg. 6.28)" for Bg. 6.27
 *  ("praśānta-manasaṁ"). Every one of the 3,221 paths names a verse of the library. */
export function wikiTarget(path: string): string | null {
  const [head, ...rest] = path.split("/");
  const book = fold(head ?? "").replace(/\.$/, "");
  if (book === "cc") {
    const lila = fold(rest[0] ?? ""), c = numOf(rest[1]), v = numOf(rest[2]);
    return rest.length === 3 && /^(adi|madhya|antya)$/.test(lila) && c >= 0 && v >= 0 ? `CC_${lila.toUpperCase()}_${String(c).padStart(2, "0")}_${String(v).padStart(3, "0")}` : null;
  }
  const n = rest.map(numOf);
  if (!n.length || n.some(Number.isNaN)) return null;
  if (book === "bg" && n.length === 2) return `BG_${n[0]}_${String(n[1]).padStart(2, "0")}`;
  if ((book === "sb" || book === "bhag") && n.length === 3) return `SB_${n[0]}_${String(n[1]).padStart(2, "0")}_${String(n[2]).padStart(3, "0")}`;
  if ((book === "iso" || book === "noi") && n.length === 1) return `${book.toUpperCase()}_${String(n[0]).padStart(2, "0")}`;
  return null;
}
/** The text as it reads, every link reduced to its label — for measuring a line, and for places that show the text
 *  plain (an excerpt, a list). The same words as the search index's plain() gives, as far as link code goes. */
export function unwiki(text: string): string {
  return hasWiki(text) ? readLinks(text, (_path, label) => label) : text;
}
