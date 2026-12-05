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
