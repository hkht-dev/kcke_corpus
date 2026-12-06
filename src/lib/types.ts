/* =====================================================================================
   THE INDEX CONTRACT
   scripts/build_index.py generates every file below into public/index/ from the untouched
   mirror in public/corpus/stage3/. The UI reads ONLY these files plus the raw mirror files.
   All verse ids everywhere in the index are CANONICAL = the verse file stem, e.g.
   BG_2_13, SB_1_02_006, CC_MADHYA_20_108, ISO_02, NOI_05 (the chapter of BG and the canto of SB are NOT
   zero-padded; verses are: BG 2 digits, SB/CC 3 digits). A file may cover a verse range
   (e.g. BG 1.16-18 lives in one file); refs to any verse of the range resolve to that file id.
   Dates are ISO "YYYY-MM-DD" or null when unknown.
   ===================================================================================== */

export type VerseBook = "BG" | "SB" | "CC" | "ISO" | "NOI";
export type LectureCol = "BG" | "SB" | "CC" | "CONV";

/** index/manifest.json */
export interface Manifest {
  generatedAt: string;
  source: { repo: string; commit: string; commitDate: string; path: string };
  counts: { verses: number; lectures: number; letters: number; bookChapters: number; files: number; words: number; qa: number; dictWords: number; places: number; people: number };
  verseBooks: { book: VerseBook; title: string; verses: number; divisions: number; words: number }[];
  proseBooks: { code: string; title: string; chapters: number; words: number }[];
  years: [number, number];
}

/** index/verses/toc/{BOOK}.json */
export interface VerseToc {
  book: VerseBook;
  title: string;
  /** groups = cantos (SB), līlās (CC); a single group for BG/ISO/NOI */
  groups: { key: string; label: string; divisions: VerseDivision[] }[];
}
export interface VerseDivision {
  key: string;          // "BG_2" | "SB_1_02" | "CC_ADI_01" | "ISO" | "NOI"
  chapter: number;
  title: string;        // chapter title ("" if unknown)
  count: number;        // verse files
  words: number;
  cites: number;        // total citations of its verses elsewhere in the corpus
}

/** index/verses/ch/{divisionKey}.json */
export interface VerseChapter {
  key: string; book: VerseBook; title: string; label: string; // label e.g. "Bhagavad-gītā · Chapter 2"
  prev: string | null; next: string | null;                   // neighbouring division keys
  verses: VerseStub[];
}
export interface VerseStub {
  id: string;        // canonical
  label: string;     // "2.13" or "1.16–18"
  iast: string;      // transliterated verse text (may contain \n)
  tr: string;        // translation
  cites: number;     // how many places cite it
}

/** index/xref/{shard}.json — shard from xrefShard(): BG, ISO, NOI, SB_1..SB_10, CC_ADI|CC_MADHYA|CC_ANTYA */
export type XrefKind = "L" | "T" | "B" | "V"; // Lecture/conversation, leTter, Book chapter, Verse purport
/** [kind, sourceId, segmentIndex|null]  — sourceId is a lecture id, letter id, prose chapter stem or verse id */
export type XrefEntry = [XrefKind, string, number | null];
export type XrefShard = Record<string, XrefEntry[]>;

/** index/citecounts.json — verseId -> total citations (only > 0) */
export type CiteCounts = Record<string, number>;

/** index/lectures.json */
export interface LectureStub {
  id: string;            // file stem, e.g. 660530_BG_3_21_NEW_YORK
  col: LectureCol;       // folder: BG_v2 | SB_v2 | CC_v2 | CONV_v2
  t: string;             // title
  d: string | null;      // date
  dp?: string;           // partial date "YYYY" | "YYYY-MM" — only when d is null and part of the date is known
  loc: string | null;    // location display name
  place: string | null;  // place slug (see places.json)
  cat: string;           // lecture_category_type, e.g. regular_class, morning_walk, room_conversation
  wc: number;            // words
  ns: number;            // segments
  refs: string[];        // canonical verse ids discussed/cited
  tv?: string[];         // topic verse ids (the verses the class is about) — a subset of refs; omitted when empty
  dupOf?: string;        // id of the canonical file of the same recording (the canonical file has no dupOf)
  qa: boolean;           // this talk has at least one item in qa/*.json
  sp: string[];          // person slugs of other speakers (not Prabhupāda)
}

/** index/letters.json */
export interface LetterStub {
  id: string;            // LTR_19730109_MR_ROBERT_KEENE_001
  d: string | null;
  dp?: string;           // partial date "YYYY" | "YYYY-MM" — only when d is null and part of the date is known
  loc: string | null;
  place: string | null;  // place slug
  to: string;            // recipient display name
  toSlug: string;        // person slug
  wc: number;
  sn: string;            // opening snippet (~160 chars, after salutation)
  refs: string[];        // canonical verse ids cited
}

/** index/books.json */
export interface ProseBook {
  code: string; title: string; words: number;
  chapters: ProseChapterStub[]; // id = file stem, e.g. POY_CH05
}
export interface ProseChapterStub {
  id: string; n: number | null; title: string; wc: number;
  /** Only on a piece that somebody else wrote (a foreword by the publishers, a newspaper article reprinted in the book …)
   *  while its source file carries Śrīla Prabhupāda's authorship for the whole book: who wrote it, as the text itself
   *  says. From the reviewed list scripts/overrides/authorship.json, checked against the text at every build. */
  by?: string;
  /** … the authority code to show instead of the file's own (A1, D1, S3, S5) */
  tier?: string;
  /** … and one sentence saying how the text shows it ("The text is signed “—The Publishers”.") */
  byNote?: string;
}

