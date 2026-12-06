import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJSON, indexUrl } from "@/lib/data";
import { to, xrefShard } from "@/lib/refs";
import type { Days, LectureStub, LetterStub } from "@/lib/types";

/* ---------- shapes written by scripts/build_graph.py (documented at the top of that script) ---------- */
/** [otherVerseId, score, sharedCount] — best first, at most 12 */
export type RelatedRow = [string, number, number];
export type RelatedShard = Record<string, RelatedRow[]>;
export interface NetNode { id: string; name: string; letters: number; talks: number; first: string | null; last: string | null }
export interface NetLink { s: string; t: string; w: number; years: Record<string, number> }
/** `letterLinks` (index-b's A2b-33, written by scripts/build_graph.py from release 16): two people tied when they are
 *  recipients of the same letter, in at least two letters. The page counts them again from letters.json (letterNet). */
export interface PeopleNet { nodes: NetNode[]; links: NetLink[]; letterLinks?: NetLink[] }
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
export const usePeopleNet = (enabled = true) => useIdx<PeopleNet>("network/people.json", enabled);
export const useCorrespondence = () => useIdx<CorrRow[]>("network/correspondence.json");
export const usePersonPlace = (enabled = true) => useIdx<PersonPlace>("network/person-place.json", enabled);
/** Same cache entries as useLectures()/useLetters() in @/lib/data, but only fetched when `enabled`. */
export const useLecturesWhen = (enabled: boolean) => useIdx<LectureStub[]>("lectures.json", enabled);
export const useLettersWhen = (enabled: boolean) => useIdx<LetterStub[]>("letters.json", enabled);
export const useDaysWhen = (enabled: boolean) => useIdx<Days>("days.json", enabled);

/* ---------- the people network, each recording counted once ----------
   network/people.json is built per transcript file, and some recordings are kept in two files (LectureStub.dupOf).
   Here the files of one recording are merged (a speaker named in either file counts), ties are counted again by the
   generator's own rule (scripts/build_graph.py: two people are tied when they speak in at least two talks), and a person
   stays in the network with at least three items, as the generator requires. With no duplicate files the result is the
   generated file, link for link. */
export const NODE_MIN_ITEMS = 3, LINK_MIN_W = 2;      // exported: a person's page offers "See in the network" by the same rule
/** The files of one recording as one: the speakers named in either file (only `known` ones when given), the year of the
 *  first file — of the second when the first has none — and the file the recording is shown under (the first). */
function recordingsOf(lectures: LectureStub[], known?: Set<string>) {
  const recs = new Map<string, { sp: Set<string>; y: string | null; file: LectureStub }>();
  for (const l of lectures) {
    const key = l.dupOf ?? l.id;
    let r = recs.get(key); if (!r) recs.set(key, (r = { sp: new Set(), y: null, file: l }));
    if (!l.dupOf) r.file = l;
    for (const s of l.sp ?? []) if (!known || known.has(s)) r.sp.add(s);
    const d = l.d ?? l.dp ?? null;
    if (d && (!l.dupOf || !r.y)) r.y = d.slice(0, 4);
  }
  return recs;
}
/** The talks behind a tie: the recordings in which both people speak, each once (under its first file), oldest first.
 *  Counted exactly as the ties of `recordingNet` are, so the list is as long as the tie is heavy. */
export function sharedTalks(lectures: LectureStub[], a: string, b: string): { talk: LectureStub; year: number | null }[] {
  const out: { talk: LectureStub; year: number | null }[] = [];
  for (const r of recordingsOf(lectures).values()) if (r.sp.has(a) && r.sp.has(b)) out.push({ talk: r.file, year: r.y ? Number(r.y) : null });
  const when = (l: LectureStub) => l.d ?? l.dp ?? "9999";
  return out.sort((x, y) => (when(x.talk) < when(y.talk) ? -1 : when(x.talk) > when(y.talk) ? 1 : x.talk.id < y.talk.id ? -1 : 1));
}
/* ---------- "written to together": the second kind of tie (A2b-33) ----------
   Two people are tied when one letter is addressed to both (LetterStub.toSlugs, else toSlug alone), in at least two
   letters (LINK_MIN_W, the talks' rule); `years` counts those letters per year, an undated letter is in `w` only. A letter
   is one record: nothing to fold. Counted here from letters.json so that a tie is exactly as heavy as the list of letters
   the panel shows for it (sharedLetters); the generated `letterLinks` stands in only if letters.json cannot be had. */
