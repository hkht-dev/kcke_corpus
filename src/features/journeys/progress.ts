/* Reading progress for the guided journeys, kept in this browser only (localStorage key "vani-journeys").
   Visited stops are stored by stop id — not by position — so progress survives a re-sync that inserts or
   removes stops. */
import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Journey } from "./definitions";

export const STORAGE_KEY = "vani-journeys";
/** v: visited stop ids · t: last activity (ms since epoch) */
export interface Entry { v: string[]; t: number }
interface ProgressState {
  p: Record<string, Entry>;
  mark: (slug: string, id: string) => void;
  toggle: (slug: string, id: string) => void;
  reset: (slug: string) => void;
  /** Put back an entry that `reset` removed (the Undo of the journey page); stops marked meanwhile are kept. */
  restore: (slug: string, entry: Entry) => void;
}
export const useProgress = create<ProgressState>()(persist((set) => ({
  p: {},
  mark: (slug, id) => set((s) => {
    const e = s.p[slug];
    if (e?.v.includes(id)) return s;
    return { p: { ...s.p, [slug]: { v: [...(e?.v ?? []), id], t: Date.now() } } };
  }),
  toggle: (slug, id) => set((s) => {
    const e = s.p[slug]; const has = !!e?.v.includes(id);
    const v = has ? e!.v.filter((x) => x !== id) : [...(e?.v ?? []), id];
    const p = { ...s.p };
    if (v.length) p[slug] = { v, t: Date.now() }; else delete p[slug];
    return { p };
  }),
  reset: (slug) => set((s) => {
    if (!s.p[slug]) return s;
    const p = { ...s.p }; delete p[slug];
    return { p };
  }),
  restore: (slug, entry) => set((s) => {
    const now = s.p[slug]?.v ?? [];
    return { p: { ...s.p, [slug]: { v: now.length ? [...new Set([...entry.v, ...now])] : entry.v, t: Date.now() } } };
  }),
}), { name: STORAGE_KEY, version: 1 }));

// Stops are often opened in other tabs: keep every tab's progress in step.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => { if (e.key === STORAGE_KEY) void useProgress.persist.rehydrate(); });
}

const NONE: string[] = [];
/** The set of visited stop ids of one journey. */
export function useVisited(slug: string): Set<string> {
  const v = useProgress((s) => s.p[slug]?.v ?? NONE);
  return useMemo(() => new Set(v), [v]);
}
/** How far a journey has been read; counts only ids that are still stops of the journey. */
export function progressOf(j: Journey, visited: Set<string> | string[] | undefined): { done: number; total: number; next: number; ratio: number } {
  const total = j.stops.length;
  if (!visited || (Array.isArray(visited) ? !visited.length : !visited.size)) return { done: 0, total, next: total ? 0 : -1, ratio: 0 };
  const set = Array.isArray(visited) ? new Set(visited) : visited;
  let done = 0; let next = -1;
  for (let i = 0; i < total; i++) { if (set.has(j.stops[i].id)) done++; else if (next < 0) next = i; }
  return { done, total, next, ratio: total ? done / total : 0 };
}
