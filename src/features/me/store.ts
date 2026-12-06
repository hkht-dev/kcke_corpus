/** Local-first personal data: reading time, saved items (bookmarks + notes) and reading progress. Synced by ./sync when signed in. */
import { create } from "zustand";
import { persist } from "zustand/middleware";

/* ------------------------------------------------------------------ sections */
export type Section = "scriptures" | "books" | "talks" | "qa" | "letters" | "explore" | "other";
/** Fixed display order: the four collections that have a part of the site of their own, then the rest. */
export const SECTIONS: Section[] = ["scriptures", "books", "talks", "letters", "qa", "explore", "other"];
/** What is not a collection has no collection colour (design rule R2): one quiet hue for all of it. */
export const NEUTRAL = "var(--faint)";
/** Colour follows the collection (never the rank); text beside the swatch stays in ink tokens. */
export const SECTION_META: Record<Section, { label: string; color: string; to: string }> = {
  scriptures: { label: "Scriptures", color: "var(--c-verses)", to: "/read" },
  books: { label: "Books", color: "var(--c-books)", to: "/books" },
  talks: { label: "Talks", color: "var(--c-lectures)", to: "/lectures" },
  letters: { label: "Letters", color: "var(--c-letters)", to: "/letters" },
  qa: { label: "Questions people asked", color: NEUTRAL, to: "/qa" },
  explore: { label: "Explore", color: NEUTRAL, to: "/explore" },
  other: { label: "Other pages", color: NEUTRAL, to: "/" },
};
const isSection = (s: string): s is Section => (SECTIONS as string[]).includes(s);

/* ------------------------------------------------------------------ dates */
/** Local calendar day, YYYY-MM-DD. */
export const dayKey = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseDay = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/* ------------------------------------------------------------------ reading time */
export interface DayTime { total: number; bySection: Partial<Record<Section, number>> }
export interface ItemTime { title: string; kind: string; seconds: number; last: number }
export interface TimeRow { day: string; section: string; seconds: number }
export const DEFAULT_GOAL = 15;
const MAX_ITEMS = 150;
const sumSections = (b: DayTime["bySection"]) => Object.values(b).reduce<number>((a, n) => a + (n ?? 0), 0);

interface TimeState {
  /** { [YYYY-MM-DD]: { total, bySection } } — seconds of ACTIVE reading per local day */
  days: Record<string, DayTime>;
  /** per item page (keyed by href): time spent + when last read */
  items: Record<string, ItemTime>;
  goalMinutes: number;
  goalDirty: boolean;
  /** days changed locally since the last successful push */
  dirtyDays: string[];
  /** account the local history was last merged into */
  syncedUser: string | null;
  add: (section: Section, seconds: number, item?: { href: string; title: string; kind: string }) => void;
  /** monotonic merge: per day/section keep max(local, remote) so several devices never lose time */
  mergeRemote: (rows: TimeRow[]) => void;
  setGoal: (minutes: number, fromRemote?: boolean) => void;
  reset: () => void;
}
export const useTime = create<TimeState>()(persist((set) => ({
  days: {}, items: {}, goalMinutes: DEFAULT_GOAL, goalDirty: false, dirtyDays: [], syncedUser: null,
  add: (section, seconds, item) => set((s) => {
    const k = dayKey();
    const d = s.days[k] ?? { total: 0, bySection: {} };
    const bySection = { ...d.bySection, [section]: (d.bySection[section] ?? 0) + seconds };
    let items = s.items;
    if (item) {
      const prev = items[item.href];
      items = { ...items, [item.href]: { title: item.title, kind: item.kind, seconds: (prev?.seconds ?? 0) + seconds, last: Date.now() } };
      const keys = Object.keys(items);
      if (keys.length > MAX_ITEMS) {
        keys.sort((a, b) => items[a].last - items[b].last).slice(0, keys.length - MAX_ITEMS).forEach((key) => { delete items[key]; });
      }
    }
    return { days: { ...s.days, [k]: { total: sumSections(bySection), bySection } }, items, dirtyDays: s.dirtyDays.includes(k) ? s.dirtyDays : [...s.dirtyDays, k] };
  }),
  mergeRemote: (rows) => set((s) => {
    const days = { ...s.days };
    const dirty = new Set(s.dirtyDays);
    for (const r of rows) {
      if (!isSection(r.section) || !/^\d{4}-\d{2}-\d{2}$/.test(r.day)) continue;
      const d = days[r.day] ?? { total: 0, bySection: {} };
      const local = d.bySection[r.section] ?? 0;
      if (r.seconds > local) {
        const bySection = { ...d.bySection, [r.section]: r.seconds };
        days[r.day] = { total: sumSections(bySection), bySection };
      } else if (local > r.seconds) dirty.add(r.day);
    }
    return { days, dirtyDays: [...dirty] };
  }),
  setGoal: (minutes, fromRemote) => set({ goalMinutes: Math.min(240, Math.max(1, Math.round(minutes))), goalDirty: !fromRemote }),
  reset: () => set({ days: {}, items: {}, goalMinutes: DEFAULT_GOAL, goalDirty: false, dirtyDays: [] }),
}), { name: "vani-time", version: 1 }));

