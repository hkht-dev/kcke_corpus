/* Shared, JSX-free helpers of the knowledge panel: normalising and aggregating the parts of a unit, section
   definitions, concept-type colours, source links, the lazy "near the viewport" hook and the remembered prefs. */
import { useEffect, useState, type RefObject } from "react";
import { kgItemId, type KgKind, type KgPart } from "@/lib/kg";
import { fold, to } from "@/lib/refs";

/* ------------------------------------------------------------------ small text helpers */
/** Domain tag -> slug: lowercase, diacritics folded, non-alphanumerics -> "-". */
export const domainSlug = (tag: string) => fold(tag).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
/** "theological_entity" / "PASS_WITH_WARNINGS" -> "Theological entity" / "Pass with warnings" */
export function humanize(s: string | null | undefined): string {
  // closing statuses run two states together: READY_FOR_STAGING_NEEDS_SENIOR_REVIEW -> "Ready for staging, needs senior review"
  const t = (s ?? "").replace(/_(NEEDS|PENDING|REQUIRES|AWAITING)_/g, ", $1 ").replace(/_(STAGING_ONLY)$/, ", $1")
    .replace(/[_\s]+/g, " ").replace(/\s+,/g, ",").trim().toLowerCase();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
}
export const KIND_LABEL: Record<KgKind, string> = { v: "Verse", l: "Talk", t: "Letter", b: "Book chapter" };
/** What a text of each kind is called inside a sentence. */
export const TEXT_NOUN: Record<KgKind, string> = { v: "verse", l: "talk", t: "letter", b: "chapter" };
/** What a part of this kind of source is called. */
export const partNoun = (kind: KgKind) => (kind === "l" ? "Segment" : "Part");

/* ------------------------------------------------------------------ has a concept a page of its own?
   A concept has a page only when the digest holds a record for it, and the extraction's concepts that were recorded once
   have none (by design: docs/KG_PIPELINE.md, contract notes — 43,089 of the 295,587 chips of the unit files on 6 Dec
   2026, each of them the only chip of its id). Linked blindly, every one of them opened "Concept not found" (review
   finding A5a-05). So a chip says what the page knows:
     true   the digest marks the chip as having a record (fourth element 1)      → a link
     false  the digest marks it as recorded once, without a record (0)           → the chip, never a link
     null   the digest does not say (a file written before the mark existed)     → the chip asks first (door.ts) */
export type HasPage = boolean | null;
export const conceptPage = (chip: readonly unknown[]): HasPage => (chip[3] === 1 || chip[3] === true ? true : chip[3] === 0 || chip[3] === false ? false : null);
/** The one sentence about a concept without a page. True by the digest's rule: a record needs two mentions, this entry has
    one — the one in the text the reader is looking at. (The same name may still stand under another entry.) */
export const onceNote = (kind: KgKind) => `recorded once, in this ${TEXT_NOUN[kind]} — no page of its own`;
/** What a look-up that did not lead to a concept page says (false: no page · null: the digest could not be read just now). */
export const doorAnswer = (label: string, kind: KgKind, has: boolean | null) =>
  has === false ? `“${label}” is ${onceNote(kind)}.` : has === null ? `“${label}” could not be looked up just now — please try again.` : "";
export const isKgKind = (s: string | undefined): s is KgKind => s === "v" || s === "l" || s === "t" || s === "b";
/** The file asked for is not there (getJSON throws "404 <address>"), as against a fault that may pass (offline, a server error). */
export const is404 = (e: unknown) => /^404\b/.test(String((e as Error | null)?.message ?? ""));

/** Book code of a prose chapter stem when the books index has not resolved it: the part before "_CH<digits>"
    (POY_CH05 -> POY; TLC_LORD_CHAITANYA_S_MISSION has no chapter number, so its "_CH" must not split it), else the
    part before the first underscore. The Gītā's front matter (BG_INTRO_SP, BG_PREFACE_SP, BG_FOREWORD_DIMOCK) is
    filed under BG_FRONT_MATTER. */
