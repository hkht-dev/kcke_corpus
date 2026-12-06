/* =====================================================================================
   THE KNOWLEDGE-LAYER CONTRACT  (stage 4 digest)
   scripts/build_kg.py condenses the ~5.7 GB of stage-4 knowledge-graph extractions (data/stage4/kg_extracted_*,
   mirrored unaltered from the POC repository) into the compact files below under public/kg/. The raw stage-4 files
   are not part of this digest (too large): they are reached through the stage 3 ↔ stage 4 link layer (src/lib/stage4.ts, page
   /stage4/:kind/:id, link with to.stage4). Everything here is derived. All of it is MACHINE-EXTRACTED AND PENDING HUMAN REVIEW —
   every screen that shows it must say so (use <KgNotice/> from features/kg/KgNotice).
   Unit ids are the same ids used everywhere else: canonical verse id = verse file stem (BG_2_13, SB_1_02_006), lecture id, letter id, prose
   chapter stem (POY_CH05). Kinds: "v" verse, "l" lecture/conversation, "t" letter, "b" book chapter.
   ===================================================================================== */
import { useQuery } from "@tanstack/react-query";
import { getJSON } from "./data";
import { fold } from "./refs";

export const KG_BASE = (import.meta.env.VITE_KG_BASE as string | undefined) ?? "/kg";
export type KgKind = "v" | "l" | "t" | "b";

/** kg/manifest.json */
export interface KgManifest {
  generatedAt: string;
  source: { repo: string; commit: string; path: string };
  units: Record<KgKind, number>;                       // source units covered per kind
  /** everything EXTRACTED from the corpus (not what the catalogues hold — see `catalogued`) */
  counts: { concepts: number; conceptMentions: number; claims: number; questions: number; analogies: number; refuted: number; chains: number; instructions: number; stories: number; citations: number };
  /** items each catalogue really holds: a ranked, de-duplicated selection that fits the size budget (far fewer than `counts`) */
  catalogued?: Partial<Record<CatalogName, number>>;
  parts?: number;                                      // parts (verse / letter / lecture segment / prose chunk) digested
  conceptsWithRecord?: number;                         // concepts that have a full record in concepts/shard/*
  conceptsSearchable?: number;                         // rows of concepts/search.json
  chipsWithoutRecord?: number;                         // concept chips of the unit files marked 0 (named once in the whole extraction: no page)
  /** U2 step 1: items that carry their stage 4 id, claims that carry the passage they rest on / are the words of the source */
  trace?: { items: number; itemsWithId: number; claims: number; claimsWithPassage: number; claimsInSourceWords: number };
  notHisWords?: { units: number; parts: number };      // pieces by other authors (reviewed list) / parts whose words are not Śrīla Prabhupāda's
  domains: { tag: string; slug: string; n: number }[]; // normalised domain tags, most frequent first
  conceptTypes: Record<string, number>;
  claimTypes: Record<string, number>;
  review: Record<string, number>;                      // review / overall status -> units. Free-form wordings from the extraction (about 60 of them), not an enum
  notice: string;                                      // the standing "AI-extracted, pending review" text
}

/** A reference back to the source: [kind, unitId, part] — part = lecture segment index / prose chunk index / null */
export type KgSrc = [KgKind, string, number | null];

/** U2 step 1 — the passage of the stage-3 text an item rests on: [where, words, speaker?]. These ARE the words of the source (found by
    program, case / diacritics / punctuation set aside when looking, given exactly as the text has them): show them as a quotation with
    their reference, the AI-written item beside them in the plain style.
    where — verse: "t" translation, "p3" purport paragraph 3, "s" word-for-word, "v" verse text · letter: "b2" paragraph 2, "ps"
    postscript · talk: "T012" turn 012 of the segment · book chapter: "c" (the chunk's text).
    words — whole sentences up to ~220 characters, else the words found, cut at a word; every cut is marked "…". Link code, emphasis
    marks and tags of the source are left out, spaces normalised.
    speaker — present only when the words are NOT Śrīla Prabhupāda's (another speaker of a talk: "Devotee", "Guest (2)", a name, "?"
    for a turn without a label): name that speaker, never present those words as his. */