/** Flat rows (day × section) for the given days — the shape stored in Supabase. */
export function timeRows(days: Record<string, DayTime>, keys: string[]): TimeRow[] {
  const rows: TimeRow[] = [];
  for (const day of keys) {
    const d = days[day];
    if (!d) continue;
    for (const [section, seconds] of Object.entries(d.bySection)) if (seconds && seconds > 0) rows.push({ day, section, seconds: Math.min(86400, Math.round(seconds)) });
  }
  return rows;
}

/* ------------------------------------------------------------------ saved items (bookmarks, notes) */
export interface SavedItem { kind: string; id: string; title: string; href: string; savedAt: number; note?: string }
export const savedKey = (kind: string, id: string) => `${kind}:${id}`;
const keyOf = (i: { kind: string; id: string }) => savedKey(i.kind, i.id);
const cap = (a: string[], n = 1000) => (a.length > n ? a.slice(a.length - n) : a);

interface SavedState {
  items: SavedItem[];
  /** keys changed locally and not yet pushed to the account */
  dirty: string[];
  /** keys removed locally and not yet deleted from the account */
  removed: string[];
  /** returns true when the item is now saved */
  toggle: (t: { kind: string; id: string; title: string; href: string }) => boolean;
  setNote: (kind: string, id: string, note: string) => void;
  remove: (kind: string, id: string) => void;
  /** put back a bookmark that was just removed (undo): same title, note and date */
  restore: (item: SavedItem) => void;
  markAllDirty: () => void;
  markPushed: (pushed: string[], deleted: string[]) => void;
  /** after a successful push the account is the truth; keep only local rows that are still unsent */
  replaceFromRemote: (remote: SavedItem[]) => void;
  reset: () => void;
}
export const useSaved = create<SavedState>()(persist((set, get) => ({
  items: [], dirty: [], removed: [],
  toggle: (t) => {
    const k = keyOf(t);
    const exists = get().items.some((i) => keyOf(i) === k);
    if (exists) { get().remove(t.kind, t.id); return false; }
    set((s) => ({
      items: [{ kind: t.kind, id: t.id, title: t.title, href: t.href, savedAt: Date.now() }, ...s.items],
      dirty: cap([...s.dirty.filter((x) => x !== k), k]), removed: s.removed.filter((x) => x !== k),
    }));
    return true;
  },
  setNote: (kind, id, note) => set((s) => {
    const k = savedKey(kind, id);
    const text = note.trim() ? note : undefined;
    return { items: s.items.map((i) => (keyOf(i) === k ? { ...i, note: text } : i)), dirty: cap([...s.dirty.filter((x) => x !== k), k]) };
  }),
  remove: (kind, id) => set((s) => {
    const k = savedKey(kind, id);
    return { items: s.items.filter((i) => keyOf(i) !== k), dirty: s.dirty.filter((x) => x !== k), removed: cap([...s.removed.filter((x) => x !== k), k]) };
  }),
  restore: (item) => set((s) => {
    const k = keyOf(item);
    if (s.items.some((i) => keyOf(i) === k)) return s;
    const items = [...s.items, item].sort((a, b) => b.savedAt - a.savedAt);
    return { items, dirty: cap([...s.dirty.filter((x) => x !== k), k]), removed: s.removed.filter((x) => x !== k) };
  }),
  markAllDirty: () => set((s) => ({ dirty: cap(s.items.map(keyOf), 5000) })),
  markPushed: (pushed, deleted) => set((s) => ({ dirty: s.dirty.filter((k) => !pushed.includes(k)), removed: s.removed.filter((k) => !deleted.includes(k)) })),
  replaceFromRemote: (remote) => set((s) => {
    const dirty = new Set(s.dirty); const removed = new Set(s.removed);
    const items = [...s.items.filter((i) => dirty.has(keyOf(i))), ...remote.filter((r) => !dirty.has(keyOf(r)) && !removed.has(keyOf(r)))];
    items.sort((a, b) => b.savedAt - a.savedAt);
    return { items };
  }),
  reset: () => set({ items: [], dirty: [], removed: [] }),
}), { name: "vani-saved", version: 1 }));

