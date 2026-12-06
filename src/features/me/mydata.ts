/**
 * Everything this site keeps about a reader, named in one place — so that "Export my data" writes all of it,
 * "Restore from a file" reads it back, "Delete my data" removes all of it, and the page can say exactly what each covers.
 *
 *   synced with the account (when signed in)   reading time, daily goal, what was opened, bookmarks and notes, highlights
 *   kept in this browser only                   the last places read, the place reached in a chapter or a talk,
 *                                               the stops visited on journeys, the pages last opened from quick search,
 *                                               the texts kept for reading offline because they were opened
 *   not personal data, never deleted here       the look of the site (theme, text size …), books saved for offline
 */
import { isAiHighlight, sanitize, useHighlights, type Highlight } from "@/features/highlights/store";
import { readOfflineMeta } from "./offline";
import { readLast } from "./stats";
import { DEFAULT_GOAL, DEVICE_TRACES, isSection, storageTrouble, useProgress, useSaved, useTime, writeKey, type DayTime, type ItemTime, type SectionTimes } from "./store";

const readJson = (key: string): unknown => { try { return JSON.parse(localStorage.getItem(key) ?? "null") as unknown; } catch { return null; } };
/** Does a stored value say anything? An emptied store (`{"state":{"p":{}},"version":0}`) or an empty list does not. */
function holds(v: unknown): boolean {
  if (v == null || v === "" || v === false) return false;
  if (Array.isArray(v)) return v.some(holds);
  if (typeof v === "object") return Object.entries(v as Record<string, unknown>).some(([k, x]) => k !== "version" && holds(x));
  return true;
}
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const ms = (v: unknown): number => { const n = typeof v === "number" ? v : typeof v === "string" ? Date.parse(v) : NaN; return Number.isFinite(n) && n > 0 ? n : 0; };

export interface DataSummary {
  /**
   * days with any reading time recorded, and the seconds on them. (The streak and "reading days" on /me count only
   * days with at least a minute — stats.ts ACTIVE_DAY — so the page words this one differently: "reading time on N days".)
   */
  days: number; seconds: number;
  /** verses, chapters, talks, letters and songs recorded as opened */
  opened: number;
  bookmarks: number; notes: number;
  highlights: number; highlightNotes: number;
  goal: number;
  /** nothing personal is held at all */
  empty: boolean;
  /** the browser refused to keep some of it: it is held in this window only (store.ts useStorageHealth) */
  unsaved: boolean;
}
export function summarise(): DataSummary {
  const t = useTime.getState(); const saved = useSaved.getState().items; const hl = useHighlights.getState().items;
  const dayList = Object.values(t.days).filter((d) => (d?.total ?? 0) > 0);
  const opened = Object.values(useProgress.getState().books).reduce((a, b) => a + (b?.length ?? 0), 0);
  const traces = DEVICE_TRACES.some(({ key }) => holds(readJson(key)));
  const s = {
    days: dayList.length, seconds: dayList.reduce((a, d) => a + d.total, 0), opened,
    bookmarks: saved.length, notes: saved.filter((i) => i.note).length,
    highlights: hl.length, highlightNotes: hl.filter((h) => h.note.trim()).length,
    goal: t.goalMinutes,
  };
  return { ...s, empty: !s.days && !s.opened && !s.bookmarks && !s.highlights && !Object.keys(t.items).length && !traces, unsaved: storageTrouble() };
}

