/**
 * Ask — the answer is his own words. A question is matched against the passages of Śrīla Prabhupāda's books, talks and
 * letters by the site's meaning engine (src/features/sem/engine.ts: four fifths the question's words and words of the
 * same root, rarer words counting more; one fifth related words), and what is shown is passages, word for word, each
 * with its place. Nothing is composed, summed up or taken from the knowledge layer.
 *
 * Only his own words are offered:
 *   · a verse or a prose chapter only when its file carries his authorship (authority code P0…): the verses of the
 *     Bhāgavatam completed after him by his disciples (D1) and the foreword by another scholar (A1) are left out;
 *   · a prose chapter that the book itself shows was written by somebody else (a foreword by the publishers, a reprinted
 *     article — `by` in the generated books.json, from the reviewed list scripts/overrides/authorship.json; finding
 *     A10e-01) is left out;
 *   · of a talk, only the words under his own speaker mark in the transcript, read as the talk page reads them
 *     (parseTalk, src/features/lectures/lib.ts): questions, other speakers, words with no mark, and the bracketed
 *     translations a transcriber added are left out (findings A12-05, A2a-13);
 *   · of the three books that are conversations (The Science of Self-Realization, Perfect Questions, Perfect Answers,
 *     Life Comes From Life), only what stands under his name; and in every prose book, a paragraph that speaks of him
 *     in the third person ("Śrīla Prabhupāda is accompanied by …", "His Divine Grace A.C. Bhaktivedanta Swami
 *     Prabhupāda …": the editors' introductions) is left out (hisProse);
 *   · of the letters, those his secretaries wrote and he approved ("Your servant, Brahmānanda Swami, Personal
 *     Secretary · Approved: ACBS"), the one letter written TO him, and a paragraph or postscript that reports him in the
 *     third person ("Srila Prabhupada has requested me …") are left out (hisLetter). The source files carry his code on
 *     all of these; a rule that leaves out a few of his own paragraphs too (where he speaks of his spiritual master as
 *     "Srila Prabhupada") errs on the safe side.
 *
 * A passage is shown only when it holds at least half of the question's weight (the meaning search's own floor,
 * COVER_FLOOR) — counted in the words shown as his, not in the whole segment of a talk.
 */
import { parseTalk, type Turn } from "@/features/lectures/lib";
import { withMark } from "@/features/sem/arrive";
import { arrange, cardKey, closestSentences, type Excerpt, type SemKind } from "@/features/sem/core";
import { COVER_FLOOR, describe, loadSearch, search, textOf, type SearchCore, type SearchResult, type UnitInfo } from "@/features/sem/engine";
import { words } from "@/features/sem/tokenize";
import { unwiki } from "@/lib/refs";
import type { RawLecture, RawLetter, RawProse, RawVerse } from "@/lib/types";
import { hisLetter, hisProse } from "./his";
import { prepare, type Prepared } from "./question";

export type GroupId = "books" | "talks" | "letters";
export interface Group { id: GroupId; kinds: SemKind[]; title: string; what: string }
/** The three groups the answer is shown in. The books: the verses with their translations and purports, and the
 *  prose books. */
export const GROUPS: readonly Group[] = [
  { id: "books", kinds: ["verse", "book"], title: "From his books", what: "his books" },
  { id: "talks", kinds: ["talk"], title: "From his talks", what: "his talks" },
  { id: "letters", kinds: ["letter"], title: "From his letters", what: "his letters" },
];
/** passages shown per group at first, added per "Show more", at most */
export const FIRST = 3;
export const STEP = 3;
export const MAX = 9;
/** units each group's search returns: the candidates, grouped into one card per work */
const K = 60;
/** of a talk or a chapter, the passages tried before the next work is taken: its closest and the next two */
const PER_WORK = 3;

/** One word of the question that counts in the matching, with the roots it is found by (both spellings of a name). */
export interface Term { word: string; stems: number[]; weight: number }

export interface Passage {
  /** the unit of the meaning index */
  i: number;
  u: UnitInfo;
  /** the closest sentence with those around it, exactly as written */
  ex: Excerpt;
  /** a verse: which part of it the excerpt is from */
  part?: "Translation" | "Purport";
  /** a talk, or a book that is a conversation: the excerpt is what he says there (the page names him above it) */
  spoken?: boolean;
  /** the passage in its place, opened at the closest sentence (arrive.ts) */
  href: string;
  /** which of `terms` (by position) the passage holds */
  has: number[];
  /** the share of the question's weight it holds (≥ COVER_FLOOR) */
  cover: number;
}