/**
 * Kinds of saved item. `color` is set only for the five collections (design rule R2: verses, talks, letters, books,
 * songs); everything else is neutral. `group` is the filter the kind falls under on /me, in the order of SAVED_GROUPS.
 * The kind strings of the knowledge layer are the ones saved by src/features/kg (ConceptPage and CATALOGS[...].kind).
 */
export type SavedGroup = "verses" | "chapters" | "talks" | "letters" | "books" | "songs" | "questions" | "knowledge" | "people" | "places" | "words" | "days" | "other";
export const SAVED_GROUPS: { id: SavedGroup; label: string }[] = [
  { id: "verses", label: "Verses" }, { id: "chapters", label: "Chapters" }, { id: "talks", label: "Talks" }, { id: "letters", label: "Letters" },
  { id: "books", label: "Books" }, { id: "songs", label: "Songs" }, { id: "questions", label: "Questions asked" }, { id: "knowledge", label: "Knowledge" },
  { id: "people", label: "People" }, { id: "places", label: "Places" }, { id: "words", label: "Words" }, { id: "days", label: "Days" }, { id: "other", label: "Other" },
];
export interface KindMeta { label: string; plural: string; color: string; group: SavedGroup; /** from the AI-extracted knowledge layer */ kg?: boolean }
export const KIND_META: Record<string, KindMeta> = {
  verse: { label: "Verse", plural: "Verses", color: "var(--c-verses)", group: "verses" },
  chapter: { label: "Chapter", plural: "Chapters", color: "var(--c-verses)", group: "chapters" },
  lecture: { label: "Talk", plural: "Talks", color: "var(--c-lectures)", group: "talks" },
  letter: { label: "Letter", plural: "Letters", color: "var(--c-letters)", group: "letters" },
  song: { label: "Song", plural: "Songs", color: "var(--c-songs)", group: "songs" },
  qa: { label: "Question asked", plural: "Questions asked", color: NEUTRAL, group: "questions" },
  word: { label: "Word", plural: "Words", color: NEUTRAL, group: "words" },
  place: { label: "Place", plural: "Places", color: NEUTRAL, group: "places" },
  person: { label: "Person", plural: "People", color: NEUTRAL, group: "people" },
  day: { label: "Day", plural: "Days", color: NEUTRAL, group: "days" },
  concept: { label: "Concept", plural: "Concepts", color: NEUTRAL, group: "knowledge", kg: true },
  "kg-question": { label: "Question", plural: "Questions", color: NEUTRAL, group: "knowledge", kg: true },
  "kg-analogy": { label: "Analogy", plural: "Analogies", color: NEUTRAL, group: "knowledge", kg: true },
  "kg-view": { label: "View answered", plural: "Views answered", color: NEUTRAL, group: "knowledge", kg: true },
  "kg-process": { label: "Process", plural: "Processes", color: NEUTRAL, group: "knowledge", kg: true },
  "kg-instruction": { label: "Instruction", plural: "Instructions", color: NEUTRAL, group: "knowledge", kg: true },
  "kg-story": { label: "Story", plural: "Stories", color: NEUTRAL, group: "knowledge", kg: true },
};
/** A chapter of a prose book is saved with the same kind as a chapter of scripture; the address tells them apart. */
const BOOK_CHAPTER: KindMeta = { label: "Book chapter", plural: "Book chapters", color: "var(--c-books)", group: "books" };
/** A kind this table does not know yet still reads as words, never as a code: "kg-new_thing" → "New thing". */
const plainKind = (kind: string) => {
  const s = kind.replace(/^kg-/, "").replace(/[-_]+/g, " ").trim();
  return s ? s[0].toUpperCase() + s.slice(1) : "Saved";
};
export const kindMeta = (kind: string, href?: string): KindMeta => {
  if (kind === "chapter" && href?.startsWith("/books/")) return BOOK_CHAPTER;
  if (Object.prototype.hasOwnProperty.call(KIND_META, kind)) return KIND_META[kind];
  const label = plainKind(kind);
  const kg = kind.startsWith("kg-");
  return { label, plural: label, color: NEUTRAL, group: kg ? "knowledge" : "other", kg };
};

