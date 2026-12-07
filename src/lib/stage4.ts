/* =====================================================================================
   THE STAGE 3 ↔ STAGE 4 LINK CONTRACT
   scripts/build_coverage.py joins every stage 3 file (public/corpus/stage3/**) with the stage 4
   knowledge-graph extraction(s) made from it (data/stage4/kg_extracted_*, 5.9 GB, not shipped in the
   build) and writes the compact files below under public/index/stage4/. Nothing here is the knowledge
   itself (that is src/lib/kg.ts) — this layer only answers: "does the stage 4 file exist, what is it
   called, how big is it and what does it contain?"

   Naming rule (see docs/STAGE4_LINKS.md):  {STAGE4_BASE}/{folder}/{partId}{suffix}
     verses    kg_extracted_v8            {verseId}_kg_v8_claude.json              one file per verse
     lectures  kg_extracted_v9_lectures   {segmentId}_kg_v9_claude.json            one file per segment, {lectureId}_S{nn}
     letters   kg_extracted_v10_letters   {letterId}_kg_v10_claude.json            one file per letter
     prose     kg_extracted_v10_prose     {chunkId}_kg_v10_claude.json             one file per chunk, {chapterStem}_IC_{nnn}
     songs     (no stage 4 folder yet)
   The part ids are the ids the stage 3 JSON itself declares; where they differ from the default rule the
   real file names are listed explicitly (rows `files`, detail part tuples), so a link never has to be guessed.

   Everything in stage 4 is MACHINE-EXTRACTED AND PENDING HUMAN REVIEW: every screen that shows it says so.
   Kinds: "v" verse, "l" lecture/conversation, "t" letter, "b" book chapter, "s" song.
   ===================================================================================== */
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJSON, indexUrl } from "./data";

/** Where the raw stage 4 files are served from (dev: Vite middleware over data/stage4; production: proxy/CDN). */
export const STAGE4_BASE = (import.meta.env.VITE_STAGE4_BASE as string | undefined) ?? "/corpus/stage4";
/** Folder of the generated coverage index, relative to INDEX_BASE. */
export const STAGE4_INDEX = "stage4";
/** Path of the stage 4 tree inside the source repository. */
export const STAGE4_REPO_PATH = "data/stage4";

export type S4Kind = "v" | "l" | "t" | "b" | "s";
export type S4CollectionKey = "verses" | "lectures" | "letters" | "prose" | "songs";
export const S4_ORDER: S4CollectionKey[] = ["verses", "lectures", "letters", "prose", "songs"];
export const S4_KIND: Record<S4CollectionKey, S4Kind> = { verses: "v", lectures: "l", letters: "t", prose: "b", songs: "s" };
export const S4_COLLECTION: Record<S4Kind, S4CollectionKey> = { v: "verses", l: "lectures", t: "letters", b: "prose", s: "songs" };
export const isS4Kind = (k: string | undefined): k is S4Kind => k === "v" || k === "l" || k === "t" || k === "b" || k === "s";
export const isS4Collection = (k: string | undefined): k is S4CollectionKey => !!k && (S4_ORDER as string[]).includes(k);

/** What one stage 4 file is counted by. The first twelve ("main") are carried by the rows files, all of them by the detail shards. */
export type S4MainKey = "chunks" | "concepts" | "claims" | "rels" | "cites" | "questions" | "analogies" | "refuted" | "instructions" | "stories" | "chains" | "terms";
export type S4CountKey = S4MainKey | "answers" | "answered" | "evidence" | "structure" | "tags" | "flags" | "gaps" | "warnings" | "links" | "repairs";
export type S4Counts = Record<S4CountKey, number>;
export const S4_MAIN_KEYS: S4MainKey[] = ["chunks", "concepts", "claims", "rels", "cites", "questions", "analogies", "refuted", "instructions", "stories", "chains", "terms"];
export const S4_COUNT_KEYS: S4CountKey[] = [...S4_MAIN_KEYS, "answers", "answered", "evidence", "structure", "tags", "flags", "gaps", "warnings", "links", "repairs"];
/** Fallback labels (summary.json carries the same under `countLabels`). */
export const S4_COUNT_LABELS: Record<S4CountKey, string> = {
  chunks: "Semantic chunks", concepts: "Concept nodes", claims: "Claim nodes", rels: "Relationship records", cites: "Scripture citations",
  questions: "Question nodes", analogies: "Analogies", refuted: "Refuted views", instructions: "Instructions", stories: "Stories & events",
  chains: "Process chains", terms: "Sanskrit terms", answers: "Answer nodes", answered: "Questions answered (per chunk)", evidence: "Evidence records",
  structure: "Source-structure nodes", tags: "Domain tags", flags: "Siddhānta validation flags", gaps: "Source-gap notes", warnings: "Validation warnings",
  links: "Cross-unit link candidates", repairs: "Repair-log entries",
};