const recipientsOf = (l: LetterStub) => [...new Set(l.toSlugs?.length ? l.toSlugs : [l.toSlug])];
export function letterNet(letters: LetterStub[], kept: Set<string>): NetLink[] {
  const pairs = new Map<string, NetLink>();
  for (const l of letters) {
    const to = recipientsOf(l).filter((s) => kept.has(s)).sort();
    if (to.length < 2) continue;
    const y = (l.d ?? l.dp ?? "").slice(0, 4) || null;
    for (let i = 0; i < to.length; i++) for (let j = i + 1; j < to.length; j++) {
      const key = `${to[i]}|${to[j]}`;
      let p = pairs.get(key); if (!p) pairs.set(key, (p = { s: to[i], t: to[j], w: 0, years: {} }));
      p.w++; if (y) p.years[y] = (p.years[y] ?? 0) + 1;
    }
  }
  return [...pairs.values()].filter((l) => l.w >= LINK_MIN_W).sort((a, b) => b.w - a.w || (a.s < b.s ? -1 : a.s > b.s ? 1 : a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
}
/** The letters behind a "written to together" tie: every letter addressed to both, oldest first (undated ones last). */
export function sharedLetters(letters: LetterStub[], a: string, b: string): { letter: LetterStub; year: number | null }[] {
  const out: { letter: LetterStub; year: number | null }[] = [];
  for (const l of letters) { const to = recipientsOf(l); if (to.includes(a) && to.includes(b)) { const y = (l.d ?? l.dp ?? "").slice(0, 4); out.push({ letter: l, year: y ? Number(y) : null }); } }
  const when = (l: LetterStub) => l.d ?? l.dp ?? "9999";
  return out.sort((x, y) => (when(x.letter) < when(y.letter) ? -1 : when(x.letter) > when(y.letter) ? 1 : x.letter.id < y.letter.id ? -1 : 1));
}

export function recordingNet(net: PeopleNet, lectures: LectureStub[]): PeopleNet {
  const known = new Set(net.nodes.map((n) => n.id));
  const recs = recordingsOf(lectures, known);
  const talks = new Map<string, number>();
  for (const r of recs.values()) for (const s of r.sp) talks.set(s, (talks.get(s) ?? 0) + 1);
  const nodes = net.nodes.map((n) => ({ ...n, talks: talks.get(n.id) ?? n.talks })).filter((n) => n.letters + n.talks >= NODE_MIN_ITEMS);
  const kept = new Set(nodes.map((n) => n.id));
  const pairs = new Map<string, NetLink>();
  for (const r of recs.values()) {
    const sp = [...r.sp].filter((s) => kept.has(s)).sort();
    for (let i = 0; i < sp.length; i++) for (let j = i + 1; j < sp.length; j++) {
      const key = `${sp[i]}|${sp[j]}`;
      let p = pairs.get(key); if (!p) pairs.set(key, (p = { s: sp[i], t: sp[j], w: 0, years: {} }));
      p.w++; if (r.y) p.years[r.y] = (p.years[r.y] ?? 0) + 1;
    }
  }
  const links = [...pairs.values()].filter((l) => l.w >= LINK_MIN_W).sort((a, b) => b.w - a.w || (a.s < b.s ? -1 : a.s > b.s ? 1 : a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
  return { nodes, links, letterLinks: net.letterLinks?.filter((l) => kept.has(l.s) && kept.has(l.t)) };
}
/** The people network with every recording counted once. `perFile` is true only when the list of talks could not be
 *  loaded and the generated file (counted per transcript file) is shown as it is. */
export function useRecordingNet(enabled = true) {
  const net = usePeopleNet(enabled);
  const lec = useLecturesWhen(enabled);
  const data = useMemo(() => (!net.data ? undefined : lec.data ? recordingNet(net.data, lec.data) : lec.isError ? net.data : undefined), [net.data, lec.data, lec.isError]);
  return { data, isLoading: !data && !net.error, error: net.error, perFile: !!data && !lec.data };
}

/* ---------- the universal constellation ---------- */
export const KINDS = ["verse", "person", "place", "talk", "letter"] as const;
export type Kind = (typeof KINDS)[number];
export const isKind = (k: string | undefined): k is Kind => !!k && (KINDS as readonly string[]).includes(k);
/** Route builders for the constellation and the people network: typed fronts for `to.constellation` / `to.network` in @/lib/refs. */
export const toConstellation = (kind?: Kind, id?: string) => to.constellation(kind, id);
export const toPeopleNetwork = () => to.network();

export type NodeKind = Kind | "chapter";
export type Shape = "circle" | "square" | "diamond" | "hex" | "triangle";
/** Colour (CSS custom property, so it follows the theme) + shape per kind: identity is never colour alone. */
export const KIND_STYLE: Record<NodeKind, { color: string; shape: Shape; hollow?: boolean; label: string; plural: string }> = {
  verse: { color: "--c-verses", shape: "circle", label: "Verse", plural: "Verses" },
  talk: { color: "--c-lectures", shape: "square", label: "Talk", plural: "Talks" },
  letter: { color: "--c-letters", shape: "diamond", label: "Letter", plural: "Letters" },
  chapter: { color: "--c-books", shape: "hex", label: "Book chapter", plural: "Book chapters" },
  person: { color: "--muted", shape: "triangle", label: "Person", plural: "People" },   // people are not a collection: neutral
  place: { color: "--ink", shape: "circle", hollow: true, label: "Place", plural: "Places" },
};

export const yearOf = (d: string | null | undefined) => (d ? Number(d.slice(0, 4)) : null);
/** "tamala-krsna" -> "Tamala Krsna" (only used when no index gives the display name) */
export const prettySlug = (s: string) => s.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
export const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
