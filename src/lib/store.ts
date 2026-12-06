import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Theme = "light" | "sepia" | "dark";
const THEMES: readonly unknown[] = ["light", "sepia", "dark"];
interface Prefs {
  theme: Theme; setTheme: (t: Theme) => void;
  readingScale: number; setReadingScale: (n: number) => void;
  /** verse layers shown in the reader */
  layers: { deva: boolean; iast: boolean; synonyms: boolean; translation: boolean; purport: boolean };
  toggleLayer: (k: keyof Prefs["layers"]) => void;
}
const scaleOf = (n: number) => Math.min(1.5, Math.max(0.8, n));
/** What storage holds may be damaged or older than this code: it is taken only where it is a value the setting can have
 *  (A3a-21) — anything else keeps the default, as text that is not JSON already did. */
const asObject = (x: unknown): Record<string, unknown> => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});
export const usePrefs = create<Prefs>()(persist((set) => ({
  theme: "dark", setTheme: (theme) => set({ theme }),
  readingScale: 1, setReadingScale: (readingScale) => set({ readingScale: scaleOf(readingScale) }),
  layers: { deva: true, iast: true, synonyms: true, translation: true, purport: true },
  toggleLayer: (k) => set((s) => ({ layers: { ...s.layers, [k]: !s.layers[k] } })),
}), {
  name: "vani-prefs",
  merge: (stored, cur) => {
    const s = asObject(stored), sl = asObject(s.layers), layers = { ...cur.layers };
    for (const k of Object.keys(layers) as (keyof Prefs["layers"])[]) { const v = sl[k]; if (typeof v === "boolean") layers[k] = v; }
    return {
      ...cur, layers,
      theme: THEMES.includes(s.theme) ? (s.theme as Theme) : cur.theme,
      readingScale: typeof s.readingScale === "number" && Number.isFinite(s.readingScale) ? scaleOf(s.readingScale) : cur.readingScale,
    };
  },
}));

interface Ui {
  /** verse shown in the global side drawer (canonical id) */
  drawerVerse: string | null; openVerse: (id: string) => void; closeVerse: () => void;
  paletteOpen: boolean; setPaletteOpen: (o: boolean) => void;
}
export const useUi = create<Ui>((set) => ({
  drawerVerse: null, openVerse: (id) => set({ drawerVerse: id }), closeVerse: () => set({ drawerVerse: null }),
  paletteOpen: false, setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
}));

/** The global "time lens": a period that every explorer (talks, letters, Q&A, people, timeline) honours when set. */
interface TimeLens {
  from: string | null; to: string | null;           // ISO dates (inclusive), null = open
  setLens: (from: string | null, to: string | null) => void; clearLens: () => void;
}
// a period that covers every year (1947–1977) is no lens: stored as one it would hide every undated record
const everyYear = (from: string | null, to: string | null) => (!from || from <= "1947-01-01") && (!to || to >= "1977-12-31");
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
/** A stored end of the period: null (open), a day "YYYY-MM-DD", or undefined where the value is neither. */
const endOf = (x: unknown) => (x == null ? null : typeof x === "string" && DAY.test(x) ? x : undefined);
export const useTimeLens = create<TimeLens>()(persist((set) => ({
  from: null, to: null,
  setLens: (from, to) => set(everyYear(from, to) ? { from: null, to: null } : { from, to }), clearLens: () => set({ from: null, to: null }),
}), {
  name: "vani-lens",
  // a damaged or older stored lens is no lens (A3a-21): not a day ('abc', a number), or a period that runs backwards,
  // once gave "Showing All years only" over empty lists, or "1 Jan 1975 – 1 Jan 1970"
  merge: (stored, cur) => {
    const s = asObject(stored), from = endOf(s.from), to = endOf(s.to);
    if (from === undefined || to === undefined || (from && to && from > to) || everyYear(from, to)) return { ...cur, from: null, to: null };
    return { ...cur, from, to };
  },
}));

/** Every tab shares the settings and the lens: a change made in one tab is taken up by the others at once (the
 *  'storage' event), not at their next reload — before, two tabs showed different periods and the last one to write won
 *  silently (A3a-12). Taking it up writes nothing back. */
function shareAcrossTabs(p: { getOptions: () => { name?: string }; rehydrate: () => Promise<void> | void }) {
  if (typeof window === "undefined") return;
  const name = p.getOptions().name;
  window.addEventListener("storage", (e) => {
    if (!name || e.key !== name) return;
    quiet++;                                    // another tab's change is not a step of this tab's history (below)
    void Promise.resolve(p.rehydrate()).finally(() => { quiet--; });
  });
}
shareAcrossTabs(usePrefs.persist);
shareAcrossTabs(useTimeLens.persist);

/*
 * Back undoes a change of period (A3a-19). A change of the lens made in this tab — the panel's Apply, Clear, "Move the
 * lens here", the palette — adds a step to the tab's history: the entry the reader is on keeps the period it had, and a
 * new entry with the same address (and the same router key, so the page, its scroll place and its title are untouched)
 * holds the new one. Back returns to the earlier period on the same page; Forward brings the later one again; one more
 * Back leaves the page as before. The router never sees the new entry being made (no page change, no scroll to the top);
 * a Back or Forward between two entries of the same page reaches it as an ordinary return to that page, and
 * useLensSteps (mounted once, in Layout) then puts that entry's period back.
 * No step is made for a change this tab did not ask for (another tab's, taken up through 'storage'; Back's own), for a
 * shared link's period (`?lens=` still in the address: Back leaves the page the link opened, the link's note has Undo),
 * or when the reader has gone to another page before the step could be written. While a layer of the phone layout (the
 * lens panel, the palette: components/ui.tsx "Back closes a layer") still has its own entry on top, the step waits until
 * that entry has gone, so that Back closes a layer first and undoes the period after. The lens is still one for every
 * tab (A3a-12): Back in one tab changes it for all, as any other change does.
 */