/** Row flags (bitmask in rows `cols.fl`). */
export const S4_FLAG = { alias: 1, empty: 2, explicit: 4, excluded: 8, quarantined: 16, unreadable: 32, extra: 64, irregular: 128 } as const;
export type S4FlagName = keyof typeof S4_FLAG;
export const S4_FLAG_LABEL: Record<S4FlagName, string> = {
  alias: "Alias twin of another stage 3 file",
  empty: "Has an empty extraction (no concepts, no claims)",
  explicit: "Stage 4 files do not follow the default naming rule",
  excluded: "Marked upstream as not to be extracted",
  quarantined: "A superseded extraction sits in the upstream quarantine",
  unreadable: "Has a stage 4 file that could not be read",
  extra: "Has an additional, uncounted stage 4 file",
  irregular: "Has a stage 4 file that lacks standard sections",
};

/** Overall verdicts a stage 4 file carries (index = value of rows `cols.v` and of the detail part tuples). */
export const S4_VERDICTS = ["PASS", "PASS_WITH_WARNINGS", "NEEDS_REVIEW", "NON_EXTRACTABLE_SOURCE", "FAIL", "UNKNOWN"] as const;
export type S4Verdict = (typeof S4_VERDICTS)[number];
export const S4_VERDICT_LABEL: Record<string, string> = {
  PASS: "Pass", PASS_WITH_WARNINGS: "Pass with warnings", NEEDS_REVIEW: "Needs review", NON_EXTRACTABLE_SOURCE: "Source not extractable", FAIL: "Fail", UNKNOWN: "No verdict recorded",
};

/**
 * Status of one stage 3 file:
 *  complete — every expected stage 4 file exists · partial — some exist · missing — none exists although the collection has been extracted ·
 *  pending — the whole collection has not been extracted yet (songs) · excluded — upstream marks the item as not to be extracted (nothing is expected).
 */
export type S4Status = "complete" | "partial" | "missing" | "pending" | "excluded";
export const S4_STATUS_LABEL: Record<S4Status, string> = {
  complete: "Stage 4 exists", partial: "Stage 4 partly exists", missing: "Stage 4 missing", pending: "Not extracted yet", excluded: "Not to be extracted",
};
export type S4PartState = "missing" | "present" | "empty" | "unreadable";
const PART_STATES: S4PartState[] = ["missing", "present", "empty", "unreadable"];

/* ───────────────────────────── summary.json ───────────────────────────── */

/** One group set of a collection ("by chapter", "by month", …): column-oriented, decode with s4Groups(). */
export interface S4GroupSet {
  by: string; label: string;
  cols: string[];                       // key, label, section, files, complete, partial, none, expected, found, bytes, …12 main count keys
  items: (string | number)[][];
  cell?: boolean;                       // true: this set is fine-grained enough for the coverage grid
  sections?: [key: string, label: string][];   // grid rows, in display order (the `section` column refers to these keys)
}
export interface S4Group {
  index: number; key: string; label: string; section: string;
  files: number; complete: number; partial: number; none: number; expected: number; found: number; bytes: number;
  counts: Record<S4MainKey, number>;
}
export interface S4Review {
  requiresReview: number; readyForStaging: number; readyForCanonical: number; seniorReview: number;
  verdictSource: string | null;
  verdicts: Record<string, number>;     // verdict -> stage 4 files
  nodes: Record<string, number>;        // review_status of the nodes inside the files
  priority: Record<string, number>; risk: Record<string, number>; verification: Record<string, number>;
  postprocessing: Record<string, number>; action: Record<string, number>; authority: Record<string, number>;
  checks: Record<string, Record<string, number>>;   // independent validator checks (verses only)
}
export interface S4Dates {
  field: string | null; kind: "extracted" | "validated" | null;
  first: string | null; last: string | null; known: number;
  byDay?: [date: string, files: number][];
  partial?: { field: string; known: number } | null;
}
export interface S4Collection {
  key: S4CollectionKey; kind: S4Kind; label: string; part: string; partPlural: string;
  folders: string[]; folder: string | null; suffix: string | null; extractor: string | null;
  stage3Files: number; complete: number; partial: number; none: number; excluded: number;
  parts: { expected: number; found: number; distinctExpected: number; distinctFound: number };
  stage4Files: number; stage4Bytes: number;
  orphans: number; unexpected: number; unreadable: number; quarantined: number; empty: number; aliases: number; explicitNames: number; structureIssues: number;
  /** `empty` counts stage 4 FILES (a stray copy beside a counted file included); `emptyParts` the counted parts (segments, chunks …) whose file is empty */
  emptyParts?: number;
  /** stage 3 files (texts) carrying each flag — what a "?fl=" list shows (files shared by alias twins count once as files, twice as texts) */
  flagged?: Partial<Record<S4FlagName, number>>;
  counts: S4Counts;
  versions: Record<string, number>; prompts: Record<string, number>; models: Record<string, number>; efforts: Record<string, number>; modelSelfReports: number;
  review: S4Review; dates: S4Dates; groups: S4GroupSet[]; notes: string[];
  rowsFile: string; rowsBytes: number;
}
export interface S4Summary {
  schema: number; generatedAt: string;
  source: {
    repo: string; commit: string; path: string;
    /** Folders of the source the mirrors leave out, from the sync's records (absent in an index made before them; A6b-14). */
    notMirrored?: { stage: "stage3" | "stage4"; folder: string; files: number; bytes?: number; commit?: string }[];
  };
  notice: string;
  naming: { pattern: string; rules: Record<S4CollectionKey, string> };
  countKeys: S4CountKey[]; mainKeys: S4MainKey[]; countLabels: Record<S4CountKey, string>;
  verdicts: string[]; states: string[]; flags: Record<S4FlagName, number>;
  totals: {
    stage3Files: number; complete: number; partial: number; none: number; excluded: number;
    partsExpected: number; partsFound: number; stage4Files: number; stage4Bytes: number;
    counts: S4Counts; empty: number; emptyParts?: number; unreadable: number; orphans: number; unexpected: number; quarantined: number; aliases: number;
  };
  order: S4CollectionKey[];
  collections: Record<S4CollectionKey, S4Collection>;
  report: {
    stage3: { path: string; files: number; unreadable: string[]; unreadableCount: number; idDiffersFromFileName: unknown[]; idDiffersCount: number; duplicateStems: unknown[]; skippedNonJson: number };
    stage4: { path: string; usedFallback: boolean; why: string; limit: number | null; folders: Record<string, { collection: S4CollectionKey; files: number; bytes: number; suffix: string }>; strayFiles: string[]; unreadableCount: number; unexpectedNames: number; orphans: number };
    disagreements: Record<string, number>;
    statedIds: Record<string, Record<string, { same: number; differs: number; missing: number }>>;
    aliases: number; warnings: string[]; seconds: number; outputFiles: number; outputBytes: number;
  };
  fingerprint: string;
}