export function bookCodeOf(stem: string): string {
  const i = stem.search(/_CH\d/);
  if (i > 0) return stem.slice(0, i);
  if (/^BG_(INTRO|PREFACE|FOREWORD)/.test(stem)) return "BG_FRONT_MATTER";
  return stem.split("_")[0];
}
/** Link back to the source text of a unit — for talks and book chapters to one of its parts: "#S03" is where segment 3
    of a talk, or passage 3 of a chapter, begins (both pages open there; a chapter's part is chunk_index + 1 of its file). */
export function sourceHref(kind: KgKind, id: string, seg?: number | null, bookCode?: string): string {
  if (kind === "v") return to.verse(id);
  if (kind === "l") return to.lecture(id, seg);
  if (kind === "t") return to.letter(id);
  return `${to.proseChapter(bookCode ?? bookCodeOf(id), id)}${seg ? `#S${String(seg).padStart(2, "0")}` : ""}`;
}

/* ------------------------------------------------------------------ the words of the source (roadmap U2, step 1)
   The digest gives each statement the passage of the stage 3 text it rests on (KgPart.ps, indexed by the item's `p`):
   the words exactly as the text has them, found by program — a cut is marked "…" there, and nothing is added here. */
export interface Passage {
  where: string;          // verse "t" / "p3" / "s" / "v" · letter "b2" / "ps" · talk "T012" or "" · chapter "c"
  words: string;
  speaker?: string;       // a talk only, and only when the words are NOT Śrīla Prabhupāda's ("Guest (2)"; "?" = not recorded)
}
/** The passage `i` of a part's list, or nothing when the index or the entry is not usable (an older file has no list). */
export function passageAt(ps: unknown, i: unknown): Passage | undefined {
  if (!Array.isArray(ps) || typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= ps.length) return undefined;
  const x: unknown = ps[i];
  if (!Array.isArray(x) || typeof x[0] !== "string" || typeof x[1] !== "string" || !x[1].trim()) return undefined;
  const speaker = typeof x[2] === "string" ? x[2].trim() : "";
  return { where: x[0], words: x[1].trim(), speaker: speaker || undefined };
}
/** Where in its part a passage stands, in words ("purport, paragraph 2", "turn 12", "postscript"); "" when not known. */
export function passagePlace(kind: KgKind, where: string): string {
  let m: RegExpMatchArray | null;
  if (kind === "v") {
    if (where === "t") return "translation";
    if ((m = where.match(/^p(\d+)$/))) return `purport, paragraph ${Number(m[1])}`;
    if (where === "s") return "word for word";
    if (where === "v") return "verse text";
  } else if (kind === "t") {
    if ((m = where.match(/^b(\d+)$/))) return `paragraph ${Number(m[1])}`;
    if (where === "ps") return "postscript";
  } else if (kind === "l") {
    if ((m = where.match(/^T(\d+)$/))) return `turn ${Number(m[1])}`;
    if (where === "") return "before its first marked turn";
  }
  return "";
}
/** Where the reader finds a passage: a purport paragraph (#p2 — the verse page opens there and marks it), a talk's
    segment, a chapter's passage, a letter. */
export function passageHref(kind: KgKind, id: string, seg: number | null, where: string, bookCode?: string, words?: string): string {
  return passageOn(kind, sourceHref(kind, id, seg, bookCode), where, words);
}
/** The same from the text's own address (`href`: a talk or chapter link with its "#S07", when the part is known): a
    purport paragraph → "#p2", a letter's paragraph → "#b3", a talk segment or chapter passage → "?mark=" with the first
    words of the passage (the talk and chapter readers look for them there and mark them, A10b-36). */
