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

/** kg/unit/{kind}/{unitId}.json — everything extracted from one verse / lecture / letter / book chapter */
export interface KgUnit { id: string; kind: KgKind; parts: KgPart[] }
export interface KgPart {
  seg: number | null;                                   // lecture segment index / prose chunk index; null for verses & letters
  tags: string[];                                       // domain tags (normalised)
  summary: string[];                                    // semantic-chunk summaries, in order (each ≤ ~240 chars)
  concepts: [id: string, label: string, type: string][];
  claims: { t: string; type: string; ev: string; conf: number; review: boolean }[];   // text, claim_type, evidence_type, confidence % (integer 0–100), senior review required
  instr: { t: string; type: string; dom: string[] }[];
  chains: { title: string; type: string; steps: string[] }[];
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
                            // chains: the steps · stories: the people in it · instructions: application domains (snake_case) · questions: absent
  src: KgSrc; d: string | null;  // source and its date (talks, letters)
  concepts: string[];       // related concept ids (≤ 5)
}

/** kg/domains/{slug}.json — a domain tag's overview */
export interface DomainDetail { tag: string; slug: string; n: number; byKind: Record<KgKind, number>; byYear: Record<string, number>; topConcepts: [string, string, number][]; topSources: KgSrc[] }

/** kg/review.json — pipeline health for the team */
export interface KgReview { status: Record<string, number>; confidence: [bucket: string, n: number][]; flagsByTopic: [string, number][]; byCollection: Record<string, { units: number; claims: number; flagged: number; avgConf: number }>; warnings: [string, number][] }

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

/** Routes of the knowledge layer */
export const kgTo = {
  hub: () => "/knowledge",
  atlas: () => "/knowledge/atlas",
  concept: (id: string) => `/knowledge/concept/${encodeURIComponent(id)}`,
  domain: (slug: string) => `/knowledge/domain/${slug}`,
  catalog: (name: CatalogName, shard?: string) => `/knowledge/${name}${shard ? `/${shard}` : ""}`,
  unit: (kind: KgKind, id: string) => `/knowledge/unit/${kind}/${id}`,
  review: () => "/knowledge/review",
};