const STEP = "vaniLens";                 // the period of a history entry, in its state
const LAYER = "vaniLayer";               // a layer's own entry (components/ui.tsx, LAYER)
type Period = { from: string | null; to: string | null };
let quiet = 0;                           // > 0: the change under way is not the reader's own step in this tab
let routerKey: string | null = null;     // the router's key of the page shown (useLensSteps); null: not mounted
let pending: { prev: Period; next: Period; key: unknown; tries: number; timer: number } | null = null;
const entry = (): Record<string, unknown> => asObject(typeof window === "undefined" ? null : window.history.state);
/** the key the router gives an entry: its own, or "default" for the first entry of a tab (react-router) */
const keyOf = (st: Record<string, unknown>) => (typeof st.key === "string" ? st.key : "default");
const periodOf = (x: unknown): Period | null => {
  const s = asObject(x), from = endOf(s.from), to = endOf(s.to);
  if (from === undefined || to === undefined || (from && to && from > to)) return null;
  return everyYear(from, to) ? { from: null, to: null } : { from, to };
};
/** The period an entry holds, as text to compare ("" for none). */
const stepOf = (st: Record<string, unknown>) => (STEP in st ? JSON.stringify(periodOf(st[STEP])) : "");
/** The period of the entry shown. A step back between two entries that hold the same period is no step of the lens: it
 *  is a layer of the phone layout going (its entry is a copy of the page's: components/ui.tsx), whichever of the two
 *  hears the step back first, and the period chosen meanwhile stays. */
let here = stepOf(entry());
function takeStep() {
  const p = pending;
  if (!p) return;
  const st = entry();
  // another page now (or the router on its way to one): no step
  if (routerKey == null || keyOf(st) !== p.key || keyOf(st) !== routerKey) { pending = null; return; }
  if (LAYER in st) {                                   // a layer's own entry still on top: wait until it has gone
    if (++p.tries > 60) { pending = null; return; }    // (3 s: a layer that stays open keeps the change without a step)
    p.timer = window.setTimeout(takeStep, 50);
    return;
  }
  pending = null;
  if (p.prev.from === p.next.from && p.prev.to === p.next.to) return;
  const base = { ...st };
  delete base[LAYER];
  const idx = typeof st.idx === "number" ? st.idx : 0;
  try {
    window.history.replaceState({ ...base, [STEP]: p.prev }, "");
    window.history.pushState({ ...base, idx: idx + 1, [STEP]: p.next }, "");
    here = stepOf(entry());
  } catch { /* the history cannot be written: the change stands, without a step */ }
}
if (typeof window !== "undefined") {
  useTimeLens.subscribe((s, was) => {
    if (quiet || routerKey == null || (s.from === was.from && s.to === was.to)) return;
    // a change made as the address changes — a shared link's period (TimeLens.tsx replaces the address, then sets the
    // lens), or a page that moves on and sets the lens — is part of that move, not a step of its own
    if (keyOf(entry()) !== routerKey || new URLSearchParams(window.location.search).has("lens")) return;
    // several changes in one moment make one step, from the period before the first to the period after the last
    if (pending) window.clearTimeout(pending.timer);
    else pending = { prev: { from: was.from, to: was.to }, next: { from: s.from, to: s.to }, key: keyOf(entry()), tries: 0, timer: 0 };
    pending.next = { from: s.from, to: s.to };
    pending.timer = window.setTimeout(takeStep, 0);
  });
}
/** Back or Forward between two entries of the same page (the step entries share the router's key; the router itself
 *  sees nothing change: same address, same key, same state): that entry's period is put back. A step back that closes a
 *  layer of the phone layout is stopped by components/ui.tsx — or, where it arrives here first, is known by `here`. */
function stepBack(e: PopStateEvent) {
  const st = asObject(e.state), left = here;
  here = stepOf(st);
  // not a step of the lens: an entry without a period, a layer going (the same period), or another page (the router's)
  if (routerKey == null || !here || here === left || keyOf(st) !== routerKey) return;
  const p = periodOf(st[STEP]), lens = useTimeLens.getState();
  if (!p || (p.from === lens.from && p.to === lens.to)) return;
  if (pending) { window.clearTimeout(pending.timer); pending = null; }
  quiet++;
  try { lens.setLens(p.from, p.to); } finally { quiet--; }
}
if (typeof window !== "undefined") window.addEventListener("popstate", stepBack);
/** Mounted once, in the site's Layout: keeps the router's key of the page shown, which tells a step of the lens on the
 *  same page from a return to another page. */
export function useLensSteps(): void {
  const key = useLocation().key;
  useLayoutEffect(() => { routerKey = key; here = stepOf(entry()); }, [key]);
  useLayoutEffect(() => () => { routerKey = null; }, []);
}
/** True when a date falls inside the active lens (undated items pass only when no lens is set). */
export function inLens(d: string | null | undefined, lens: { from: string | null; to: string | null }) {
  if (!lens.from && !lens.to) return true;
  if (!d) return false;
  return (!lens.from || d >= lens.from) && (!lens.to || d <= lens.to);
}
