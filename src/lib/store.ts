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
  window.addEventListener("storage", (e) => { if (name && e.key === name) void p.rehydrate(); });
}
shareAcrossTabs(usePrefs.persist);
shareAcrossTabs(useTimeLens.persist);
/** True when a date falls inside the active lens (undated items pass only when no lens is set). */
export function inLens(d: string | null | undefined, lens: { from: string | null; to: string | null }) {
  if (!lens.from && !lens.to) return true;
  if (!d) return false;
  return (!lens.from || d >= lens.from) && (!lens.to || d <= lens.to);
}