/* ------------------------------------------------------------------ export */
const BACKUP_KEY = "vani-backup-at";
/** When "Export my data" last made a file in this browser (null: never). */
export function lastExport(): number | null {
  const n = ms(Number(readJson(BACKUP_KEY)));
  return n || null;
}
const iso = (t: number) => (Number.isFinite(t) && t > 0 ? new Date(t).toISOString() : null);
const KG_WORDS = "AI-extracted study notes, pending review — not a quotation";
/** One file with everything listed above, in plain JSON with speaking names. Notes the time, for the back-up reminder. */
export function buildExport(account: string | null): Record<string, unknown> {
  const t = useTime.getState();
  const last = readLast();
  writeKey(BACKUP_KEY, String(Date.now()));
  return {
    about: "Vāṇī Atlas — everything this site holds about your reading, as it is on this device. My Atlas can read it back (Restore from a file).",
    exportedAt: new Date().toISOString(),
    site: typeof location !== "undefined" ? location.origin : "",
    account,
    readingTime: {
      unit: "seconds of active reading (counted only while the tab is in front and you are active)",
      dailyGoalMinutes: t.goalMinutes,
      days: Object.keys(t.days).sort().map((day) => ({ day, total: t.days[day].total, byPartOfTheSite: t.days[day].bySection })),
      pages: Object.entries(t.items).sort((a, b) => b[1].last - a[1].last)
        .map(([href, it]) => ({ href, title: it.title, kind: it.kind, seconds: it.seconds, lastRead: iso(it.last), ...(it.resume ? { continueAt: it.resume } : {}) })),
    },
    lastPlace: last ? { href: last.href, title: last.title, kind: last.kind, at: iso(last.at) } : null,
    opened: useProgress.getState().books,
    readingPlans: (readJson("vani-plans") as { state?: { plans?: unknown } } | null)?.state?.plans ?? [],   // plans (U9): text, pace, first day
    bookmarks: useSaved.getState().items.map((i) => ({ kind: i.kind, id: i.id, title: i.title, href: i.href, savedAt: iso(i.savedAt), note: i.note ?? null })),
    highlightKinds: { text: "a passage of the source text", kg: KG_WORDS },
    highlights: useHighlights.getState().items.map((h) => ({
      id: h.id, kind: h.kind, ...(isAiHighlight(h) ? { notice: KG_WORDS } : {}),
      path: h.path, anchor: h.anchor, section: h.section, cite: h.cite, title: h.title, quote: h.quote, prefix: h.prefix, suffix: h.suffix,
      color: h.color, note: h.note, createdAt: iso(h.createdAt), updatedAt: iso(h.updatedAt),
    })),
    onThisDeviceOnly: {
      placeReachedInChapters: readJson("vani-reader-pos"),
      placeReachedInTalks: readJson("vani-talk-pos"),
      journeys: readJson("vani-journeys"),
      lastOpenedFromQuickSearch: readJson("vani-palette-recent"),
      booksSavedForOffline: readOfflineMeta(),
    },
  };
}

