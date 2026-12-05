/* =====================================================================================
   Where the reader stopped in a talk. Kept in this browser only (localStorage), per talk:
   the segment and how far through it the reading line was. It survives a reload, a closed tab
   and a visit days later; the 80 most recent talks are remembered.
   ===================================================================================== */
const KEY = "vani-talk-pos";
const KEEP = 80;
export interface TalkPos { seg: number; frac: number }
type Stored = Record<string, [seg: number, frac: number, at: number]>;

function readAll(): Stored {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Stored) : {};
  } catch { return {}; }
}
function writeAll(all: Stored): void {
  try { window.localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode or a full store: the position is simply not kept */ }
}
export function loadPos(id: string): TalkPos | null {
  const p = readAll()[id];
  if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1]) || p[0] < 1) return null;
  return { seg: Math.floor(p[0]), frac: Math.min(1, Math.max(0, p[1])) };
}
export function savePos(id: string, seg: number, frac: number): void {
  const all = readAll();
  all[id] = [seg, Math.round(frac * 1000) / 1000, Date.now()];
  const ids = Object.keys(all);
  if (ids.length > KEEP) for (const old of ids.sort((a, b) => (all[a]?.[2] ?? 0) - (all[b]?.[2] ?? 0)).slice(0, ids.length - KEEP)) delete all[old];
  writeAll(all);
}
export function clearPos(id: string): void {
  const all = readAll();
  if (id in all) { delete all[id]; writeAll(all); }
}

/* ---------- how the reader arrived ----------
   "fresh": by a link or a typed address — a #S07 in the address is honoured, and a remembered position is only offered.
   "return": by reload or back / forward — the reader is put back where they were. */
const SEEN = new Set<string>();      // history entries on which a talk page has been shown since this document loaded
export function arrival(navType: string, key: string): "fresh" | "return" {
  const seen = SEEN.has(key);
  SEEN.add(key);
  if (navType !== "POP") return "fresh";
  if (seen) return "return";
  const nav = typeof performance !== "undefined" ? (performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined) : undefined;
  return nav && nav.type !== "navigate" ? "return" : "fresh";
}