export type KgPassage = [where: string, words: string, speaker?: string];
/** What a reviewer needs of an extracted item (each present only when the extraction has it). */
export interface KgTrace {
  /** the item's id in the stage 4 file. Inside a unit part it is written WITHOUT the part's prefix: full id = part.idp + id; an id that
      starts with "=" is complete as it stands (without the "="). kgItemId(part, item) returns the full id. Catalogues and concept
      records carry the full id. */
  id?: string;
  pr?: 0 | 1 | 2 | 3;      // the extraction's priority for review: 0 critical · 1 high · 2 medium · 3 low
  tier?: string;           // the item's own authority code where it differs from its unit's ("S1" a verse of scripture quoted, "D1" a disciple, "G1" a guest …)
  p?: number;              // index into KgPart.ps: the passage the item rests on
}

/** kg/unit/{kind}/{unitId}.json — the digest of one verse / lecture / letter / book chapter. NOT everything extracted: each part is
    trimmed to a byte budget (the strongest few items of each family; `more` says how many of each family were left out). */
export interface KgUnit {
  id: string; kind: KgKind; parts: KgPart[];
  tier?: string;           // the unit's authority code (stage 3, or the reviewed list scripts/overrides/authorship.json): P0A … his own words
  by?: string;             // present only when the unit is NOT Śrīla Prabhupāda's words: who wrote it ("Michael Grant (Mukunda dāsa)", "the publishers")
  byNote?: string;         // one sentence for readers on whose words these are (reviewed list)
}
export interface KgPart {
  seg: number | null;                                   // lecture segment index / prose chunk index; null for verses & letters
  tags: string[];                                       // domain tags (normalised)
  summary: string[];                                    // semantic-chunk summaries, in order (each ≤ ~240 chars)
  /** rec: 1 = the concept has a record (kgTo.concept(id) opens a page) · 0 = named once in the whole extraction, no record: show the
      chip, never link it · absent = a digest written before 6 Dec 2026 (ask first) */
  concepts: [id: string, label: string, type: string, rec?: 0 | 1][];
  /** text, claim_type, evidence_type, confidence % (integer 0–100), senior review required. vb: 1 = the claim IS the words of the source
      (found word for word in this part): `t` is then a quotation (a cut is marked "…"); otherwise `t` is the extraction's summary */
  claims: ({ t: string; type: string; ev: string; conf: number; review: boolean; vb?: 1 } & KgTrace)[];
  instr: ({ t: string; type: string; dom: string[] } & KgTrace)[];
  /** steps: the first few (10 at most, fewer in a long talk segment); `more` = steps of the process left out — never present the
      steps shown as the whole sequence when it is there */
  chains: ({ title: string; type: string; steps: string[]; more?: number } & KgTrace)[];
  analogies: ({ title: string; text: string; illustrates: string } & KgTrace)[];
  refuted: ({ label: string; text: string; holder: string; reply: string } & KgTrace)[];
  stories: ({ title: string; text: string; who: string[]; where: string[] } & KgTrace)[];
  /** scriptures cited; id = canonical verse id when resolved. `quote`: the cited words exactly as they stand in this part (a cut is
      marked "…"), or "" — the extraction's own rendering is no longer carried when the part does not have those words */
  cites: { ref: string; id: string | null; quote: string }[];
  /** questions this part answers (≤ 8), as the extraction worded them (a summary, not a quotation). An entry that was the id of a question
      node is replaced by that node's wording, or left out */
  questions: string[];
  flags: string[];                                      // siddhānta review topics (free-form: written topics and machine codes mixed)
  status: string;
  /** what the extraction holds beyond what this part shows, per list: say "3 of 9 shown" (absent: everything is shown) */
  more?: Partial<Record<"summary" | "concepts" | "claims" | "instr" | "chains" | "analogies" | "refuted" | "stories" | "cites" | "questions" | "flags", number>>;
  idp?: string;                                         // the prefix the stage 4 ids of this part's items share (see KgTrace.id)
  tier?: string;                                        // the part's authority code, only when the unit has none of its own
  ps?: KgPassage[];                                     // the passages of the text the part's items rest on (KgTrace.p indexes into it)
}
/** the full stage 4 id of an item of a unit part */
export function kgItemId(part: Pick<KgPart, "idp">, item: Pick<KgTrace, "id">): string | undefined {
  const id = item.id;
  if (!id) return undefined;
  return id.startsWith("=") ? id.slice(1) : (part.idp ?? "") + id;
}