/** Hand a JSON file to the browser's downloads. */
export function downloadJson(name: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ------------------------------------------------------------------ restore from an exported file */
/**
 * What a file made by "Export my data" holds, read back and checked (anything of the wrong shape is left out; the stores
 * check every field again when they take it). A file of highlights alone (/me/highlights, JSON) is read as well.
 */
export interface RestoreData {
  exportedAt: string | null;
  days: Record<string, DayTime>;
  items: Record<string, ItemTime>;
  books: Record<string, string[]>;
  bookmarks: { kind: string; id: string; title: string; href: string; savedAt: number; note?: string }[];
  highlights: Highlight[];
  goal: number | null;
  /** values of keys kept in this browser only (DEVICE_TRACES), put back where this browser has none */
  traces: { key: string; value: unknown }[];
  journeys: Record<string, { v: string[]; t: number }>;
}
/** What a restore adds to this device. Nothing is ever removed or replaced: per day and section the larger figure, lists joined. */
export interface RestoreCounts {
  days: number; seconds: number; pages: number; opened: number; bookmarks: number; notes: number; highlights: number;
  goal: boolean; places: number;
}
const TRACE_FIELDS: [field: string, key: string][] = [
  ["placeReachedInChapters", "vani-reader-pos"], ["placeReachedInTalks", "vani-talk-pos"], ["lastOpenedFromQuickSearch", "vani-palette-recent"],
];
export const NOT_A_COPY = "This file is not a copy made by “Export my data” on this site, so nothing was read from it.";

export function parseExport(text: string): { data: RestoreData } | { error: string } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { error: NOT_A_COPY }; }
  if (!isObj(raw)) return { error: NOT_A_COPY };
  const rt = isObj(raw.readingTime) ? raw.readingTime : {};
  const days: Record<string, DayTime> = {};
  if (Array.isArray(rt.days)) {
    for (const d of rt.days) {
      if (!isObj(d) || typeof d.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.day) || !isObj(d.byPartOfTheSite)) continue;
      const bySection: SectionTimes = {};
      for (const [k, v] of Object.entries(d.byPartOfTheSite)) if (isSection(k) && typeof v === "number" && v > 0) bySection[k] = v;
      days[d.day] = { total: 0, bySection };    // the store adds the total up again
    }
  }
  const items: Record<string, ItemTime> = {};
  if (Array.isArray(rt.pages)) {
    for (const p of rt.pages) {
      if (!isObj(p) || typeof p.href !== "string" || typeof p.seconds !== "number") continue;
      items[p.href] = { title: typeof p.title === "string" ? p.title : p.href, kind: typeof p.kind === "string" ? p.kind : "", seconds: p.seconds, last: ms(p.lastRead), ...(typeof p.continueAt === "string" ? { resume: p.continueAt } : {}) };
    }
  }
  const books: Record<string, string[]> = {};
  if (isObj(raw.opened)) for (const [b, l] of Object.entries(raw.opened)) if (Array.isArray(l)) books[b] = l.filter((x): x is string => typeof x === "string");
  const bookmarks: RestoreData["bookmarks"] = [];
  if (Array.isArray(raw.bookmarks)) {
    for (const b of raw.bookmarks) {
      if (!isObj(b) || typeof b.kind !== "string" || typeof b.id !== "string") continue;
      bookmarks.push({ kind: b.kind, id: b.id, title: typeof b.title === "string" ? b.title : b.id, href: typeof b.href === "string" ? b.href : "/", savedAt: ms(b.savedAt), ...(typeof b.note === "string" && b.note.trim() ? { note: b.note } : {}) });
    }
  }
  const highlights = Array.isArray(raw.highlights) ? raw.highlights.map(sanitize).filter((h): h is Highlight => h !== null) : [];
  const goal = typeof rt.dailyGoalMinutes === "number" && rt.dailyGoalMinutes >= 1 && rt.dailyGoalMinutes <= 240 ? Math.round(rt.dailyGoalMinutes) : null;
  const dev = isObj(raw.onThisDeviceOnly) ? raw.onThisDeviceOnly : {};
  const traces: RestoreData["traces"] = [];
  for (const [field, key] of TRACE_FIELDS) if (holds(dev[field]) && (isObj(dev[field]) || Array.isArray(dev[field]))) traces.push({ key, value: dev[field] });
  const lp = isObj(raw.lastPlace) ? raw.lastPlace : null;
  if (lp && typeof lp.href === "string" && lp.href.startsWith("/") && !lp.href.startsWith("//") && typeof lp.title === "string" && lp.title) {
    traces.push({ key: "vani-last", value: { title: lp.title, href: lp.href, kind: typeof lp.kind === "string" ? lp.kind : "", at: ms(lp.at) } });
  }
  const journeys: RestoreData["journeys"] = {};
  const jp = isObj(dev.journeys) && isObj(dev.journeys.state) && isObj(dev.journeys.state.p) ? dev.journeys.state.p : {};
  for (const [slug, e] of Object.entries(jp)) {
    if (!isObj(e) || !Array.isArray(e.v)) continue;
    const v = e.v.filter((x): x is string => typeof x === "string");
    if (v.length) journeys[slug] = { v, t: ms(e.t) || Date.now() };
  }
  const data: RestoreData = { exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : null, days, items, books, bookmarks, highlights, goal, traces, journeys };
  const any = Object.keys(days).length || Object.keys(items).length || Object.keys(books).length || bookmarks.length || highlights.length || traces.length || Object.keys(journeys).length;
  return any ? { data } : { error: NOT_A_COPY };
}