/* ───────────────────────────── {collection}.json (one row per stage 3 file, column-oriented) ───────────────────────────── */

export interface S4Rows {
  collection: S4CollectionKey; kind: S4Kind; n: number;
  folder: string | null; suffix: string | null;
  countKeys: S4MainKey[]; verdicts: string[];
  cols: {
    id: string[];
    st: number[];         // 0 none · 1 partial · 2 complete
    found: number[];      // stage 4 files found for the item's parts
    exp: number[];        // parts expected (0 = excluded upstream)
    bytes: number[];      // total size of the item's stage 4 files
    fl: number[];         // S4_FLAG bitmask
    v: number[];          // worst verdict among the item's files (index into `verdicts`), -1 = none
  };
  counts: Record<S4MainKey, number[]>;
  gi: Record<string, number[]>;         // group set `by` -> index into that set's items (-1 = none)
  label?: string[];                     // lecture title / letter recipient / chapter title / song title (verses: build with verseLabel)
  date?: (string | null)[];             // lectures, letters (ISO; lectures may end in -00)
  folders?: string[]; fo?: number[];    // lectures: stage 3 folder (BG_v2 …) per row
  books?: string[]; bo?: number[];      // prose: book code per row
  missing: Record<string, number[]>;    // partial items only: 1-based numbers of the parts without a stage 4 file
  files: Record<string, (string | null)[]>;   // items whose file names are not derivable by the rule: one name per part (null = rule applies / missing)
  sameAs?: Record<string, string>;      // alias twin -> the stage 3 id whose stage 4 files it shares
}

/* ───────────────────────────── detail/{kind}/{shard}.json ───────────────────────────── */

/** Present part: [partId, state, bytes, words, verdictIdx, versionIdx, modelIdx, dateIdx, file|null, lack, …22 counts] · missing part: [partId, 0, 0, words] (+ 1 when quarantined upstream) */
export type S4PartTuple = (string | number | null)[];
export interface S4DetailItem {
  p: S4PartTuple[];
  same?: string;                        // alias twin of this stage 3 id
  x?: { file: string; bytes: number; part: string; note: string }[];   // further stage 4 files tied to the item but not counted
  folder?: string;                      // lectures: stage 3 folder
  book?: string; split?: [part: number, of: number];   // prose: book code; chapter split into several stage 3 files
  plan?: string; dup?: string;          // songs: upstream extraction plan; duplicate of song id
  t?: string; d?: string;               // title (lecture title, letter recipient, chapter title — else its section, song title) and ISO date (lectures, letters)
  e?: number;                           // verses: the last verse of a file that holds several (SB_5_16_13 holds 13–14)
  rel: string;                          // stage 3 mirror path, relative to CORPUS_BASE
}
export interface S4DetailShard {
  kind: S4Kind; shard: string; folder: string | null; suffix: string | null;
  partCols: string[]; verdicts: string[]; versions: string[]; models: string[]; dates: string[];
  items: Record<string, S4DetailItem>;
}