/** kg/concepts/top.json — the most frequent concepts (≈ 4,000), for the atlas, pickers and search */
export interface ConceptStub { id: string; label: string; type: string; n: number; x: number; y: number; dom: string } // x,y: precomputed 2-D layout in [-1,1]; dom: dominant domain slug
/** kg/concepts/links.json — strongest concept↔concept relations among the top concepts */
export interface ConceptLink { s: string; t: string; w: number; rel: string } // rel: most common relationship type (LEADS_TO, PART_OF, CONTRASTS_WITH…) or "CO" for co-occurrence.
// A pair is stored once, WITHOUT direction (s/t are in no particular order): never render "s <rel> t" as a sentence. Type names are cut at 40 characters.
/** kg/concepts/shard/{shard}.json — full records, shard = conceptShard(id) */
export interface Concept {
  id: string; label: string; type: string; aliases: string[]; sanskrit: string[];
  desc: string;                                         // best description found
  n: number; byKind: Record<KgKind, number>; byYear: Record<string, number>;
  /** mentions per collection code. A scripture code (BG, SB, CC, ISO, NOI…) counts the book's verses and purports TOGETHER WITH
      the talks given on that book; "CONV" is every other talk (conversations, walks, addresses, festival and other classes);
      a prose book counts under its own code; letters are not included. */
  byBook: Record<string, number>;
  tags: [string, number][];                             // domain tags with counts
  related: [id: string, label: string, rel: string, w: number][];   // up to 24; undirected, like ConceptLink
  /** up to 12 defining / representative claims; conf: integer 0–100. Taken in turn from verses, books, talks and letters; inside a
      kind the claims central to their part first, then by confidence (never by their wording); only claims presented as Śrīla
      Prabhupāda's teaching (pieces by other authors are left out). id: stage 4 claim id · at: the passage it rests on · vb: 1 = the
      claim is the words of the source · tier: its authority code where it differs from its unit's */
  claims: { t: string; src: KgSrc; conf: number; id?: string; at?: KgPassage; vb?: 1; tier?: string }[];
  sources: KgSrc[];                                     // up to 60 places it occurs (most relevant first)
  /** other records with the same name (case, diacritics and punctuation set aside), most mentioned first: [id, n]. Ids are merged only
      by a reviewed decision (scripts/overrides/concept_merges.json); until then say "also recorded as" */
  same?: [id: string, n: number][];
}
export type ConceptShard = Record<string, Concept>;
/** kg/concepts/search.json — [id, label, type, n, otherNames?] for every concept with ≥ 3 mentions (for instant lookup).
    otherNames: for concepts with ≥ 20 mentions, up to 8 aliases and Sanskrit labels joined by "|" (no Devanagari, none the label already
    finds under the search's spelling key) */
export type ConceptSearchRow = [string, string, string, number, string?];
/** kg/concepts/redirects.json — old concept id -> the id it was merged into by a reviewed decision (empty until one is approved) */
export type ConceptRedirects = Record<string, string>;
/** kg/gone.json — ids an earlier build published and a later one does not (for saved items and old links; it only grows, an id that
    comes back leaves it). replacedBy: the id that took its place (an approved merge or a renaming the sync recorded), null when none
    is known. reassigned: ids the sync recorded as now standing for something else, still published — a saved entry may show another
    item ("this entry changed on {since}"). label is the concept's label as last built (AI-extracted); dates are YYYY-MM-DD. */
export interface KgGone {
  about: string;
  ids: Record<string, { kind: "concept" | KgKind | "question"; label?: string | null; unit?: string; gone: string; replacedBy: string | null }>;
  reassigned: Record<string, { since: string; heldBefore: string | null }>;
}