export function passageOn(kind: KgKind, href: string, where: string, words?: string): string {
  const m = kind === "v" ? where.match(/^p(\d+)$/) : null;
  if (m && Number(m[1]) > 0) return `${href.split("#")[0]}#p${Number(m[1])}`;
  if (kind === "t" && /^(?:b[1-9]\d*|ps)$/.test(where)) return `${href.split("#")[0]}#${where}`;   // the letter page marks the file's paragraph / postscript (letters-people)
  return (kind === "l" || kind === "b") && words ? withMark(href, words) : href;
}
/** `href` with "?mark=<the first words>" before its "#S07" — only where it names a segment or passage. */
export function withMark(href: string, words: string): string {
  const at = href.indexOf("#");
  if (at < 0 || !/^#S\d+$/i.test(href.slice(at)) || href.slice(0, at).includes("?")) return href;
  let w = words.split("…")[0].replace(/\s+/g, " ").trim();
  if (w.length > 120) w = w.slice(0, 120).replace(/\s+\S*$/, "");
  w = w.replace(/[\s.,;:!?'"“”‘’(\[-]+$/, "");
  return w.length >= 12 ? `${href.slice(0, at)}?mark=${encodeURIComponent(w)}${href.slice(at)}` : href;
}
/** An item's own authority code (KgTrace.tier: set only where it differs from its text's) in words. his: still words
    of Śrīla Prabhupāda's text (a verse of scripture he quotes); otherwise the item rests on somebody else's words. */
export function tierNote(code: string): { short: string; long: string; his: boolean } {
  const k = code.replace(/\d+$/, "");
  const of: Record<string, [string, string, boolean]> = {
    S: ["Scripture quoted", "rests on a verse of scripture quoted in the text", true],
    D: ["A disciple’s words", "rests on the words of a disciple — not Śrīla Prabhupāda’s", false],
    G: ["A guest’s words", "rests on the words of a guest — not Śrīla Prabhupāda’s", false],
    A: ["A scholar’s words", "rests on the words of a scholar — not Śrīla Prabhupāda’s", false],
    M: ["A modern writer’s words", "rests on the words of a modern writer — not Śrīla Prabhupāda’s", false],
  };
  const [short, long, his] = of[k] ?? [`Authority ${code}`, "an authority code of its own, different from its text’s", !/^(?:A|D|G|M|CULT)\d/.test(code)];
  return { short, long: `Authority ${code}: ${long}`, his };
}
/** Stable in-page anchor for a question (same text -> same anchor in every view). */
export function qAnchor(t: string): string {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0;
  return `q-${h.toString(36)}`;
}

/* ------------------------------------------------------------------ concept types -> families (colour + shape)
   ONE encoding for every knowledge screen (galaxy, concept map, chips, legends):
   · hue = the broad group. Only three hues are used, because in a scatter every pair of marks can sit side by
     side and chart-1/2/3 are the only tokens that stay pairwise distinguishable for normal and colour-deficient
     vision in the dark, light and sepia themes (checked with the palette validator; any four of chart-1…8 collapse).
       chart-2  beings and the divine      person · theological entity
       chart-1  ideas and realities        concept · Sanskrit term · ontological entity
       chart-3  practice and experience    practice / process · state
       neutral  (--muted)                  place · everything else
   · shape = the kind within the group (circle, diamond, triangle, square), so identity never rests on hue alone.
   A family always wears the same hue and shape; filters never repaint the survivors. */
export type MarkShape = "circle" | "diamond" | "triangle" | "square";
export interface ConceptFamily { key: string; label: string; plural: string; shape: MarkShape; css: string; dot: string; text: string; chip: string }
const BEING = { css: "var(--chart-2)", dot: "bg-chart-2", text: "text-chart-2", chip: "border-chart-2/45 bg-chart-2/10 hover:bg-chart-2/20" };
const IDEA = { css: "var(--chart-1)", dot: "bg-chart-1", text: "text-chart-1", chip: "border-chart-1/45 bg-chart-1/10 hover:bg-chart-1/20" };
const PRACTICE = { css: "var(--chart-3)", dot: "bg-chart-3", text: "text-chart-3", chip: "border-chart-3/45 bg-chart-3/10 hover:bg-chart-3/20" };
const NEUTRAL = { css: "var(--muted)", dot: "bg-muted", text: "text-muted", chip: "border-line-strong bg-surface hover:bg-raised" };
export const FAMILIES: ConceptFamily[] = [
  { key: "person", label: "Person", plural: "People", shape: "circle", ...BEING },
  { key: "theological", label: "Theological entity", plural: "Theological entities", shape: "diamond", ...BEING },
  { key: "concept", label: "Concept", plural: "Concepts", shape: "circle", ...IDEA },
  { key: "sanskrit", label: "Sanskrit term", plural: "Sanskrit terms", shape: "diamond", ...IDEA },
  { key: "ontological", label: "Ontological entity", plural: "Ontological entities", shape: "triangle", ...IDEA },
  { key: "practice", label: "Practice / process", plural: "Practices & processes", shape: "circle", ...PRACTICE },
  { key: "state", label: "State", plural: "States", shape: "diamond", ...PRACTICE },
  { key: "place", label: "Place", plural: "Places", shape: "square", ...NEUTRAL },
  { key: "other", label: "Other", plural: "Other kinds", shape: "circle", ...NEUTRAL },
];
const FAMILY_BY_KEY = new Map(FAMILIES.map((f) => [f.key, f]));
const TYPE_FAMILY: Record<string, string> = {
  person: "person", theological_entity: "theological",
  domain_concept: "concept", concept: "concept",
  practice: "practice", process: "practice", process_chain: "practice", instruction_concept: "practice",
  state: "state", place: "place", ontological_entity: "ontological", sanskrit_concept: "sanskrit",
};
export const conceptFamily = (type: string | null | undefined): ConceptFamily => FAMILY_BY_KEY.get(TYPE_FAMILY[(type ?? "").toLowerCase()] ?? "other")!;
/** Families present in a list of concepts, in the fixed order, with counts. */
export function familiesOf(concepts: { type: string }[]): { fam: ConceptFamily; n: number }[] {
  const n = new Map<string, number>();
  for (const c of concepts) { const k = conceptFamily(c.type).key; n.set(k, (n.get(k) ?? 0) + 1); }
  return FAMILIES.filter((f) => n.has(f.key)).map((fam) => ({ fam, n: n.get(fam.key)! }));
}
/** SVG path of a mark of the given shape centred on (0,0); every shape covers the same area as a circle of radius r. */
export function markPath(shape: MarkShape, r: number): string {
  if (shape === "diamond") { const d = r * 1.2533; return `M0,${-d}L${d},0L0,${d}L${-d},0Z`; }
  if (shape === "square") { const h = r * 0.8862; return `M${-h},${-h}H${h}V${h}H${-h}Z`; }
  if (shape === "triangle") { const R = r * 1.5551, x = R * 0.866, y = R * 0.5; return `M0,${-R}L${x},${y}L${-x},${y}Z`; }
  return `M${-r},0A${r},${r} 0 1,0 ${r},0A${r},${r} 0 1,0 ${-r},0Z`;
}

/* ------------------------------------------------------------------ view model */
/** seg: the part it comes from · at: the passage it rests on · uid: its full stage 4 id (a stable anchor) */
type WithSeg<T> = T & { seg: number | null; at?: Passage; uid?: string };
export interface ConceptRow { id: string; label: string; type: string; n: number; page: HasPage }   // n: parts it occurs in; page: see conceptPage
export interface KgView {
  nParts: number;
  /** per section: the items of the extraction these notes leave out (KgPart.more, summed over the parts); absent: none
      left out, or a digest written before it said so */
  left: Partial<Record<SectionKey, number>>;
  tags: { tag: string; n: number }[];
  summary: { t: string; seg: number | null; lead: boolean }[];   // lead: first summary of its part
  concepts: ConceptRow[];
  claims: WithSeg<KgPart["claims"][number]>[];
  instr: WithSeg<KgPart["instr"][number]>[];
  /** cut: steps of the process left out — 0 none, null not known (a digest written before it said so) */
  chains: WithSeg<KgPart["chains"][number] & { cut: number | null }>[];
  analogies: WithSeg<KgPart["analogies"][number]>[];
  refuted: WithSeg<KgPart["refuted"][number]>[];
  stories: WithSeg<KgPart["stories"][number]>[];
  cites: WithSeg<KgPart["cites"][number]>[];
  questions: { t: string; seg: number | null }[];
  flags: string[];
  status: { s: string; n: number }[];
}
const arr = <T,>(x: T[] | null | undefined): T[] => (Array.isArray(x) ? x : []);
const strs = (x: unknown): string[] => arr(x as unknown[]).filter((s): s is string => typeof s === "string" && s.trim() !== "");

/** Parts as the UI wants them: every list present; parts of a multi-part unit always carry a number. */
export function normaliseParts(parts: KgPart[] | null | undefined): KgPart[] {
  const list = arr(parts).filter((p) => p && typeof p === "object");
  return list.map((p, i) => ({ ...p, seg: typeof p.seg === "number" ? p.seg : list.length > 1 ? i + 1 : null }));
}

/** The list of a part behind each section (KgPart.more counts per list). */
const LIST_OF: Record<SectionKey, string> = {
  brief: "summary", points: "claims", concepts: "concepts", questions: "questions", analogies: "analogies",
  steps: "chains", views: "refuted", stories: "stories", instr: "instr", cites: "cites",
};
/** Sections whose rows are merged when several parts are shown together: there the number left out is not exact. */
export const MERGED: ReadonlySet<SectionKey> = new Set<SectionKey>(["brief", "concepts", "questions", "cites"]);

/** Merge one or more parts into a single view (concepts and questions de-duplicated, everything else in source order). */
export function buildView(parts: KgPart[]): KgView {
  const v: KgView = { nParts: parts.length, left: {}, tags: [], summary: [], concepts: [], claims: [], instr: [], chains: [], analogies: [], refuted: [], stories: [], cites: [], questions: [], flags: [], status: [] };
  const tags = new Map<string, number>(), concepts = new Map<string, ConceptRow>(), status = new Map<string, number>();
  const seenQ = new Set<string>(), seenCite = new Set<string>(), flags = new Set<string>();
  for (const p of parts) {
    const seg = p.seg ?? null;
    // a digest of 6 Dec 2026 or later says what it leaves out (`more`) and where each item rests (`ps`, `idp`)
    const fresh = (!!p.more && typeof p.more === "object") || Array.isArray(p.ps) || typeof p.idp === "string";
    const more = (p.more && typeof p.more === "object" ? p.more : {}) as Record<string, unknown>;
    for (const [k, list] of Object.entries(LIST_OF) as [SectionKey, string][]) {
      const n = more[list];
      if (typeof n === "number" && Number.isFinite(n) && n > 0) v.left[k] = (v.left[k] ?? 0) + Math.round(n);
    }
    const trace = (x: { p?: unknown; id?: unknown }) => ({
      at: passageAt(p.ps, x.p),
      uid: typeof x.id === "string" && x.id ? kgItemId(p, { id: x.id }) : undefined,
    });
    for (const t of strs(p.tags)) tags.set(t, (tags.get(t) ?? 0) + 1);
    strs(p.summary).forEach((t, i) => v.summary.push({ t, seg, lead: i === 0 }));
    const here = new Set<string>();
    for (const c of arr(p.concepts)) {
      if (!Array.isArray(c) || !c[0] || here.has(c[0])) continue;
      here.add(c[0]);
      const row = concepts.get(c[0]);
      if (row) { row.n++; row.page ??= conceptPage(c); }
      else concepts.set(c[0], { id: c[0], label: c[1] || c[0].replace(/^[A-Za-z]+_/, ""), type: c[2] || "other", n: 1, page: conceptPage(c) });
    }
    for (const c of arr(p.claims)) if (c?.t) v.claims.push({ ...c, seg, ...trace(c) });
    for (const c of arr(p.instr)) if (c?.t) v.instr.push({ ...c, dom: strs(c.dom), seg, ...trace(c) });
    for (const c of arr(p.chains)) {
      if (!c || !(c.title || arr(c.steps).length)) continue;
      const cut = typeof c.more === "number" && c.more > 0 ? Math.round(c.more) : fresh ? 0 : null;
      v.chains.push({ ...c, steps: strs(c.steps), cut, seg, ...trace(c) });
    }
    for (const c of arr(p.analogies)) if (c && (c.title || c.text)) v.analogies.push({ ...c, seg, ...trace(c) });
    for (const c of arr(p.refuted)) if (c && (c.label || c.text)) v.refuted.push({ ...c, seg, ...trace(c) });
    for (const c of arr(p.stories)) if (c && (c.title || c.text)) v.stories.push({ ...c, who: strs(c.who), where: strs(c.where), seg, ...trace(c) });
    for (const c of arr(p.cites)) {
      if (!c || !(c.ref || c.id)) continue;
      const k = `${c.id ?? fold(c.ref ?? "")}|${fold(c.quote ?? "").slice(0, 80)}`;
      if (seenCite.has(k)) continue;
      seenCite.add(k); v.cites.push({ ...c, seg });
    }
    for (const q of strs(p.questions)) {
      if (!/\s/.test(q.trim())) continue;   // an identifier where the wording should be ("760502_RC1_FIJI_S02_Q_001"): not a question
      const k = fold(q).trim(); if (!seenQ.has(k)) { seenQ.add(k); v.questions.push({ t: q, seg }); }
    }
    for (const f of strs(p.flags)) flags.add(f);
    if (p.status) status.set(p.status, (status.get(p.status) ?? 0) + 1);
  }
  v.tags = [...tags].map(([tag, n]) => ({ tag, n })).sort((a, b) => b.n - a.n);
  v.concepts = [...concepts.values()].sort((a, b) => b.n - a.n);   // stable: ties keep order of first appearance
  v.flags = [...flags];
  v.status = [...status].map(([s, n]) => ({ s, n })).sort((a, b) => b.n - a.n);
  return v;
}

/* ------------------------------------------------------------------ in-page anchors of the full view */
/** The lists of a part whose items carry their stage 4 id as anchor. */
export type ItemList = "claims" | "instr" | "chains" | "analogies" | "refuted" | "stories";
export interface PartAnchors { q: (string | undefined)[]; items: Record<ItemList, (string | undefined)[]> }
/** The anchors of a page of several parts, decided once for the whole page in reading order: a question's anchor (the
    hash of its wording) and an item's stage 4 id go to their first occurrence only, so that no id stands twice — the
    same question can be answered in two segments (request A9b-22 of kg-catalogs), and the extraction repeats an item id
    in 107 of the 30,957 texts (kg-generator's build of 6 Dec 2026). Decided here, not while drawing: a set filled while
    drawing would find every anchor taken at the next draw. Links to a repeated question lead to its first occurrence. */
export function pageAnchors(views: KgView[]): PartAnchors[] {
  const taken = new Set<string>();
  const take = (a: string | undefined) => { if (!a || taken.has(a)) return undefined; taken.add(a); return a; };
  return views.map((v) => ({
    q: v.questions.map((x) => take(qAnchor(x.t))),
    // in the order the page draws the sections (SECTIONS)
    items: {
      claims: v.claims.map((x) => take(x.uid)), analogies: v.analogies.map((x) => take(x.uid)), chains: v.chains.map((x) => take(x.uid)),
      refuted: v.refuted.map((x) => take(x.uid)), stories: v.stories.map((x) => take(x.uid)), instr: v.instr.map((x) => take(x.uid)),
    },
  }));
}

/* ------------------------------------------------------------------ sections */
export const SECTIONS = [
  { key: "brief", label: "In brief", one: "In brief", short: "In brief" },
  { key: "points", label: "Key points", one: "Key point", short: "Key points" },
  { key: "concepts", label: "Concepts", one: "Concept", short: "Concepts" },
  { key: "questions", label: "Questions answered", one: "Question answered", short: "Questions" },
  { key: "analogies", label: "Analogies", one: "Analogy", short: "Analogies" },
  { key: "steps", label: "Processes", one: "Process", short: "Processes" },
  { key: "views", label: "Views answered", one: "View answered", short: "Views answered" },
  { key: "stories", label: "Stories", one: "Story", short: "Stories" },
  { key: "instr", label: "Instructions", one: "Instruction", short: "Instructions" },
  { key: "cites", label: "Scriptures cited", one: "Scripture cited", short: "Scriptures" },
] as const;
export type SectionKey = (typeof SECTIONS)[number]["key"];
const SECTION_KEYS = SECTIONS.map((s) => s.key) as readonly string[];

export function sectionCount(v: KgView, k: SectionKey): number {
  switch (k) {
    case "brief": return v.summary.length + v.tags.length;
    case "points": return v.claims.length;
    case "concepts": return v.concepts.length;
    case "questions": return v.questions.length;
    case "analogies": return v.analogies.length;
    case "steps": return v.chains.length;
    case "views": return v.refuted.length;
    case "stories": return v.stories.length;
    case "instr": return v.instr.length;
    case "cites": return v.cites.length;
  }
}
export const isEmptyView = (v: KgView) => SECTIONS.every((s) => sectionCount(v, s.key) === 0);

/** The inviting one-liner of the summary bar: "9 concepts", "6 key points", "2 analogies", "8 questions answered". */
export function headline(v: KgView): string[] {
  const out: string[] = [];
  const add = (n: number, one: string, many: string) => { if (n > 0) out.push(`${n.toLocaleString("en-US")} ${n === 1 ? one : many}`); };
  // the digest keeps the most central concepts of each part (at most 14), so this is a selection: the knowledge file holds
  // them all, and the marker under the text counts the file's ("21 concepts" for Bg. 2.13, where these notes keep 7)
  add(v.concepts.length, "main concept", "main concepts");
  add(v.claims.length, "key point", "key points");
  add(v.analogies.length, "analogy", "analogies");
  add(v.questions.length, "question answered", "questions answered");
  if (out.length < 2) {
    add(v.chains.length, "process", "processes");
    add(v.instr.length, "instruction", "instructions");
    add(v.stories.length, "story", "stories");
    add(v.cites.length, "scripture cited", "scriptures cited");
  }
  return out;
}

/* ------------------------------------------------------------------ remembered state (localStorage) */
const LS_KEY = "vani-kg-panel";
export interface PanelPrefs { open: boolean; tab: SectionKey }
export function readPrefs(): PanelPrefs {
  try {
    const j = JSON.parse(localStorage.getItem(LS_KEY) ?? "null") as Partial<PanelPrefs> | null;
    return { open: j?.open === true, tab: typeof j?.tab === "string" && SECTION_KEYS.includes(j.tab) ? j.tab : "brief" };
  } catch { return { open: false, tab: "brief" }; }
}
export function writePrefs(patch: Partial<PanelPrefs>) {
  try { localStorage.setItem(LS_KEY, JSON.stringify({ ...readPrefs(), ...patch })); } catch { /* storage unavailable: just don't remember */ }
}

/* ------------------------------------------------------------------ lazy trigger */
/** True once the element has come within `margin` of the viewport (and stayed there for `dwell` ms). Never resets. */
export function useNear(ref: RefObject<Element | null>, margin = "240px", dwell = 0): boolean {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near) return;
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setNear(true); return; }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver((entries) => {
      const hit = entries.some((e) => e.isIntersecting);
      if (!hit) { if (timer) { clearTimeout(timer); timer = undefined; } return; }
      if (dwell > 0) timer ??= setTimeout(() => setNear(true), dwell);
      else setNear(true);
    }, { rootMargin: margin });
    io.observe(el);
    return () => { io.disconnect(); if (timer) clearTimeout(timer); };
  }, [ref, near, margin, dwell]);
  return near;
}