/* ───────────────────────────── missing.json · orphans.json ───────────────────────────── */

export interface S4Missing {
  schema: number;
  collections: Record<S4CollectionKey, { none: string[]; partial: Record<string, number[]>; excluded: string[] }>;
  totals: Record<S4CollectionKey, { none: number; partial: number; excluded: number }>;
}
export interface S4Orphans {
  schema: number;
  orphans: { folder: string; file: string; bytes: number; reason: string; nameId?: string; stated?: Record<string, string> }[];
  unexpected: { folder: string; file: string; bytes: number; part: string; stage3: string[]; note: string }[];
  unreadable: { folder: string; file: string; bytes: number; error: string }[];
  quarantined: {
    /** "record": the sync's record of the folder (data/stage4_quarantine.json) · "folder": read from the folder itself ·
     *  "not available" — older indexes: "stage4", "fallback", "carried over …". `carried`: copied from an earlier build. */
    source: string; path: string; commit?: string; carried?: boolean;
    files: { file: string; batch: string; bytes: number; part: string; collection: S4CollectionKey | null; reason: string; stage3: string[] }[];
    notes: { file: string; batch: string; text: string }[];
  };
  aliases: { collection: S4CollectionKey; alias: string; sameAs: string; parts: number }[];
  disagreements: { counts: Record<string, number>; examples: { type: string; folder: string; file: string; stated: string; expected: string }[] };
}

/* ───────────────────────────── naming, URLs, routes ───────────────────────────── */

/** Shard of the detail file that holds an item. Mirrors shard_of() in scripts/build_coverage.py — keep the two in step. */
export function s4Shard(kind: S4Kind, id: string): string {
  if (kind === "v") {
    const p = id.split("_");
    if (p[0] === "ISO" || p[0] === "NOI" || p.length < 3) return p[0];
    return p.slice(0, -1).join("_");                         // division key: BG_2, SB_1_02, CC_ADI_01
  }
  if (kind === "l") return /^\d{4}/.test(id) ? id.slice(0, 4) : "misc";   // YYMM
  if (kind === "t") { const m = /^LTR_(\d{4})/.exec(id); return m ? m[1] : "undated"; }
  if (kind === "b") return id.split("_")[0];
  const m = /^SONG_([A-Za-z0-9])/.exec(id);
  return m ? m[1].toUpperCase() : "misc";
}

const FOLDER: Record<S4CollectionKey, string | null> = { verses: "kg_extracted_v8", lectures: "kg_extracted_v9_lectures", letters: "kg_extracted_v10_letters", prose: "kg_extracted_v10_prose", songs: null };
const SUFFIX: Record<S4CollectionKey, string | null> = { verses: "_kg_v8_claude.json", lectures: "_kg_v9_claude.json", letters: "_kg_v10_claude.json", prose: "_kg_v10_claude.json", songs: null };
export const s4Folder = (c: S4CollectionKey) => FOLDER[c];
export const s4Suffix = (c: S4CollectionKey) => SUFFIX[c];

/** The part id the DEFAULT rule gives for part n (1-based) of an item. Real ids come from the index; this is the documented fallback. */
export function s4DefaultPartId(kind: S4Kind, id: string, n = 1): string {
  if (kind === "l") return `${id}_S${String(n).padStart(2, "0")}`;
  if (kind === "b" || kind === "s") return `${id}_IC_${String(n).padStart(3, "0")}`;
  return id;
}
/** Stage 4 file name for a part id under the naming rule (null for collections without a stage 4 folder). */
export const s4FileName = (kind: S4Kind, partId: string): string | null => { const s = SUFFIX[S4_COLLECTION[kind]]; return s ? partId + s : null; };
/** Path of a stage 4 file inside the source repository: data/stage4/{folder}/{file}. */
export const s4RepoPath = (folder: string, file: string) => `${STAGE4_REPO_PATH}/${folder}/${file}`;
/** URL the raw stage 4 file is fetched from. It may answer 404 (the 5.9 GB are not part of the build): show s4RepoPath() then. */
export const s4RawUrl = (folder: string, file: string) => `${STAGE4_BASE}/${folder}/${encodeURIComponent(file)}`;

/** Routes of the pipeline pages. */
export const s4To = {
  dashboard: () => "/pipeline",
  collection: (key: S4CollectionKey) => `/pipeline/${key}`,
  item: (kind: S4Kind, id: string) => `/stage4/${kind}/${encodeURIComponent(id)}`,
};