/** Catalogues: kg/catalog/{name}/index.json + kg/catalog/{name}/{shard}.json
    names: analogies | refuted | chains | instructions | stories | questions */
export type CatalogName = "analogies" | "refuted" | "chains" | "instructions" | "stories" | "questions";
/** total: items held; extracted: candidates seen; shards are by domain slug (+ "general" for items without a domain).
    kinds: entries by kind of source; years: entries by the year of `d` (entries without a date not counted) — both for the whole
    catalogue, so a first screen needs no shard. sample (catalogue "questions" only): entries floor(i·n/12), i = 0…11, of the shard,
    exactly as they stand in its file (all of them when n ≤ 12). */
export interface CatalogIndex {
  total: number; extracted?: number;
  kinds?: Record<KgKind, number>; years?: Record<string, number>;
  shards: { key: string; label: string; n: number; sample?: CatalogItem[] }[];
}
/** Every entry is presented as Śrīla Prabhupāda's teaching: pieces by other authors and parts that are not his words are left out;
    no entry's title is an identifier; no entry is written twice. Texts are cut at a sentence end where one is near (a complete thought,
    no mark), else at a word with "…". Quotation marks inside the AI-written text stand only around words found in the source. */
export interface CatalogItem {
  title: string;            // analogy title / refuted view label / chain title / instruction text / story title / question
  text: string;             // analogies: explanation · refuted: the reply · chains: the chain's type, in words · stories: summary ·
                            // instructions: usually "" (when present, a short note on when it applies) · questions: answer summary (≤ ~400 chars)
  extra?: string[];         // analogies: [what it illustrates] · refuted: [who holds the view, how the view is stated] (either may be missing) ·
                            // chains: the steps (the first 10 at most; `more` counts the rest) · stories: the people in it (names, never ids,
                            // never cut) · instructions: application domains (snake_case) · questions: absent
  extraIds?: (string | null)[];  // stories: beside `extra`, the concept record of each person where the part names exactly that concept (else null)
  src: KgSrc; d: string | null;  // source and its date (talks, letters)
  concepts: string[];       // related concept ids (≤ 5)
  id?: string;              // the stage 4 id of the item (questions: the chunk id + "#q<n>"); unique in its catalogue — key saved items by it
  pr?: 0 | 1 | 2 | 3;       // the extraction's priority for review (0 critical … 3 low)
  tier?: string;            // the item's own authority code where it differs from its unit's
  at?: KgPassage;           // the passage of the source it rests on
  more?: number;            // chains: steps left out beyond those in `extra`
}

/** kg/domains/{slug}.json — a domain tag's overview */
export interface DomainDetail { tag: string; slug: string; n: number; byKind: Record<KgKind, number>; byYear: Record<string, number>; topConcepts: [string, string, number][]; topSources: KgSrc[] }

/** kg/review.json — the figures behind the "Review status" page (/knowledge/review) */
export interface KgReview {
  status: Record<string, number>; confidence: [bucket: string, n: number][]; flagsByTopic: [string, number][];
  byCollection: Record<string, { units: number; claims: number; flagged: number; avgConf: number }>; warnings: [string, number][];
  /** what the extraction notes about the texts themselves (source_gap_report): byPriority = [P0, P1, P2, P3, none];
      byType rows = [type, n, by kind, by priority] (60 largest), otherTypes = [types, entries] of the rest */
  gaps?: { total: number; types: number; byKind: Record<KgKind, number>; byPriority: number[];
           byType: [type: string, n: number, byKind: Record<KgKind, number>, byPriority: number[]][]; otherTypes: [number, number] };
  /** the review priority the extraction gave every item, per family: [P0 critical, P1 high, P2 medium, P3 low, none] */
  priorities?: Record<"claims" | "instructions" | "chains" | "analogies" | "refuted" | "stories", number[]>;
  critical?: { claims: number; file: string };          // the claims marked P0 critical, listed in kg/review_critical.json
  trace?: KgManifest["trace"];
  notHisWords?: { units: number; parts: number };
  notRead?: [folder: string, files: number][];           // stage 4 folders of the mirror the digest has no reader for (a collection missing here)
  /** human review decisions (A10e-02) — NOT written yet: only once the source's review record (stage 8) is mirrored, which the
      owner has to arrange. decisions: rows signed by a named person; items / units: the extracted items and source units they name */
  reviewed?: { decisions: number; items: number; units: number; byDecision?: Record<string, number> };
}
/** kg/review_critical.json — every claim the extraction marked P0 critical for review, with the passage it rests on */
export interface KgReviewCritical {
  notice: string; total: number;
  claims: { src: KgSrc; id: string; t: string; conf: number; tier?: string; at?: KgPassage }[];
}

