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
  /** Each a count of source files unless it says otherwise: files = verses + lectures + letters + bookChapters + songs.
   *  `words` are those of the first four; the songs' words are `songWords`. (What every headline number counts,
   *  word for word: index/figures.json.) */
  counts: { verses: number; lectures: number; letters: number; bookChapters: number; files: number; words: number; qa: number; dictWords: number; places: number; people: number; songs?: number; songWords?: number };
  verseBooks: { book: VerseBook; title: string; verses: number; divisions: number; words: number }[];
  /** chapters = files of the book; numbered = its chapters (one stored in parts counted once); sections = prefaces,
   *  introductions, appendix pieces */
  proseBooks: { code: string; title: string; chapters: number; numbered?: number; sections?: number; words: number }[];
  /** the prose books counted once, for every page: files = chapterFiles + sections + headings; `chapters` counts a
   *  chapter stored in parts once (src/features/reader/proseText.ts `census` is the same rule on books.json) */
  prose?: { books: number; files: number; chapters: number; chapterFiles: number; sections: number; headings: number };
  /** first lines per letter of the śloka index (index/slokas/{letter}.json); a letter that is absent has no file */
  slokaLetters?: Record<string, number>;
  /** division key → title, only for the chapters whose title is NOT the one their verse files carry (the files of 13
   *  chapters carry another chapter's title; reviewed list scripts/overrides/chapter_titles.json). "" = no title can
   *  be given. A place that shows one verse reads the file's `chapter_title` unless the chapter stands here
   *  (useChapterTitle in src/lib/data.ts); the contents and chapter files of the index already carry these titles. */
  chapterTitles?: Record<string, string>;
  years: [number, number];
  /** 1 when the time pages' small files are written (days/, onthisday/, counts.json, timeline.json — A9c-08) */
  timeFiles?: 1;
  /** 1 when xrefstubs/{shard}.json is written beside every xref shard (XrefStubs — A9c-02) */
  xrefStubs?: 1;
  /** 1 when lectures/y/{yyyy}.json and letters/y/{yyyy}.json are written (A9c-02): the rows of one year exactly as in
   *  lectures.json / letters.json, in their order (LectureStub[] / LetterStub[]); the year is that of `d`, else `dp` —
   *  the year the id begins with; undated.json holds the rows with neither; a file for every year 1947–1977 (`[]` when
   *  empty) */
  yearFiles?: 1;
}

/** index/figures.json — every headline number of the library with one line saying exactly what it counts
 *  (recordings or files, with or without songs …). A page that states a number takes it from here. */
export interface Figures {
  about: string;
  /** manifest.json counts.<key> → the figure it is (the same value, checked by build_index.py at every build) */
  manifestCounts?: Record<string, string>;
  figures: Record<string, { value: number; counts: string }>;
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
  /** only where no title can be given (the source files carry one that is not the chapter's own and state the right
   *  one nowhere): what the chapter describes, in the words of its own closing line */
  describes?: string;
  count: number;        // verse files
  words: number;
  cites: number;        // total citations of its verses elsewhere in the corpus
}

/** index/verses/ch/{divisionKey}.json */
export interface VerseChapter {
  key: string; book: VerseBook; title: string; label: string; // label e.g. "Bhagavad-gītā · Chapter 2"
  prev: string | null; next: string | null;                   // neighbouring division keys
  describes?: string;                                         // see VerseDivision.describes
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
/** index/xrefstubs/{shard}.json (when manifest.json says xrefStubs: 1) — every talk and letter the xref shard of the same
 *  name cites, once, with the fields a citation shows, copied from its row of lectures.json / letters.json (a field the
 *  row lacks is absent) */
export interface XrefStubs {
  L: Record<string, Pick<LectureStub, "t" | "d" | "dp" | "loc" | "cat" | "dupOf">>;
  T: Record<string, Pick<LetterStub, "to" | "d" | "dp" | "loc" | "sn">>;
}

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
  refs: string[];        // canonical verse ids discussed/cited: the source's reference fields and the references written in the transcript
  tv?: string[];         // topic verse ids (the verses the class is about) — a subset of refs; omitted when empty
  dupOf?: string;        // id of the canonical file of the same recording (the canonical file has no dupOf)
  qa: boolean;           // this talk has at least one item in qa/*.json
  sp: string[];          // person slugs of other speakers (not Prabhupāda)
  ts?: string;           // the title as the source has it, only where `t` gives it the form of the other titles
                         // ("Lecture BG 02.07-11 - New York" → t "Bhagavad-gītā 2.7–11")
  nt?: string;           // only on a file that holds no transcript (a recording): the source's note, e.g. "[Audio only.
                         // This recording is in Hindi and has no written transcript.]" — "" when only a speaker's name
                         // stands there; test with `l.nt != null` (transcriptNote in features/timeplace/shared.tsx)
}