export interface GroupRun {
  id: GroupId;
  /** per work, the units to try, closest first */
  cards: number[][];
  /** the next card to try */
  next: number;
  shown: Passage[];
  /** files that could not be read: the group may say so instead of "nothing close" */
  failed: number;
}

export interface Answer {
  question: string;
  prep: Prepared;
  core: SearchCore;
  /** the search of each group (same order as GROUPS) */
  res: SearchResult[];
  terms: Term[];
  /** words of the question that occur nowhere in the texts (as matched: folded) */
  unknown: string[];
  groups: GroupRun[];
  /** milliseconds the three rankings took */
  ms: number;
}

export interface AskDeps {
  /** a stage 3 file (relative to the corpus base), as the reading pages fetch it */
  fetchRaw: (file: string) => Promise<unknown>;
  /** the stems of the prose chapters somebody else wrote (books.json `by`) */
  byOthers: () => Promise<Set<string>>;
}

/* ------------------------------------------------------------------------------------------------ the words */
/** The words of the question that count, each with the roots of both its spellings and its largest word score. */
export function termsOf(prep: Prepared, core: SearchCore, weight: (stem: number) => number): { terms: Term[]; unknown: string[] } {
  const terms: Term[] = [];
  const unknown: string[] = [];
  const stemOf = (w: string | undefined) => { if (!w) return undefined; const k = core.words.index.get(w); return k === undefined ? undefined : core.words.stem[k]; };
  for (const w of prep.words) {
    const stems = [stemOf(w), stemOf(prep.alt[w])].filter((s): s is number => s !== undefined);
    if (!stems.length) { unknown.push(w); continue; }
    const uniq = [...new Set(stems)];
    if (terms.some((t) => t.stems.some((s) => uniq.includes(s)))) continue;        // the same root twice
    const wt = Math.max(...uniq.map(weight));
    if (wt > 0) terms.push({ word: w, stems: uniq, weight: wt });                   // a word too common to count has none
  }
  return { terms, unknown };
}

/** How much of the question a text holds: the weight of the terms it has over the weight of all, the words that occur
 *  nowhere in the texts counted as terms it lacks (the same rule as the meaning search's cover). */
export function measure(text: string, terms: Term[], unknown: number, core: SearchCore): { cover: number; has: number[] } {
  const here = new Set<number>();
  for (const w of words(text)) { const k = core.words.index.get(w); if (k !== undefined) here.add(core.words.stem[k]); }
  const has: number[] = [];
  terms.forEach((t, k) => { if (t.stems.some((s) => here.has(s))) has.push(k); });
  const all = terms.reduce((s, t) => s + t.weight, 0);
  const whole = all + (terms.length ? all / terms.length : 1) * unknown;
  return { cover: whole > 0 ? has.reduce((s, k) => s + terms[k].weight, 0) / whole : 0, has };
}

/* ------------------------------------------------------------------------------------------------ his words */
const authority = (raw: unknown) => String(((raw as { authority_profile?: { authority_code?: unknown } } | null)?.authority_profile?.authority_code) ?? "");
/** P0A books · P0B lectures · P0C conversations · P0D letters */
const isHis = (raw: unknown) => authority(raw).startsWith("P0");

const parsedTalks = new WeakMap<object, Turn[][]>();
/** A talk read as its page reads it (cached per file). */
function turnsOf(raw: RawLecture): Turn[][] {
  let t = parsedTalks.get(raw);
  if (!t) { t = parseTalk(raw.segments ?? []); parsedTalks.set(raw, t); }
  return t;
}
/** His words in one part of a talk: one text per turn under his mark — its paragraphs, without the verses he recites
 *  (their lines are Sanskrit), the bracketed translations a transcriber added, notes and headings. */
export function hisTurns(raw: RawLecture, seg: number): string[] {
  const k = (raw.segments ?? []).findIndex((s) => s.segment_index === seg);
  if (k < 0) return [];
  return (turnsOf(raw)[k] ?? []).filter((t) => t.isP)
    .map((t) => t.blocks.flatMap((b) => (b.t === "p" ? [b.text] : [])).join("\n\n").trim())
    .filter(Boolean);
}