/* ---------- asked: the questions people put to Śrīla Prabhupāda in his talks and conversations ----------
   kg/asked/index.json · kg/asked/{shardId}.json · kg/asked/all.json
   The extraction marks every audience question of a talk and points from it to the claims that render the answer.
   `q` is a quotation ONLY when w === 2: then it is the speaker's words exactly as the transcript of that segment has them (a cut is marked
   "…"). w === 1: mostly the transcript's words, retouched by the extraction; w === 0 (or absent): the extraction's own wording or a
   description ("Objection that …") — set both plainly, never in quotation marks. An editorial remark in brackets at the end is moved to
   `note`. `a` holds machine-written claims about what was replied, not Śrīla Prabhupāda's words. Show everything under <KgNotice/> and
   link to the talk (to.lecture(talk, seg)) where the real exchange can be read. Letters, verses and books have no such questions.
   own: the question is Śrīla Prabhupāda's own, put to those present (by a reviewed list, scripts/overrides/asked.json): not a
   "question put to him". Nodes the reviewed list names as replies of the audience, not questions, are left out. */
/** kg/asked/index.json */
export interface KgAskedIndex {
  total: number;                                        // questions published (= rows of all.json = sum of shards[].n)
  answered: number; unanswered: number;                 // with / without an answer (a.length > 0 / a.length === 0); answered + unanswered = total
  named: number;                                        // questions whose asker has a speaker label (who !== "")
  withPerson: number;                                   // … of which the speaker has a person page (whoSlug !== null)
  talks: number;                                        // talks with at least one question
  byYear: Record<string, number>;                       // "1966" … "1977", ascending ("undated" would come last; no talk is undated today)
  answeredByYear: Record<string, number>;               // same keys
  byCat: Record<string, number>;                        // talk category (room_conversation, regular_class, morning_walk …) -> questions, most first
  byType: Record<string, number>;                       // question type -> questions, most first
  byTag: [tag: string, n: number][];                    // domain tag -> questions carrying it, most first
  /** in time order. id is "1974", or "1975-1", "1975-2" … when a year is cut (at a talk boundary) to keep files small; from / to: first and last talk date
      in the file (two talks of one day can fall on either side of a cut, so `to` of one file can equal `from` of the next) */
  shards: { id: string; year: number | null; n: number; from: string | null; to: string | null }[];
  caps: { q: number; a: number; aLen: number; concepts: number; tags: number };   // the limits this build applied to q, a, a[i], concepts, tags
  notice: string;                                       // the standing "AI-extracted, pending review" text
  wording?: [summary: number, mostly: number, verbatim: number];   // items by w (0, 1, 2)
  own?: number;                                         // items that are Śrīla Prabhupāda's own questions (own: true)
  people?: Record<string, number>;                      // questions per whoSlug (the breakdown of withPerson), most first
}
/** kg/asked/{shardId}.json — KgAskedItem[] ordered by date, talk, segment, position; every file is under 1.5 MB */
export interface KgAskedItem {
  id: string;                                           // `${talk}_S${seg}_Q${n}` — seg and n padded to 2 digits, n = position among the questions extracted from that segment. Unique.
                                                        // Like every lecture id it can hold diacritics and dots ("760706_RC1_WASHINGTON_D.C._S02_Q02"): encode it in a URL
  q: string;                                            // the question as extracted (≤ 400 chars, never empty) — see the note above: not always the speaker's wording
  type: string;                                         // clarification | practical_question | philosophical_question | objection | doubt | other (free-form, from the extraction)
  who: string;                                          // speaker label of the asking turn in the transcript ("Tamāla Kṛṣṇa", "Guest (2)", "Reporter"); "" when unknown (≈ 14 %)
  whoSlug: string | null;                               // person slug when that speaker has a person page (to.person), else null
  talk: string; seg: number;                            // lecture id and 1-based segment index: to.lecture(talk, seg), kgTo.unit("l", talk)
  d: string | null; dp?: string;                        // date of the talk; dp = partial date "YYYY" | "YYYY-MM", present only when d is null
  y: number | null;                                     // year (of d, else of dp)
  loc: string | null; place: string | null;             // the talk's location name and place slug (to.place); null for a handful of talks
  title: string; cat: string;                           // the talk's title and category, as in index/lectures.json. Many titles are generic ("Room Conversation")
  a: string[];                                          // the answer: the claims the extraction's answer points to, in its order (≤ 6, each ≤ 260 chars). [] = no answer could be resolved
  more?: number;                                        // answering claims left out by the cap of 6 (present only when > 0)
  concepts: string[];                                   // ≤ 5 concept ids, every one resolvable in concepts/search.json: the concepts the answering claims define or
                                                        // rest on, then those of that part of the talk named in the question or answer. Often empty (≈ 25 %)
  tags: string[];                                       // ≤ 4 normalised domain tags (manifest.domains[].tag) of the answering claims; when there is no answer (or the
                                                        // claims carry none) the first tags of that part of the talk. Rarely empty
  review: boolean;                                      // the extraction asked for senior review of the question or of one of its answering claims
  dupOf?: string;                                       // only when the talk is a second recording of the same event: id of the canonical talk (the questions then exist twice)
  w?: 0 | 1 | 2;                                        // 2: q is the transcript's exact words · 1: mostly · 0: the extraction's summary (see the note above)
  note?: string;                                        // the extraction's remark that followed the question in brackets (its own words, not the speaker's)
  own?: true;                                           // Śrīla Prabhupāda's own question (reviewed list); `who` is then ""
}
/** kg/asked/all.json — every question in one compact table for filtering in the browser; rows are in the same order as the shards.
    types: every kind of question that occurs · people: [whoSlug, name] of every asker with a person page, in order of first appearance;
    name = the spelling of `who` seen most often for that slug */