/** kind + id of the stage 3 unit behind a mirror path ("verses/BG/BG_2_13.json", with or without a leading "/corpus/stage3/"). */
export function s4FromPath(path: string | undefined | null): { kind: S4Kind; id: string; rel: string } | null {
  if (!path) return null;
  let rel = path.replace(/^\/+/, "").replace(/^(?:public\/)?corpus\/stage3\//, "");
  try { rel = decodeURIComponent(rel); } catch { /* keep as is */ }
  const m = /^(verses|lectures|letters|other_texts|songs)\/(?:.*\/)?([^/]+)\.json$/.exec(rel);
  if (!m) return null;
  const kind: S4Kind = m[1] === "verses" ? "v" : m[1] === "lectures" ? "l" : m[1] === "letters" ? "t" : m[1] === "other_texts" ? "b" : "s";
  return { kind, id: m[2], rel };
}

/* ───────────────────────────── decoding ───────────────────────────── */

export const s4ZeroCounts = (): S4Counts => Object.fromEntries(S4_COUNT_KEYS.map((k) => [k, 0])) as S4Counts;

export function s4Groups(set: S4GroupSet | undefined): S4Group[] {
  if (!set) return [];
  const c = (name: string) => set.cols.indexOf(name);
  const iKey = c("key"), iLabel = c("label"), iSec = c("section"), iFiles = c("files"), iC = c("complete"), iP = c("partial"), iN = c("none"), iE = c("expected"), iF = c("found"), iB = c("bytes");
  const iCounts = S4_MAIN_KEYS.map((k) => c(k));
  return set.items.map((r, index) => ({
    index, key: String(r[iKey]), label: String(r[iLabel]), section: String(r[iSec] ?? ""),
    files: +r[iFiles], complete: +r[iC], partial: +r[iP], none: +r[iN], expected: +r[iE], found: +r[iF], bytes: +r[iB],
    counts: Object.fromEntries(S4_MAIN_KEYS.map((k, j) => [k, iCounts[j] >= 0 ? +r[iCounts[j]] : 0])) as Record<S4MainKey, number>,
  }));
}

/** Status of a row from its numbers (shared by rows and detail). */
/**
 * Status of one stage 3 file. `hasFolder` = the collection has a stage 4 folder at all (pass `!!rows.folder` / `!!shard.folder`,
 * so that the day upstream adds a folder for songs "not extracted yet" turns into "missing" by itself); default: the table above.
 */
export function s4StatusOf(collection: S4CollectionKey, found: number, expected: number, hasFolder: boolean = !!FOLDER[collection]): S4Status {
  if (expected === 0) return "excluded";
  if (found >= expected) return "complete";
  if (found > 0) return "partial";
  return hasFolder ? "missing" : "pending";
}
export const s4HasFlag = (fl: number, f: S4FlagName) => (fl & S4_FLAG[f]) !== 0;
export const s4FlagNames = (fl: number): S4FlagName[] => (Object.keys(S4_FLAG) as S4FlagName[]).filter((f) => (fl & S4_FLAG[f]) !== 0);

const ROW_INDEX = new WeakMap<S4Rows, Map<string, number>>();
/** id -> row number, built once per rows file. */
export function s4RowIndex(rows: S4Rows): Map<string, number> {
  let m = ROW_INDEX.get(rows);
  if (!m) { m = new Map(rows.cols.id.map((id, i) => [id, i])); ROW_INDEX.set(rows, m); }
  return m;
}
/** The light status of one item, as the rows file knows it (enough for a dot, a badge or a table row). */
export interface S4RowStatus {
  kind: S4Kind; id: string; row: number;
  status: S4Status; exists: boolean; found: number; expected: number; bytes: number;
  flags: number; verdict: string | null; sameAs: string | null;
  concepts: number; claims: number;
}
export function s4RowStatus(rows: S4Rows, id: string): S4RowStatus | null {
  const i = s4RowIndex(rows).get(id);
  if (i == null) return null;
  const c = rows.cols;
  return {
    kind: rows.kind, id, row: i, status: s4StatusOf(rows.collection, c.found[i], c.exp[i], !!rows.folder), exists: c.found[i] > 0, found: c.found[i], expected: c.exp[i], bytes: c.bytes[i],
    flags: c.fl[i], verdict: c.v[i] >= 0 ? rows.verdicts[c.v[i]] ?? null : null, sameAs: rows.sameAs?.[id] ?? null,
    concepts: rows.counts.concepts[i], claims: rows.counts.claims[i],
  };
}
/** Stage 4 file names of an item from the rows file alone (rule + listed exceptions); null entries are parts without a file. */
export function s4RowFiles(rows: S4Rows, id: string): (string | null)[] {
  const i = s4RowIndex(rows).get(id);
  if (i == null || !rows.suffix) return [];
  const n = rows.cols.exp[i], explicit = rows.files[id], gone = new Set(rows.cols.st[i] === 0 ? Array.from({ length: n }, (_, k) => k + 1) : rows.missing[id] ?? []);
  return Array.from({ length: n }, (_, k) => (gone.has(k + 1) ? null : explicit?.[k] ?? s4DefaultPartId(rows.kind, id, k + 1) + rows.suffix));
}

/** One expected part of a stage 3 file (a verse, a lecture segment, a letter, a prose/song chunk) and its stage 4 file. */
export interface S4Part {
  n: number;                    // 1-based position
  id: string;                   // part id as stage 3 declares it
  state: S4PartState; exists: boolean;
  file: string | null;          // the stage 4 file name; for a missing part, the name it would have (null when the collection has no stage 4 folder)
  folder: string | null;
  repoPath: string | null;      // data/stage4/{folder}/{file}
  url: string | null;           // raw file URL — only when the file exists
  bytes: number;
  words: number;                // words of the stage 3 part (0 when stage 3 does not say)
  verdict: string | null; version: string | null; model: string | null; date: string | null;
  lack: number;                 // standard sections absent from the file (0 = regular)
  quarantined: boolean;         // a superseded extraction of this part sits in the upstream quarantine
  counts: S4Counts | null;      // null when no file
}
export interface S4File { part: string; n: number; name: string; folder: string; repoPath: string; url: string; bytes: number; counted: boolean; note?: string }
/** Everything the index knows about one stage 3 file and its stage 4 counterpart(s). */
export interface S4Item {
  kind: S4Kind; id: string; collection: S4CollectionKey;
  status: S4Status; exists: boolean;
  expected: number; present: number;
  parts: S4Part[];
  files: S4File[];              // the stage 4 files that exist: one per present part, then uncounted extras
  missingParts: string[];       // part ids without a stage 4 file
  counts: S4Counts;             // sums over the present parts
  bytes: number; words: number;
  folder: string | null; suffix: string | null;
  stage3: string;               // mirror path relative to CORPUS_BASE, e.g. "verses/BG/BG_2_13.json"
  sameAs: string | null;        // alias twin: the stage 3 id whose stage 4 files this one shares
  kgId: string | null;          // id for kgTo.unit(kind, kgId): the owner for alias twins; null when nothing was extracted or the kind has no knowledge view
  verdicts: Record<string, number>; worstVerdict: string | null;
  versions: string[]; models: string[]; firstDate: string | null; lastDate: string | null;
  empty: number; irregular: number;          // present parts that are empty / lack sections
  book: string | null;          // prose: book code (for to.proseChapter)
  lectureFolder: string | null; // lectures: stage 3 folder (BG_v2 …)
  split: [number, number] | null;
  plan: string | null; duplicateOf: string | null;   // songs
  title: string | null;         // lecture title / letter recipient / chapter title (else its section) / song title (verses: build with verseLabel)
  end: number | null;           // verses: last verse of a file that holds several
  date: string | null;          // ISO date of the talk or letter (may end in -00 when the day or month is unknown)
}

const VERDICT_RANK: Record<string, number> = { PASS: 0, PASS_WITH_WARNINGS: 1, UNKNOWN: 2, NEEDS_REVIEW: 3, NON_EXTRACTABLE_SOURCE: 4, FAIL: 5 };

export function s4DecodeItem(shard: S4DetailShard, id: string): S4Item | null {
  const it = shard.items[id];
  if (!it) return null;
  const kind = shard.kind, collection = S4_COLLECTION[kind], folder = shard.folder, suffix = shard.suffix;
  const col = (name: string) => shard.partCols.indexOf(name);
  const iV = col("verdict"), iVer = col("version"), iM = col("model"), iD = col("date"), iF = col("file"), iL = col("lack"), iW = col("words");
  const iCounts = S4_COUNT_KEYS.map((k) => col(k));
  const pick = (list: string[], v: unknown) => (typeof v === "number" && v >= 0 ? list[v] ?? null : null);
  const counts = s4ZeroCounts();
  const verdicts: Record<string, number> = {};
  const versions = new Set<string>(), models = new Set<string>();
  let bytes = 0, words = 0, present = 0, empty = 0, irregular = 0, firstDate: string | null = null, lastDate: string | null = null, worst: string | null = null;
  const files: S4File[] = [];
  const parts: S4Part[] = it.p.map((t, k) => {
    const pid = String(t[0]), state = PART_STATES[Number(t[1])] ?? "missing", w = Number(t[iW >= 0 ? iW : 3] ?? 0) || 0;
    words += w;
    if (state === "missing") {
      const name = suffix ? pid + suffix : null;
      return { n: k + 1, id: pid, state, exists: false, file: name, folder, repoPath: folder && name ? s4RepoPath(folder, name) : null, url: null, bytes: 0, words: w,
        verdict: null, version: null, model: null, date: null, lack: 0, quarantined: t[4] === 1, counts: null };
    }
    const name = (iF >= 0 && typeof t[iF] === "string" ? (t[iF] as string) : null) ?? pid + (suffix ?? "");
    const c = s4ZeroCounts();
    S4_COUNT_KEYS.forEach((key, j) => { const v = iCounts[j] >= 0 ? Number(t[iCounts[j]] ?? 0) || 0 : 0; c[key] = v; counts[key] += v; });
    const verdict = pick(shard.verdicts, t[iV]), version = pick(shard.versions, t[iVer]), model = pick(shard.models, t[iM]), date = pick(shard.dates, t[iD]);
    const b = Number(t[2]) || 0, lack = iL >= 0 ? Number(t[iL]) || 0 : 0;
    bytes += b; present += 1;
    if (state === "empty") empty += 1;
    if (lack > 0) irregular += 1;
    if (verdict) { verdicts[verdict] = (verdicts[verdict] ?? 0) + 1; if (worst == null || (VERDICT_RANK[verdict] ?? 2) > (VERDICT_RANK[worst] ?? 2)) worst = verdict; }
    if (version) versions.add(version);
    if (model) models.add(model);
    if (date) { if (!firstDate || date < firstDate) firstDate = date; if (!lastDate || date > lastDate) lastDate = date; }
    const f = folder ?? "";
    files.push({ part: pid, n: k + 1, name, folder: f, repoPath: s4RepoPath(f, name), url: s4RawUrl(f, name), bytes: b, counted: true });
    return { n: k + 1, id: pid, state, exists: true, file: name, folder, repoPath: s4RepoPath(f, name), url: s4RawUrl(f, name), bytes: b, words: w, verdict, version, model, date, lack, quarantined: false, counts: c };
  });
  for (const x of it.x ?? []) {
    if (!folder) continue;
    files.push({ part: x.part, n: parts.findIndex((p) => p.id === x.part) + 1, name: x.file, folder, repoPath: s4RepoPath(folder, x.file), url: s4RawUrl(folder, x.file), bytes: x.bytes, counted: false, note: x.note });
  }
  const expected = parts.length, status = s4StatusOf(collection, present, expected, !!folder);
  return {
    kind, id, collection, status, exists: present > 0, expected, present, parts, files,
    missingParts: parts.filter((p) => !p.exists).map((p) => p.id),
    counts, bytes, words, folder, suffix, stage3: it.rel, sameAs: it.same ?? null,
    kgId: kind !== "s" && present > 0 ? it.same ?? id : null,
    verdicts, worstVerdict: worst, versions: [...versions], models: [...models], firstDate, lastDate, empty, irregular,
    book: it.book ?? null, lectureFolder: it.folder ?? null, split: it.split ?? null, plan: it.plan ?? null, duplicateOf: it.dup ?? null,
    title: it.t ?? null, date: it.d ?? null, end: it.e ?? null,
  };
}

/* ───────────────────────────── hooks ───────────────────────────── */

const s4Url = (p: string) => indexUrl(`${STAGE4_INDEX}/${p}`);
const useS4 = <R,>(p: string | null, enabled = true) =>
  useQuery({ queryKey: ["stage4", p], queryFn: () => getJSON<R>(s4Url(p!)), enabled: !!p && enabled, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });

/** Headline numbers, per-collection coverage, group sets for the charts, the machine-readable run report. ~150 KB. */
export const useStage4Summary = (enabled = true) => useS4<S4Summary>("summary.json", enabled);
/** One row per stage 3 file of a collection (0.05–1.3 MB, fetched once and cached for the session). */
export const useStage4Rows = (collection?: S4CollectionKey | null, enabled = true) => useS4<S4Rows>(collection ? `${collection}.json` : null, enabled);
/** Ids of every stage 3 file without (or with only part of) its stage 4 extraction. */
export const useStage4Missing = (enabled = true) => useS4<S4Missing>("missing.json", enabled);
/** Stage 4 files that belong to no stage 3 file, unexpected names, quarantined files, alias twins, id disagreements. */
export const useStage4Orphans = (enabled = true) => useS4<S4Orphans>("orphans.json", enabled);
/** The detail shard an item lives in (10–150 KB). */
export const useStage4Shard = (kind?: S4Kind | null, id?: string | null, enabled = true) => useS4<S4DetailShard>(kind && id ? `detail/${kind}/${s4Shard(kind, id)}.json` : null, enabled);

/**
 * The stage 4 counterpart of one stage 3 file: status, the files (names, repository paths, URLs, sizes), per-part detail,
 * counts and missing parts. Loads only the small detail shard the item lives in.
 * `data` is undefined while loading, null when the id is not a stage 3 file the index knows.
 */
export function useStage4For(kind?: S4Kind | null, id?: string | null, enabled = true) {
  const q = useStage4Shard(kind, id, enabled);
  const data = useMemo(() => (q.data && id ? s4DecodeItem(q.data, id) : undefined), [q.data, id]);
  return { data, isLoading: q.isLoading, isError: q.isError, error: q.error, refetch: q.refetch };
}

let idleSeen = false;
/** True once the browser has been idle for a moment: lets cheap embeds wait for the page's own content first. */
export function useIdle(delay = 250): boolean {
  const [ready, setReady] = useState(idleSeen);
  useEffect(() => {
    if (ready) return;
    const done = () => { idleSeen = true; setReady(true); };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (h: number) => void };
    if (w.requestIdleCallback) { const h = w.requestIdleCallback(done, { timeout: 1500 }); return () => w.cancelIdleCallback?.(h); }
    const t = window.setTimeout(done, delay);
    return () => window.clearTimeout(t);
  }, [delay, ready]);
  return ready;
}