/** index/letters.json */
export interface LetterStub {
  id: string;            // LTR_19730109_MR_ROBERT_KEENE_001
  d: string | null;
  dp?: string;           // partial date "YYYY" | "YYYY-MM" — only when d is null and part of the date is known
  loc: string | null;
  place: string | null;  // place slug
  to: string;            // recipient display name
  toSlug: string;        // person slug (of the first-named recipient)
  toSlugs?: string[];    // every person the letter is listed under, the first-named first — only when it is not just [toSlug]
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
  lat: number | null; lng: number | null;   // null: no point on the map (not located, or `region`)
  /** the name gives only a country, a state or a district ("India", "West Bengal"): listed, never drawn */
  region?: boolean;
  /** … which of the three (with `region`) */
  kind?: "country" | "state" | "district";
  /** every way the source files write this place (`location` of a talk, `place_written` of a letter), as found */
  as?: string[];
  /** lectures = recordings (a talk kept in two transcript files counts once); letters = letters */
  lectures: number; letters: number;
  /** transcript files of talks here, only where that differs from `lectures` */
  talkFiles?: number;
  first: string | null; last: string | null;
  byYear: Record<string, [number, number]>; // year -> [lectures (recordings), letters]
}

/** index/source_notes.json — unit id (verse id or prose chapter id) → one plain sentence on a known fault of its source
 *  file, to set beside the text until the source is corrected (reviewed list scripts/overrides/source_errata.json) */
export type SourceNotes = Record<string, string>;

/** index/days.json — date -> ids on that day */
export type Days = Record<string, { L?: string[]; T?: string[]; place?: string }>;

/** The time pages' small files (A9c-08; written when manifest.json says timeFiles: 1; read by
 *  src/features/timeplace/dayData.ts). Every stub is the record's row of lectures.json / letters.json exactly. */
export interface DayRecords { L?: LectureStub[]; T?: LetterStub[]; place?: string }
/** index/days/{yyyy}.json (1947–1977, `{}` for a year without records) — key "yyyy-mm-dd" (place as days.json), or
 *  "yyyy-mm" / "yyyy" for the records dated to a month or a year only (partialDate; no place) */
export type YearDays = Record<string, DayRecords>;
/** index/onthisday/{mm-dd}.json (366 files) — year "yyyy" -> the records of that date */
export type OnThisDayFile = Record<string, DayRecords>;
/** index/counts.json */
export interface TimeCounts {
  /** full date -> [talks — a second file of a recording listed the same day is not counted again —, letters] */
  byDay: Record<string, [number, number]>;
  /** "mm-dd" -> [records (talks + letters), years with records], all years together */
  byMonthDay: Record<string, [number, number]>;
  /** "yyyy" -> [letters, classes, morning walks, conversations, other talks] with a full date — the timeline's lanes
   *  (laneOfCat); talks are recordings (a file with dupOf is not counted) */
  byYear: Record<string, [number, number, number, number, number]>;
  /** [talks, letters] with no date at all (talks as recordings) */
  undated: [number, number];
}
/** index/timeline.json — one row per letter and recording (a file with dupOf is left out) with a full date of
 *  1947–1977 or a date of a month or a year only: [id, date ("yyyy-mm-dd" | "yyyy-mm" | "yyyy"), lane (0 letters,
 *  1 classes, 2 morning walks, 3 conversations, 4 other talks), title (talk) or recipient (letter), place name]; a
 *  sixth element on a talk file that holds no transcript: the source's note (LectureStub.nt) */
export type TimelineRow = [id: string, date: string, lane: 0 | 1 | 2 | 3 | 4, title: string, place: string | null, note?: string];

/** index/journey.json — consecutive stays, in order */
export interface Stay { from: string; to: string; place: string; n: number; days?: number } // days = days with records in the stay

/** index/people.json (summary) and index/people/{slug}.json (detail) */
export interface PersonStub {
  slug: string; name: string; letters: number; talks: number; first: string | null; last: string | null;
  /** only on a page that is not one person's (reviewed list scripts/overrides/recipient_kinds.json): an office or a
   *  firm, people addressed together, a document (a resolution, a certificate) or "Unknown" */
  kind?: "office" | "group" | "document" | "unknown";
}
export interface PersonDetail extends PersonStub { letterIds: string[]; lectureIds: string[]; aliases: string[] }

/** index/qa/index.json and index/qa/{year}.json ("unknown" for undated) */
export interface QaIndex {
  total: number; years: Record<string, number>;
  people?: Record<string, number>;   // person slug -> questions listed under that person (all years), most first
}
export interface QaItem {
  id: string;            // the source's turn id when the question opens a turn of the source; otherwise {lecture}_S{seg}_Q{n}
  lec: string;           // lecture id
  seg: number;           // segment index (1-based, as in the file) of the segment the question begins in
  d: string | null; loc: string | null; cat: string;
  who: string;           // the speaker mark as the transcript has it ("Guest (1)", "Dr. Patel"); an asker with a person page
                         // (whoSlug) stands under one spelling in every row: the one the transcripts use most for that person
  whoSlug: string | null;
  q: string;             // question text (trimmed to ~500 chars)
  a: string;             // start of Prabhupāda's answer (~700 chars)
}

