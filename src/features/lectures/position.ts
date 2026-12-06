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
   "return": by reload or back / forward — the reader is put back where they were.
   `arrival` only reads. It is called while the page renders, and React may throw a render away and start again (a part
   of the page that is still being fetched, a store that changed meanwhile): had the first call marked the history entry
   as seen, the second would take a first visit for a return — a link to #S04 then opened on the stored position
   instead. The entry is marked by `markShown`, called from an effect, that is, once the page is really on screen. */
const SEEN = new Set<string>();      // history entries on which a talk page has been shown since this document loaded
export function arrival(navType: string, key: string): "fresh" | "return" {
  if (navType !== "POP") return "fresh";
  if (SEEN.has(key)) return "return";
  const nav = typeof performance !== "undefined" ? (performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined) : undefined;
  return nav && nav.type !== "navigate" ? "return" : "fresh";
}
/** A talk page has been shown on this history entry (call it from an effect, never while rendering). */
export function markShown(key: string): void { SEEN.add(key); }

/* ---------- keeping a place while the page settles ----------
   A long transcript is laid out once with the fallback font and again when the web font arrives, and panels below
   or above it load late; each time, everything under the change moves. `apply` (a jump to a segment or a restored
   position) is therefore repeated whenever the watched element changes size during the first seconds — until the
   reader touches the page, after which their own scrolling is never overridden. Returns a function that stops it. */
export function keepPlace(apply: () => void, watch: Element | null, ms = 4000): () => void {
  let live = true;
  const events = ["wheel", "touchstart", "keydown", "mousedown"] as const;
  const stop = () => {
    if (!live) return;
    live = false;
    window.clearTimeout(timer);
    ro?.disconnect();
    for (const e of events) window.removeEventListener(e, stop);
  };
  const again = () => { if (live) apply(); };
  for (const e of events) window.addEventListener(e, stop, { passive: true });
  const ro = watch && typeof ResizeObserver !== "undefined" ? new ResizeObserver(again) : null;
  if (watch) ro?.observe(watch);
  const timer = window.setTimeout(stop, ms);
  apply();
  void document.fonts?.ready.then(again);
  return stop;
}
