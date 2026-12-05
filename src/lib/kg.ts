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
  domains: { tag: string; slug: string; n: number }[]; // normalised domain tags, most frequent first
  conceptTypes: Record<string, number>;
  claimTypes: Record<string, number>;
  review: Record<string, number>;                      // review / overall status -> units. Free-form wordings from the extraction (about 60 of them), not an enum
  notice: string;                                      // the standing "AI-extracted, pending review" text
}

/** A reference back to the source: [kind, unitId, part] — part = lecture segment index / prose chunk index / null */
export type KgSrc = [KgKind, string, number | null];

/** kg/unit/{kind}/{unitId}.json — the digest of one verse / lecture / letter / book chapter. NOT everything extracted: each part is
    trimmed to a byte budget (the strongest few items of each family; BG_2_13 has 21 concepts and 18 claims in the raw file, 7 and 3 here),
    and carries no totals — say "a selection" wherever counts are shown. */
export interface KgUnit { id: string; kind: KgKind; parts: KgPart[] }
export interface KgPart {
  seg: number | null;                                   // lecture segment index / prose chunk index; null for verses & letters
  tags: string[];                                       // domain tags (normalised)
  summary: string[];                                    // semantic-chunk summaries, in order (each ≤ ~240 chars)
  concepts: [id: string, label: string, type: string][];
  claims: { t: string; type: string; ev: string; conf: number; review: boolean }[];   // text, claim_type, evidence_type, confidence % (integer 0–100), senior review required
  instr: { t: string; type: string; dom: string[] }[];
  chains: { title: string; type: string; steps: string[] }[];   // steps are TRIMMED to the first few (8 at most, as few as 3 in a talk
                                                        // segment) with no count of what was dropped — never present them as the whole sequence
  analogies: { title: string; text: string; illustrates: string }[];
  refuted: { label: string; text: string; holder: string; reply: string }[];
  stories: { title: string; text: string; who: string[]; where: string[] }[];
  cites: { ref: string; id: string | null; quote: string }[];   // scriptures cited; id = canonical verse id when resolved.
                                                        // `quote` is NOT always a quotation: the passage as it appears in the text when the
                                                        // extraction recorded one, else its own pointer/paraphrase — show it as a note
  questions: string[];                                  // questions this part answers (≤ 8). In the real data ~6 % of the talk
                                                        // entries are question ids ("760502_RC1_FIJI_S02_Q_001"), not wording — the UI skips those
  flags: string[];                                      // siddhānta review topics (free-form: written topics and machine codes mixed)
  status: string;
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
  claims: { t: string; src: KgSrc; conf: number }[];    // up to 12 defining / representative claims; conf: integer 0–100
  sources: KgSrc[];                                     // up to 60 places it occurs (most relevant first)
}
export type ConceptShard = Record<string, Concept>;
/** kg/concepts/search.json — [id, label, type, n] for every concept with ≥ 3 mentions (for instant lookup) */
export type ConceptSearchRow = [string, string, string, number];

/** Catalogues: kg/catalog/{name}/index.json + kg/catalog/{name}/{shard}.json
    names: analogies | refuted | chains | instructions | stories | questions */
export type CatalogName = "analogies" | "refuted" | "chains" | "instructions" | "stories" | "questions";
export interface CatalogIndex { total: number; extracted?: number; shards: { key: string; label: string; n: number }[] } // total: items held; extracted: candidates seen; shards are by domain slug (+ "general" for items without a domain)
export interface CatalogItem {
  title: string;            // analogy title / refuted view label / chain title / instruction text / story title / question
  text: string;             // analogies: explanation · refuted: the reply · chains: the chain's type, in words · stories: summary ·
                            // instructions: usually "" (when present, a short note on when it applies) · questions: answer summary (≤ ~400 chars)
  extra?: string[];         // analogies: [what it illustrates] · refuted: [who holds the view, how the view is stated] (either may be missing) ·
                            // chains: the steps (the first 8 at most — longer processes arrive cut, unmarked) · stories: the people in it ·
                            // instructions: application domains (snake_case) · questions: absent
  src: KgSrc; d: string | null;  // source and its date (talks, letters)
  concepts: string[];       // related concept ids (≤ 5)
}

/** kg/domains/{slug}.json — a domain tag's overview */
export interface DomainDetail { tag: string; slug: string; n: number; byKind: Record<KgKind, number>; byYear: Record<string, number>; topConcepts: [string, string, number][]; topSources: KgSrc[] }

/** kg/review.json — the figures behind the "Review status" page (/knowledge/review) */
export interface KgReview { status: Record<string, number>; confidence: [bucket: string, n: number][]; flagsByTopic: [string, number][]; byCollection: Record<string, { units: number; claims: number; flagged: number; avgConf: number }>; warnings: [string, number][] }

/* ---------- asked: the questions people put to Śrīla Prabhupāda in his talks and conversations ----------
   kg/asked/index.json · kg/asked/{shardId}.json · kg/asked/all.json
   The extraction marks every audience question of a talk and points from it to the claims that render the answer.
   NOTHING here is a quotation. `q` is the question as the extraction worded it — in about half the cases the speaker's own words, otherwise
   a tidied paraphrase or a description ("Objection that …"); about one in six ends with an editorial note in brackets ("(topic inferred: …)"),
   and a third do not end with a question mark. `a` holds machine-written claims about what was replied, not Śrīla Prabhupāda's words.
   Show both as study notes under <KgNotice/>, never in quotation marks, and link to the talk (to.lecture(talk, seg)) where the real
   exchange can be read. Letters, verses and books have no such questions. */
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
}
/** kg/asked/all.json — every question in one compact table for filtering in the browser; rows are in the same order as the shards */
export interface KgAskedAll { tags: string[]; cats: string[]; rows: KgAskedRow[] }   // tags / cats: the lookup lists the rows index into
/** answered: 1 when the item has an answer; cat: index into KgAskedAll.cats; tags: indexes into KgAskedAll.tags; shard: the file that holds the full item */
export type KgAskedRow = [id: string, q: string, y: number | null, talk: string, shard: string, answered: 0 | 1, cat: number, tags: number[]];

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