/* ------------------------------------------------------------------------------------------------ one passage */
interface Ctx { a: Answer; g: number; deps: AskDeps; others: Set<string> | null }

const excerpt = (c: Ctx, text: string) => {
  const { core } = c.a, res = c.a.res[c.g];
  return closestSentences(text, res.parsed, core.words, core.wv, res.qv, res.weight, core.man.model.fusion.lexical, 5, 360, 520, false);
};

/** The excerpt of `text` to show, and what of the question it holds — or null when the excerpt itself (what the reader
 *  sees, not the whole text it is cut from) holds less than COVER_FLOOR of the question. */
function shownOf(c: Ctx, text: string): { ex: Excerpt; m: { cover: number; has: number[] } } | null {
  if (!text) return null;
  const ex = excerpt(c, text);
  if (!ex.parts.length) return null;
  const m = measure(ex.parts.map((p) => p.text).join(" "), c.a.terms, c.a.unknown.length, c.a.core);
  return m.cover >= COVER_FLOOR ? { ex, m } : null;
}

/** The passage of unit `i` to show, or null: not his, not close enough, or its file could not be read. */
async function passageOf(c: Ctx, i: number): Promise<Passage | null | "failed"> {
  const { core, terms, unknown } = c.a;
  const u = describe(core.table, i);
  // a prose chapter somebody else wrote is not opened at all; without the list, no prose chapter is offered
  if (u.kind === "book" && (!c.others || c.others.has(u.id))) return null;
  let raw: unknown;
  try { raw = await c.deps.fetchRaw(u.file); } catch { return "failed"; }
  if (!raw || !isHis(raw)) return null;
  const score = (text: string) => measure(text, terms, unknown.length, core);

  if (u.kind === "talk") {
    const turns = hisTurns(raw as RawLecture, u.seg ?? -1);
    if (!turns.length) return null;
    // the turn that holds most of the question: the excerpt never runs from one of his turns into another
    let best = "", m = { cover: -1, has: [] as number[] };
    for (const t of turns) { const s = score(t); if (s.cover > m.cover || (s.cover === m.cover && t.length > best.length)) { best = t; m = s; } }
    if (m.cover < COVER_FLOOR) return null;
    const got = shownOf(c, best);
    if (!got) return null;
    return { i, u, ex: got.ex, spoken: true, href: withMark(u.href, got.ex.best), has: got.m.has, cover: got.m.cover };
  }

  if (u.kind === "letter" || u.kind === "book") {
    const { text, dialogue } = u.kind === "letter" ? { text: hisLetter(raw as RawLetter), dialogue: false } : hisProse(raw as RawProse, u.span);
    if (!text || score(text).cover < COVER_FLOOR) return null;
    const got = shownOf(c, text);
    if (!got) return null;
    // a book's href may already carry the passage's first words: the closest sentence is the better landing
    const base = u.kind === "book" ? u.href.replace(/[?&]hl=[^#&]*/, "") : u.href;
    return { i, u, ex: got.ex, spoken: dialogue || undefined, href: withMark(base, got.ex.best), has: got.m.has, cover: got.m.cover };
  }

  // a verse: its translation and purport
  const text = textOf(u, raw);
  const m = score(text);
  if (m.cover < COVER_FLOOR) return null;
  // the excerpt stays inside the translation or inside the purport
  const v = raw as RawVerse;
  const tr = unwiki((v.translation || "").trim());
  const first = excerpt(c, text);
  const inTr = !!tr && !!first.best && tr.includes(first.best);
  const pur = text.slice(tr ? text.indexOf(tr) + tr.length : 0).trim();
  // the part that holds the closest sentence first; the other when its excerpt holds more of the question
  const order: ["Translation" | "Purport", string][] = inTr ? [["Translation", tr], ["Purport", pur]] : [["Purport", pur || text], ["Translation", tr]];
  for (const [part, t] of order) {
    const got = shownOf(c, t);
    if (got) return { i, u, ex: got.ex, part: pur ? part : "Translation", href: withMark(u.href, got.ex.best), has: got.m.has, cover: got.m.cover };
  }
  return null;
}

/** One card: its closest passage that is his and close; for a talk or a chapter, the next of its passages otherwise. */
async function cardPassage(c: Ctx, units: number[]): Promise<Passage | null | "failed"> {
  let failed = false;
  for (const i of units.slice(0, PER_WORK)) {
    const p = await passageOf(c, i);
    if (p === "failed") { failed = true; continue; }
    if (p) return p;
  }
  return failed ? "failed" : null;
}

/**
 * Up to `want` passages for group `g` (those already shown are kept): the cards are opened in order, a few at a time,
 * until enough are found, every card has been tried, or `budget` cards have been opened in this call (each opened card
 * is one file; a talk's file is some 100 kB). Returns the group's new state.
 */
export async function fill(a: Answer, g: number, want: number, deps: AskDeps): Promise<GroupRun> {
  const run = a.groups[g];
  const shown = [...run.shown];
  let next = run.next, failed = run.failed;
  const budget = next + 4 * Math.max(1, want - shown.length) + 4;
  const others = await deps.byOthers().catch(() => null);
  const c: Ctx = { a, g, deps, others };
  while (shown.length < want && next < run.cards.length && next < budget) {
    const batch = run.cards.slice(next, Math.min(budget, next + Math.max(2, want - shown.length + 1)));
    next += batch.length;
    const got = await Promise.all(batch.map((units) => cardPassage(c, units)));
    for (const p of got) {
      if (p === "failed") failed++;
      else if (p && shown.length < want) shown.push(p);
    }
  }
  return { ...run, shown, next, failed };
}

/** The share of the question's weight a whole unit holds, from the index alone (which of the question's roots it has):
 *  what its words under his mark can hold at most. */
function unitCover(res: SearchResult, terms: Term[], unknown: number, i: number): number {
  const here = new Set((res.found.get(i) ?? []).map((k) => res.terms[k].stem));
  const all = terms.reduce((s, t) => s + t.weight, 0);
  const whole = all + (terms.length ? all / terms.length : 1) * unknown;
  return whole > 0 ? terms.reduce((s, t) => s + (t.stems.some((x) => here.has(x)) ? t.weight : 0), 0) / whole : 0;
}

/** The cards of one group's search: one per work (a verse or a letter is its own), the collections in turn while about
 *  equally close (the meaning search's own arrangement, core.arrange); only the units that can be close are kept, so
 *  that no file is fetched for a passage that could not be shown. */
function cardsOf(res: SearchResult, core: SearchCore, terms: Term[], unknown: number): number[][] {
  return arrange(res.hits, (i) => cardKey(core.table, i), (i) => core.table.kind[i])
    .map((cd) => [cd.head.i, ...cd.more.map((h) => h.i)].filter((i) => unitCover(res, terms, unknown, i) >= COVER_FLOOR))
    .filter((units) => units.length > 0);
}

/** Why there is nothing to match, before any search: no word left ("nothing"); only his names and words that frame a
 *  question ("frame"); only words that make a sentence a question ("asking"). */
export type Empty = "nothing" | "frame" | "asking";

/**
 * Ask: the three searches, then the first passages of each group. `onSearched` is called as soon as the searches are
 * done (the page can say what is matched while the passages are opened).
 */
export async function ask(question: string, deps: AskDeps, onSearched?: (a: Answer) => void): Promise<Answer | Empty> {
  const prep = prepare(question);
  if (!prep.words.length || prep.onlyAsking) return prep.setAside.length ? "frame" : prep.words.length ? "asking" : "nothing";
  const core = await loadSearch();
  const res = await Promise.all(GROUPS.map((g) => search(prep.query, { kinds: g.kinds, k: K })));
  const weight = (s: number) => Math.max(...res.map((r) => r.weight(s)));
  const { terms, unknown } = termsOf(prep, core, weight);
  const a: Answer = {
    question, prep, core, res, terms, unknown, ms: res.reduce((s, r) => s + r.ms, 0),
    groups: GROUPS.map((g, k) => ({ id: g.id, cards: terms.length ? cardsOf(res[k], core, terms, unknown.length) : [], next: 0, shown: [], failed: 0 })),
  };
  onSearched?.(a);
  if (!terms.length) return a;
  a.groups = await Promise.all(a.groups.map((_, k) => fill(a, k, FIRST, deps)));
  return a;
}

/** Is anything shown at all? */
export const anyShown = (a: Answer) => a.groups.some((g) => g.shown.length > 0);
/** Can a group show more? */
export const canShowMore = (g: GroupRun) => g.shown.length < MAX && g.next < g.cards.length;