/* ------------------------------------------------------------------ reading progress */
/**
 * Compact per-book sets of what has been opened. Keys:
 *   v:BG  verse ids of a scripture (book prefix stripped: "02_13")      c:BG  division keys opened as a chapter page
 *   p:POY chapter stems of a prose book        lectures / letters        ids of talks and letters read
 */
interface ProgressState {
  books: Record<string, string[]>;
  dirty: string[];
  add: (book: string, entry: string) => void;
  /** union merge — progress only ever grows */
  mergeRemote: (rows: { book: string; items: string[] }[]) => void;
  markAllDirty: () => void;
  markPushed: (books: string[]) => void;
  reset: () => void;
}
export const useProgress = create<ProgressState>()(persist((set, get) => ({
  books: {}, dirty: [],
  add: (book, entry) => {
    const cur = get().books[book];
    if (cur?.includes(entry)) return;
    set((s) => ({ books: { ...s.books, [book]: [...(s.books[book] ?? []), entry] }, dirty: s.dirty.includes(book) ? s.dirty : [...s.dirty, book] }));
  },
  mergeRemote: (rows) => set((s) => {
    const books = { ...s.books }; const dirty = new Set(s.dirty);
    for (const r of rows) {
      if (!Array.isArray(r.items)) continue;
      const local = books[r.book] ?? [];
      const remote = r.items.filter((x): x is string => typeof x === "string");
      const merged = [...new Set([...local, ...remote])];
      if (merged.length !== local.length) books[r.book] = merged;
      if (merged.length !== remote.length) dirty.add(r.book);
    }
    return { books, dirty: [...dirty] };
  }),
  markAllDirty: () => set((s) => ({ dirty: Object.keys(s.books) })),
  markPushed: (pushed) => set((s) => ({ dirty: s.dirty.filter((b) => !pushed.includes(b)) })),
  reset: () => set({ books: {}, dirty: [] }),
}), { name: "vani-progress", version: 1 }));

/* ------------------------------------------------------------------ reading traces kept by other features */
/**
 * Kept in this browser only, by other parts of the site (never synced). They say what a reader was reading, so
 * "Delete my data" removes these keys too and "Export my data" includes them (see ./mydata and ./sync).
 */
export const DEVICE_TRACES: { key: string; what: string }[] = [
  { key: "vani-last", what: "the last text you opened" },
  { key: "vani-reader-pos", what: "the verse you reached in each chapter" },
  { key: "vani-talk-pos", what: "the passage you reached in each talk" },
  { key: "vani-journeys", what: "the stops you visited on guided journeys" },
  { key: "vani-palette-recent", what: "the pages you last opened from quick search" },
];

/* ------------------------------------------------------------------ formatting */
/**
 * One rule for every figure of reading time: time that has been read is counted in WHOLE minutes completed (5 min 41 s
 * reads "5 min"), time still to go is rounded up — so "5 min read" and "10 min to go" always add up to the goal.
 */
/** compact, for the header: 0m · 12m · 1h 05m */
export function fmtDur(seconds: number): string {
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}
/** hours and whole minutes read: { h: 1, m: 5 } */
export const splitDur = (seconds: number) => { const m = Math.floor(Math.max(0, seconds) / 60); return { h: Math.floor(m / 60), m: m % 60 }; };
/** "42 sec" · "12 min" · "1 h 5 min" — time read, in words */
export function fmtLong(seconds: number): string {
  if (seconds < 60) return `${Math.floor(Math.max(0, seconds))} sec`;
  const { h, m } = splitDur(seconds);
  return h ? `${h} h ${m} min` : `${m} min`;
}
/** "10 min" · "1 h 5 min" — time still to go, rounded up to the minute */
export function fmtLeft(seconds: number): string {
  const m = Math.ceil(Math.max(0, seconds) / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}