/**
 * Batched status lookup for lists: one rows file per collection, fetched once (when the browser is idle) and shared by every caller.
 *   const s4 = useStage4Lookup("v");   …   s4.get("BG_2_13")?.status
 */
export function useStage4Lookup(kind?: S4Kind | null, enabled = true) {
  const idle = useIdle();
  const q = useStage4Rows(kind ? S4_COLLECTION[kind] : null, enabled && idle);
  const rows = q.data;
  return useMemo(() => ({
    ready: !!rows, isError: q.isError, rows,
    get: (id: string): S4RowStatus | null => (rows ? s4RowStatus(rows, id) : null),
  }), [rows, q.isError]);
}

/** The light status of an item, from its decoded detail record. */
export function s4ItemStatus(item: S4Item): S4RowStatus {
  const fl = (item.sameAs ? S4_FLAG.alias : 0) | (item.empty ? S4_FLAG.empty : 0) | (item.status === "excluded" ? S4_FLAG.excluded : 0)
    | (item.parts.some((p) => p.quarantined) ? S4_FLAG.quarantined : 0) | (item.files.some((f) => !f.counted) ? S4_FLAG.extra : 0) | (item.irregular ? S4_FLAG.irregular : 0);
  return { kind: item.kind, id: item.id, row: -1, status: item.status, exists: item.exists, found: item.present, expected: item.expected, bytes: item.bytes,
    flags: fl, verdict: item.worstVerdict, sameAs: item.sameAs, concepts: item.counts.concepts, claims: item.counts.claims };
}