export interface KgAskedAll { tags: string[]; cats: string[]; rows: KgAskedRow[]; types?: string[]; people?: [slug: string, name: string][] }
/** answered: 1 when the item has an answer; cat: index into KgAskedAll.cats; tags: indexes into KgAskedAll.tags; shard: the file that holds the full item.
    type: index into KgAskedAll.types · who: ≥ 0 index into KgAskedAll.people, -1 a speaker label without a person page, -2 no asker recorded,
    -3 Śrīla Prabhupāda's own question · w: as KgAskedItem.w (present when types and people are) */
export type KgAskedRow = [id: string, q: string, y: number | null, talk: string, shard: string, answered: 0 | 1, cat: number, tags: number[],
  type?: number, who?: number, w?: 0 | 1 | 2];

/* ---------- timeline: knowledge over time ----------
   kg/timeline.json — mentions per year in the DATED sources only: talks ("l") and letters ("t"). Verses and book chapters carry no
   date and are not on the time axis (leftOut says how much that is). Year = year of the date, else of a partial date. */
/** two series aligned with KgTimeline.years: talks and letters */
export interface KgSeries { l: number[]; t: number[] }
export interface KgTimeline {
  years: number[];                                      // every year from the first to the last dated source, without gaps (1947 … 1977; talks start in 1966)
  units: KgSeries;                                      // dated talks / letters per year
  parts: KgSeries;                                      // their parts (talk segments; a letter is one part). A concept counts once per part, so
                                                        // concept.l[i] / parts.l[i] = share of that year's talk segments that mention it
  mentions: KgSeries;                                   // concept mentions in them, ALL concepts: concept.l[i] / mentions.l[i] = share of all mentions
  /** the 400 concepts most mentioned in dated sources, most first. n = mentions in dated sources (= sum of l and t); all = mentions everywhere (= ConceptStub.n) */
  concepts: ({ id: string; label: string; type: string; n: number; all: number } & KgSeries)[];
  /** every domain, in manifest.domains order: parts tagged with it per year. n = dated parts (= sum of l and t); all = manifest.domains[].n */
  domains: ({ tag: string; slug: string; n: number; all: number } & KgSeries)[];
  /** what is NOT on the time axis, per kind: every verse and book chapter, and the talks / letters without a known year */
  leftOut: Record<KgKind, { units: number; parts: number; mentions: number }>;
  note: string;                                         // the same in words, ready for a caption
}

