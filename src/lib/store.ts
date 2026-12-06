import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Theme = "light" | "sepia" | "dark";
interface Prefs {
  theme: Theme; setTheme: (t: Theme) => void;
  readingScale: number; setReadingScale: (n: number) => void;
  /** verse layers shown in the reader */
  layers: { deva: boolean; iast: boolean; synonyms: boolean; translation: boolean; purport: boolean };
  toggleLayer: (k: keyof Prefs["layers"]) => void;
}
export const usePrefs = create<Prefs>()(persist((set) => ({
  theme: "dark", setTheme: (theme) => set({ theme }),
  readingScale: 1, setReadingScale: (readingScale) => set({ readingScale: Math.min(1.5, Math.max(0.8, readingScale)) }),
  layers: { deva: true, iast: true, synonyms: true, translation: true, purport: true },
  toggleLayer: (k) => set((s) => ({ layers: { ...s.layers, [k]: !s.layers[k] } })),
}), { name: "vani-prefs" }));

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
export const useTimeLens = create<TimeLens>()(persist((set) => ({
  from: null, to: null,
  // a period that covers every year (1947–1977) is no lens: stored as one it would hide every undated record
  setLens: (from, to) => set((!from || from <= "1947-01-01") && (!to || to >= "1977-12-31") ? { from: null, to: null } : { from, to }), clearLens: () => set({ from: null, to: null }),
}), { name: "vani-lens" }));
/** True when a date falls inside the active lens (undated items pass only when no lens is set). */
export function inLens(d: string | null | undefined, lens: { from: string | null; to: string | null }) {
  if (!lens.from && !lens.to) return true;
  if (!d) return false;
  return (!lens.from || d >= lens.from) && (!lens.to || d <= lens.to);
}
