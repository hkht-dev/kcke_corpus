/**
 * Everything this site keeps about a reader, named in one place — so that "Export my data" writes all of it,
 * "Delete my data" removes all of it, and the page can say exactly what either one covers.
 *
 *   synced with the account (when signed in)   reading time, daily goal, what was opened, bookmarks and notes, highlights
 *   kept in this browser only                   the last places read, the place reached in a chapter or a talk,
 *                                               the stops visited on journeys, the pages last opened from quick search
 *   not personal data, never deleted here       the look of the site (theme, text size …), books saved for offline
 */
import { useHighlights } from "@/features/highlights/store";
import { readOfflineMeta } from "./offline";
import { readLast } from "./stats";
import { DEVICE_TRACES, useProgress, useSaved, useTime } from "./store";

const readJson = (key: string): unknown => { try { return JSON.parse(localStorage.getItem(key) ?? "null") as unknown; } catch { return null; } };
/** Does a stored value say anything? An emptied store (`{"state":{"p":{}},"version":0}`) or an empty list does not. */
function holds(v: unknown): boolean {
  if (v == null || v === "" || v === false) return false;
  if (Array.isArray(v)) return v.some(holds);
  if (typeof v === "object") return Object.entries(v as Record<string, unknown>).some(([k, x]) => k !== "version" && holds(x));
  return true;
}

export interface DataSummary {
  /** days with any reading time, and the seconds on them */
  days: number; seconds: number;
  /** verses, chapters, talks and letters recorded as opened */
  opened: number;
  bookmarks: number; notes: number;
  highlights: number; highlightNotes: number;
  goal: number;
  /** nothing personal is held at all */
  empty: boolean;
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
  return { ...s, empty: !s.days && !s.opened && !s.bookmarks && !s.highlights && !Object.keys(t.items).length && !traces };
}

const iso = (ms: number) => (Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : null);
/** One file with everything listed above, in plain JSON with speaking names. */
export function buildExport(account: string | null): Record<string, unknown> {
  const t = useTime.getState();
  const last = readLast();
  return {
    about: "Vāṇī Atlas — everything this site holds about your reading, as it is on this device.",
    exportedAt: new Date().toISOString(),
    site: typeof location !== "undefined" ? location.origin : "",
    account,
    readingTime: {
      unit: "seconds of active reading (counted only while the tab is in front and you are active)",
      dailyGoalMinutes: t.goalMinutes,
      days: Object.keys(t.days).sort().map((day) => ({ day, total: t.days[day].total, byPartOfTheSite: t.days[day].bySection })),
      pages: Object.entries(t.items).sort((a, b) => b[1].last - a[1].last)
        .map(([href, it]) => ({ href, title: it.title, kind: it.kind, seconds: it.seconds, lastRead: iso(it.last) })),
    },
    lastPlace: last ? { href: last.href, title: last.title, kind: last.kind, at: iso(last.at) } : null,
    opened: useProgress.getState().books,
    bookmarks: useSaved.getState().items.map((i) => ({ kind: i.kind, id: i.id, title: i.title, href: i.href, savedAt: iso(i.savedAt), note: i.note ?? null })),
    highlights: useHighlights.getState().items.map((h) => ({
      id: h.id, path: h.path, anchor: h.anchor, title: h.title, quote: h.quote, prefix: h.prefix, suffix: h.suffix, color: h.color, note: h.note,
      createdAt: iso(h.createdAt), updatedAt: iso(h.updatedAt),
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