export const kgUrl = (p: string) => `${KG_BASE}/${p}`;
/** shard key for a concept id: first two folded letters of the part after the prefix ("Concept_Krishna" -> "kr") */
export function conceptShard(id: string): string {
  const s = fold(id.replace(/^[A-Za-z]+_/, "")).replace(/[^a-z0-9]/g, "");
  return (s.slice(0, 2) || "__").padEnd(2, "_");
}
const useKg = <R,>(p: string | null) => useQuery({ queryKey: ["kg", p], queryFn: () => getJSON<R>(kgUrl(p!)), enabled: !!p, staleTime: Infinity, retry: 0 });

export const useKgManifest = () => useKg<KgManifest>("manifest.json");
export const useKgUnit = (kind?: KgKind, id?: string) => useKg<KgUnit>(kind && id ? `unit/${kind}/${id}.json` : null);
export const useConceptTop = () => useKg<ConceptStub[]>("concepts/top.json");
export const useConceptLinks = () => useKg<ConceptLink[]>("concepts/links.json");
export const useConceptSearch = () => useKg<ConceptSearchRow[]>("concepts/search.json");
export function useConcept(id?: string) {
  const q = useKg<ConceptShard>(id ? `concepts/shard/${conceptShard(id)}.json` : null);
  return { ...q, data: q.data && id ? q.data[id] : undefined };
}
export const useCatalogIndex = (name?: CatalogName) => useKg<CatalogIndex>(name ? `catalog/${name}/index.json` : null);
export const useCatalogShard = (name?: CatalogName, shard?: string) => useKg<CatalogItem[]>(name && shard ? `catalog/${name}/${shard}.json` : null);
export const useDomain = (slug?: string) => useKg<DomainDetail>(slug ? `domains/${slug}.json` : null);
export const useKgReview = () => useKg<KgReview>("review.json");
export const useKgReviewCritical = (on = true) => useKg<KgReviewCritical>(on ? "review_critical.json" : null);
export const useConceptRedirects = (on = true) => useKg<ConceptRedirects>(on ? "concepts/redirects.json" : null);
export const useKgGone = (on = true) => useKg<KgGone>(on ? "gone.json" : null);
export const useKgAskedIndex = () => useKg<KgAskedIndex>("asked/index.json");
export const useKgAsked = (shardId?: string) => useKg<KgAskedItem[]>(shardId ? `asked/${shardId}.json` : null);
export const useKgAskedAll = () => useKg<KgAskedAll>("asked/all.json");
export const useKgTimeline = () => useKg<KgTimeline>("timeline.json");

/** Routes of the knowledge layer */
export const kgTo = {
  hub: () => "/knowledge",
  atlas: () => "/knowledge/atlas",
  concept: (id: string) => `/knowledge/concept/${encodeURIComponent(id)}`,
  domain: (slug: string) => `/knowledge/domain/${slug}`,
  catalog: (name: CatalogName, shard?: string) => `/knowledge/${name}${shard ? `/${shard}` : ""}`,
  unit: (kind: KgKind, id: string) => `/knowledge/unit/${kind}/${id}`,
  review: () => "/knowledge/review",
  asked: () => "/knowledge/asked",
  time: () => "/knowledge/time",
};