const SHARDS_ASKED: Record<S4Kind, Set<string>> = { v: new Set(), l: new Set(), t: new Set(), b: new Set(), s: new Set() };
const ROWS_AFTER = 6;   // distinct shards of one kind asked for in a session before the whole rows file becomes the cheaper source

/**
 * Status of ONE item for a dot or a badge, fetched the cheapest way: the small detail shard the item lives in (a verse chapter,
 * a month of talks, a year of letters, a book — 10–150 KB, shared by its neighbours in a list), or the collection's rows file once
 * it is already loaded or the page has asked for more than a handful of shards. Waits until the browser is idle.
 * Returns undefined while loading, null when the id is not a stage 3 file.
 */
export function useStage4Status(kind?: S4Kind | null, id?: string | null, enabled = true): S4RowStatus | null | undefined {
  const idle = useIdle();
  const on = !!kind && !!id && enabled;
  if (on) SHARDS_ASKED[kind].add(s4Shard(kind, id));
  const wide = on && SHARDS_ASKED[kind].size > ROWS_AFTER;
  const rowsQ = useStage4Rows(kind ? S4_COLLECTION[kind] : null, on && idle && wide);      // a disabled query still hands out cached rows
  const shardQ = useStage4Shard(kind, id, on && idle && !wide && !rowsQ.data);
  return useMemo(() => {
    if (!on) return undefined;
    if (rowsQ.data) return s4RowStatus(rowsQ.data, id);
    if (shardQ.data) { const item = s4DecodeItem(shardQ.data, id); return item ? s4ItemStatus(item) : null; }
    return rowsQ.isError || shardQ.isError ? null : undefined;
  }, [on, id, rowsQ.data, shardQ.data, rowsQ.isError, shardQ.isError]);
}