const storedHas = (key: string) => holds(readJson(key));
/** What restoring this file would add, worked out without changing anything. */
export function previewRestore(d: RestoreData): RestoreCounts {
  const t = useTime.getState();
  let days = 0; let seconds = 0;
  for (const [day, v] of Object.entries(d.days)) {
    const cur = t.days[day]?.bySection ?? {};
    let more = 0;
    for (const [sec, n] of Object.entries(v.bySection) as [keyof SectionTimes, number][]) more += Math.max(0, Math.min(86_400, Math.round(n)) - (cur[sec] ?? 0));
    if (more > 0) { days++; seconds += more; }
  }
  const pages = Object.keys(d.items).filter((h) => !t.items[h]).length;
  const books = useProgress.getState().books;
  let opened = 0;
  for (const [b, l] of Object.entries(d.books)) { const have = new Set(books[b] ?? []); opened += new Set(l.filter((x) => !have.has(x))).size; }
  const saved = new Map(useSaved.getState().items.map((i) => [`${i.kind}:${i.id}`, i]));
  let bookmarks = 0; let notes = 0;
  for (const b of d.bookmarks) {
    const cur = saved.get(`${b.kind}:${b.id}`);
    if (!cur) { bookmarks++; if (b.note) notes++; } else if (b.note && !cur.note) notes++;
  }
  const hl = useHighlights.getState().items;
  const ids = new Set(hl.map((h) => h.id)); const spots = new Set(hl.map((h) => `${h.path}\n${h.quote}\n${h.prefix}`));
  const highlights = d.highlights.filter((h) => !ids.has(h.id) && !spots.has(`${h.path}\n${h.quote}\n${h.prefix}`)).length;
  const goal = d.goal !== null && d.goal !== t.goalMinutes && t.goalMinutes === DEFAULT_GOAL && !t.goalDirty;
  const places = d.traces.filter((x) => !storedHas(x.key)).length + (Object.keys(d.journeys).length && !storedHas("vani-journeys") ? 1 : 0);
  return { days, seconds, pages, opened, bookmarks, notes, highlights, goal, places };
}
export const restoresNothing = (c: RestoreCounts) => !c.days && !c.pages && !c.opened && !c.bookmarks && !c.notes && !c.highlights && !c.goal && !c.places;

/**
 * Add what the file holds to this device, by the same rules as the account sync: per day and section the larger
 * figure, lists joined, a note never replaced by none, highlights by their own rule (the newer edit). The goal is taken
 * only while this device still has the default one; places kept in this browser only where it has none. Everything
 * added is sent to the account at the next sync. Returns what was added.
 */
export async function applyRestore(d: RestoreData): Promise<RestoreCounts> {
  const c = previewRestore(d);
  const t = useTime.getState().restore(d.days, d.items);
  const opened = useProgress.getState().restore(d.books);
  const b = useSaved.getState().restoreMany(d.bookmarks);
  const h = d.highlights.length ? useHighlights.getState().importMany(d.highlights) : { added: 0 };
  if (c.goal && d.goal !== null) useTime.getState().setGoal(d.goal);
  let places = 0;
  for (const { key, value } of d.traces) if (!storedHas(key) && writeKey(key, JSON.stringify(value))) places++;
  if (Object.keys(d.journeys).length) {
    try {
      const { useProgress: journeys } = await import("@/features/journeys/progress");
      const had = Object.keys(journeys.getState().p).length > 0;
      for (const [slug, e] of Object.entries(d.journeys)) journeys.getState().restore(slug, e);
      if (!had) places++;
    } catch { /* the feature is not part of this build */ }
  }
  return { days: t.days, seconds: t.seconds, pages: c.pages, opened, bookmarks: b.added, notes: b.notes, highlights: h.added, goal: c.goal, places };
}