/** index/places.json */
export interface Place {
  slug: string; name: string; country: string;
  lat: number | null; lng: number | null;   // null when not geocoded
  lectures: number; letters: number;
  first: string | null; last: string | null;
  byYear: Record<string, [number, number]>; // year -> [lectures, letters]
}

/** index/days.json — date -> ids on that day */
export type Days = Record<string, { L?: string[]; T?: string[]; place?: string }>;

/** index/journey.json — consecutive stays, in order */
export interface Stay { from: string; to: string; place: string; n: number; days?: number } // days = days with records in the stay

/** index/people.json (summary) and index/people/{slug}.json (detail) */
export interface PersonStub { slug: string; name: string; letters: number; talks: number; first: string | null; last: string | null }
export interface PersonDetail extends PersonStub { letterIds: string[]; lectureIds: string[]; aliases: string[] }

/** index/qa/index.json and index/qa/{year}.json ("unknown" for undated) */
export interface QaIndex { total: number; years: Record<string, number> }
export interface QaItem {
  id: string;            // turn id of the question
  lec: string;           // lecture id
  seg: number;           // segment index (1-based, as in the file)
  d: string | null; loc: string | null; cat: string;
  who: string;           // speaker name
  whoSlug: string | null;
  q: string;             // question text (trimmed to ~500 chars)
  a: string;             // start of Prabhupāda's answer (~700 chars)
}

/** index/dict/index.json and index/dict/{letter}.json (letter = a-z of the diacritic-folded word, "_" otherwise) */
export interface DictIndex { total: number; letters: Record<string, number>; top: [string, number][] }
/** word (IAST) -> entry */
export type DictShard = Record<string, { n: number; m: [string, number][]; v: string[] }>; // m: meanings w/ counts (top 12); v: verse ids (≤60)

/** index/slokas/{letter}.json — sorted [firstLineIAST, verseId] */
export type SlokaShard = [string, string][];

/** index/stats.json */
export interface Stats {
  byYear: Record<string, { lectures: number; letters: number; words: number; byCat: Record<string, number> }>;
  wordsByCollection: Record<string, number>;       // verses, lectures, letters, books
  topCited: [string, number][];                    // top 200 verses
  flows: { from: string; to: string; n: number }[]; // lecture category | "letter" | "book" -> cited scripture (BG/SB/CC/ISO/NOI + per-canto e.g. SB_01)
  authority: Record<string, number>;               // authority_code -> files
  verification: Record<string, number>;
  categories: Record<string, number>;              // lecture category -> count
  quality: { undatedLetters: number; unresolvedReplies: number; segmentsWithoutTimestamps: number; unknownLocations: number; ungeocodedPlaces: number; partialDates?: number; duplicateRecordings?: number };
  atlas: AtlasNode;                                // hierarchy for treemap/sunburst
}
export interface AtlasNode { name: string; key?: string; href?: string; words?: number; items?: number; children?: AtlasNode[] }

/** index/changelog.json — newest first */
export interface SyncEntry { syncedAt: string; commit: string; commitDate: string; added: number; changed: number; removed: number; total: number; samples: { added: string[]; changed: string[]; removed: string[] } }

/* ---------- Raw mirror shapes (public/corpus/stage3/**, never modified) — only the fields the UI uses ---------- */
export interface RawVerse {
  verse_id: string; work_id: string; chapter: number; verse_num: number | string; chapter_title?: string;
  verse_text: string; verse_text_iast: string; verse_text_devanagari: string;
  synonyms_text: string; synonyms: Record<string, string>;
  translation: string;
  purport_paragraphs: { paragraph_id: string; paragraph_index: number; text: string }[];
  purport_full: string; source_edition: string; tier: number;
  authority_profile: Record<string, unknown>;
  [k: string]: unknown;
}
export interface RawLetter {
  letter_id: string;
  metadata: { date_written: string | null; place_written: string | null; recipient_name: string | null; recipient_address: string | null; salutation: string | null; closing_signature: string | null; is_reply_to: string | null };
  body_text: string; postscript: string | null; word_count: number;
  authority_profile: Record<string, unknown>;
  [k: string]: unknown;
}
export interface RawTurn { turn_id: string; speaker: string; speaker_role: string; is_authoritative_teaching: boolean; text: string }
export interface RawSegment {
  segment_id: string; segment_index: number; total_segments: number; word_count: number;
  verse_refs: string[]; segment_discussed_refs: string[]; speaker_turns: RawTurn[] | null; has_audience_qa: boolean; text: string;
  [k: string]: unknown;
}
export interface RawLecture {
  lecture_id: string; lecture_title: string; date_iso: string | null; date_str_verbatim: string | null; location: string | null;
  lecture_category_type: string; lecture_occasion_name: string; book_context_code: string;
  lecture_level_refs: { primary_work_context: string; lecture_topic_refs: string[]; detected_cited_refs: string[] };
  authority_profile: Record<string, unknown>;
  segments: RawSegment[];
  [k: string]: unknown;
}
export interface RawProse {
  book_code: string; book_title: string; chapter_number: number | null; chapter_title: string;
  full_chapter_text: string; word_count: number;
  chunks: { chunk_id: string; chunk_index: number; text: string; word_count: number }[];
  authority_profile: Record<string, unknown>;
  [k: string]: unknown;
}