/* ───────────────────────────── formatting ───────────────────────────── */

/**
 * File size in decimal units (kB, MB, GB = 1,000ⁿ bytes), as `ls -l --si`, GitHub and the hand-over notes count them:
 * 5,964,768,577 bytes read "5.96 GB" (audit A6a-14). Number and unit never part at a line break.
 */
export function s4Bytes(n: number | null | undefined): string {
  const v = n ?? 0, sp = "\u00a0";
  if (v < 1000) return `${v}${sp}B`;
  if (v < 999_500) return `${(v / 1e3).toFixed(v < 9_950 ? 1 : 0)}${sp}kB`;
  if (v < 999_950_000) return `${(v / 1e6).toFixed(v < 9_995_000 ? 2 : 1)}${sp}MB`;
  return `${(v / 1e9).toFixed(2)}${sp}GB`;
}
/** Share as a percentage, rounded to one decimal, that never rounds a gap away: 99.96 % reads "99.9%", only a true 100 % reads "100%". */
export function s4Pct(part: number, whole: number): string {
  if (!whole) return "–";
  const r = part / whole;
  if (r >= 1) return "100%";
  if (r <= 0) return "0%";
  const p = Math.round(r * 1000) / 10;
  return p >= 100 ? "99.9%" : p < 0.1 ? "<0.1%" : `${p.toFixed(1)}%`;
}