/** index/dict/index.json and index/dict/{letter}.json (letter = a-z of the diacritic-folded word, "_" otherwise) */
export interface DictIndex {
  total: number; letters: Record<string, number>; top: [string, number][];
  /** times a word is given in the word-for-word lists · word-to-verse links · verses a letter file lists for one word
   *  at most · words with more (each has a file of its own, index/dict/w/{f}.json) */
  uses?: number; links?: number; listed?: number; files?: number;
}
/** One headword. The headword is the term as the verse page asks for it (emphasis marks off): every "Dictionary" link
 *  of a verse page finds its entry. Renderings carry no emphasis marks either. */
export interface DictEntry {
  n: number;                 // verse files in which the word is given
  m: [string, number][];     // its renderings with the number of uses, the 12 most frequent
  v: string[];               // verse ids: all of them up to 60; of a word with more, 60 chosen across the books
  b?: Record<string, number>; // verse files per book (BG, SB, CC, ISO, NOI) — the whole count, whatever `v` lists
  u?: number;                // times the word is given, when more than n (twice in one verse)
  mn?: number;               // how many renderings there are, when more than the 12 listed
  f?: string;                // only for a word with more than 60 verses: index/dict/w/{f}.json holds them all
}
/** word (IAST) -> entry */
export type DictShard = Record<string, DictEntry>;
/** index/dict/w/{f}.json — a word with more verses than a letter file lists: every verse, and the rendering used in each */
export interface DictWordFile {
  w: string; n: number; u: number; b: Record<string, number>;
  m: [string, number][];     // every rendering with its number of uses, most frequent first
  v: string[];               // every verse id, in the order of the books
  g: number[];               // for each verse of `v`: index into `m` of the rendering given there (-1: none)
}

/** index/slokas/{letter}.json — sorted [firstLineIAST, verseId] */
export type SlokaShard = [string, string][];

/** index/stats.json */
export interface Stats {
  byYear: Record<string, { lectures: number; letters: number; words: number; byCat: Record<string, number> }>;
  wordsByCollection: Record<string, number>;       // verses, lectures, letters, books
  topCited: [string, number][];                    // top 200 verses
  flows: { from: string; to: string; n: number }[]; // lecture category | "letter" | "book" -> cited scripture (BG/SB/CC/ISO/NOI + per-canto e.g. SB_01)
  authority: Record<string, number>;               // authority_code -> files, as the files themselves say
  /** files whose own code says "Śrīla Prabhupāda" although somebody else wrote the piece (counted in `authority`
   *  under the code they carry, `filed`): who wrote each and the code to show instead — reviewed list
   *  scripts/overrides/authorship.json, checked against the text at every build */
  authorship?: { files: number; words: number; byTier: Record<string, number>;
    units: { id: string; code: string; book: string; title: string; wc: number; by: string; tier: string; filed: string }[] };
  /** the songs, which have their own index (index/songs/): counted here so that the totals name them. `authority` is
   *  the code every song file carries (its English rendering), `lyricAuthority` the code of the lyric itself */
  songs?: { files: number; stanzas: number; words: number; authors: number; noAuthorNamed: number; songbooks: number;
    authority: Record<string, number>; lyricAuthority: Record<string, number>; verification: Record<string, number>; extraction: Record<string, number> };
  verification: Record<string, number>;
  categories: Record<string, number>;              // lecture category -> count
  quality: { undatedLetters: number; unresolvedReplies: number; segmentsWithoutTimestamps: number; unknownLocations: number; ungeocodedPlaces: number; partialDates?: number; duplicateRecordings?: number };
  atlas: AtlasNode;                                // hierarchy for treemap/sunburst
}
export interface AtlasNode { name: string; key?: string; href?: string; words?: number; items?: number; children?: AtlasNode[] }

/** index/unresolved.json — references to a verse that find no text in the library: a work list, and the reason a page
 *  can give the reader ("that canto is not in the library yet") */
export interface Unresolved {
  about: string; occurrences: number; refs: number;
  reasons: Record<string, string>;                             // reason key -> one sentence
  byReason: Record<string, { refs: number; occurrences: number }>;
  list: { ref: string; label: string; reason: string; n: number; in: Partial<Record<XrefKind, number>>;
    at: ([XrefKind, string] | [XrefKind, string, number])[] }[]; // every place: [kind, source id] or [kind, talk id, segment]
}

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
