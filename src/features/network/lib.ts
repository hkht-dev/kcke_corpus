import { useQuery } from "@tanstack/react-query";
import { getJSON, indexUrl } from "@/lib/data";
import { xrefShard } from "@/lib/refs";
import type { Days, LectureStub, LetterStub } from "@/lib/types";

/* ---------- shapes written by scripts/build_graph.py (documented at the top of that script) ---------- */
/** [otherVerseId, score, sharedCount] — best first, at most 12 */
export type RelatedRow = [string, number, number];
export type RelatedShard = Record<string, RelatedRow[]>;
export interface NetNode { id: string; name: string; letters: number; talks: number; first: string | null; last: string | null }
export interface NetLink { s: string; t: string; w: number; years: Record<string, number> }
export interface PeopleNet { nodes: NetNode[]; links: NetLink[] }
export interface CorrRow {
  slug: string; name: string; total: number; first: string | null; last: string | null; undated: number;
  byYear: Record<string, number>; places: [string, number][];
}
/** [slug, letters, talks] */
export type PPRow = [string, number, number];
export interface PersonPlace { names: Record<string, string>; people: Record<string, PPRow[]>; places: Record<string, PPRow[]> }

const useIdx = <R,>(p: string | null, enabled = true) =>
  useQuery({ queryKey: ["index", p], queryFn: () => getJSON<R>(indexUrl(p!)), enabled: !!p && enabled, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });

export const useRelatedShard = (verseId?: string) => useIdx<RelatedShard>(verseId ? `related/${xrefShard(verseId)}.json` : null);
/** Verses most often quoted together with `verseId` (empty array when none; undefined while loading). */
export function useRelated(verseId?: string) {
  const q = useRelatedShard(verseId);
  return { ...q, data: q.data && verseId ? (q.data[verseId] ?? []) : undefined };
}
export const usePeopleNet = () => useIdx<PeopleNet>("network/people.json");
export const useCorrespondence = () => useIdx<CorrRow[]>("network/correspondence.json");
export const usePersonPlace = (enabled = true) => useIdx<PersonPlace>("network/person-place.json", enabled);
/** Same cache entries as useLectures()/useLetters() in @/lib/data, but only fetched when `enabled`. */
export const useLecturesWhen = (enabled: boolean) => useIdx<LectureStub[]>("lectures.json", enabled);
export const useLettersWhen = (enabled: boolean) => useIdx<LetterStub[]>("letters.json", enabled);
export const useDaysWhen = (enabled: boolean) => useIdx<Days>("days.json", enabled);

/* ---------- the universal constellation ---------- */
export const KINDS = ["verse", "person", "place", "talk", "letter"] as const;
export type Kind = (typeof KINDS)[number];
export const isKind = (k: string | undefined): k is Kind => !!k && (KINDS as readonly string[]).includes(k);
/** Route builder for the constellation (kept here: `to.*` in @/lib/refs has no entry for it). */
export const toConstellation = (kind?: Kind, id?: string) => (kind && id ? `/constellation/${kind}/${encodeURIComponent(id)}` : "/constellation");
export const toPeopleNetwork = () => "/people/network";

export type NodeKind = Kind | "chapter";
export type Shape = "circle" | "square" | "diamond" | "hex" | "triangle";
/** Colour (CSS custom property, so it follows the theme) + shape per kind: identity is never colour alone. */
export const KIND_STYLE: Record<NodeKind, { color: string; shape: Shape; hollow?: boolean; label: string; plural: string }> = {
  verse: { color: "--c-verses", shape: "circle", label: "Verse", plural: "Verses" },
  talk: { color: "--c-lectures", shape: "square", label: "Talk", plural: "Talks" },
  letter: { color: "--c-letters", shape: "diamond", label: "Letter", plural: "Letters" },
  chapter: { color: "--c-books", shape: "hex", label: "Book chapter", plural: "Book chapters" },
  person: { color: "--c-convo", shape: "triangle", label: "Person", plural: "People" },
  place: { color: "--ink", shape: "circle", hollow: true, label: "Place", plural: "Places" },
};

export const yearOf = (d: string | null | undefined) => (d ? Number(d.slice(0, 4)) : null);
/** "tamala-krsna" -> "Tamala Krsna" (only used when no index gives the display name) */
export const prettySlug = (s: string) => s.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
export const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
