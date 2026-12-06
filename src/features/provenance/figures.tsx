/* The figures of the provenance pages (About, What's new, source browser, Data files): every number is read from the
 * generated indexes or the coverage tables — none is typed in — and is drawn through <Fig>, which states what it counts
 * (`data-fig`) and its exact value (`data-value`). scripts/qa/flows/audit-provenance.mjs reads those marks and checks
 * each figure against the files on disk (review finding A10c-02: the About page had counted every person and every
 * place for the letters). */
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJSON, indexUrl } from "@/lib/data";
import type { Figures, SyncEntry } from "@/lib/types";
import { compact, nf } from "@/components/ui";
import { cn } from "@/lib/cn";

/** One figure from the data. `k` names what it counts (the check script knows every name); while the data loads a dash
 *  stands in its place — never a 0. `fmt` "compact" writes 1.8M (the exact value stays in data-value); "year" writes
 *  the digits alone (1977, not 1,977). */
export function Fig({ k, v, fmt = "n", className, title }: { k: string; v: number | null | undefined; fmt?: "n" | "compact" | "year"; className?: string; title?: string }) {
  if (v == null || !Number.isFinite(v)) return <span className={className} data-fig={k} data-pending="">—</span>;
  return <span className={cn("tabular-nums", className)} data-fig={k} data-value={v} title={title}>{fmt === "compact" ? compact(v) : fmt === "year" ? String(v) : nf(v)}</span>;
}

/** "1 file" · "2 files" with the number drawn as a figure. */
export function FigN({ k, v, one, many, className }: { k: string; v: number | null | undefined; one: string; many: string; className?: string }): ReactNode {
  return <><Fig k={k} v={v} className={className} /> {v === 1 ? one : many}</>;
}

/** An index file that may not exist yet (a generator that is not run everywhere): null on 404 or HTML fallback. */
async function optionalJSON<R>(path: string): Promise<R | null> {
  const r = await fetch(indexUrl(path));
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${r.status} ${indexUrl(path)}`);
  if ((r.headers.get("content-type") ?? "").includes("text/html")) return null;   // an SPA host answers unknown paths with the app
  return (await r.json()) as R;
}
const useOptional = <R,>(path: string, enabled = true) =>
  useQuery({ queryKey: ["index-optional", path], queryFn: () => optionalJSON<R>(path), enabled, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });

/** Whether the index on the server was written by the generator that also writes figures.json, unresolved.json and
 *  source_notes.json (scripts/build_index.py, the same run adds counts.songs to manifest.json). They are asked for only then:
 *  a request that answers 404 counts as a fault in the page tests. */
export const hasFiguresFile = (m: { counts: { songs?: number } } | undefined) => m?.counts?.songs !== undefined;
/** index/figures.json — every headline number with what it counts. Until the index is rebuilt with it, the pages
 *  compute the same figures from the other indexes. */
export const useFiguresFile = (enabled = true) => useOptional<Figures>("figures.json", enabled);
/** index/changelog_stage4.json — the syncs of the knowledge files (same shape as changelog.json). */
export const useChangelogStage4 = () => useOptional<SyncEntry[]>("changelog_stage4.json");
/** index/build_state.json — when each generated layer was last built, and from which inputs. */
/** public/index/build_state.json (scripts/build_all.py): per layer its input key; since 6 Dec 2026 also `from` (the mirror
 *  commits its files are made from) and `check` (the validator that passed before it was recorded). No times on purpose. */
export interface BuildState { [layer: string]: { key?: string; marked?: boolean; from?: { texts?: string; knowledge?: string }; check?: { by: string; ok: boolean } } }
export const useBuildState = (enabled = true) => useOptional<BuildState>("build_state.json", enabled);
/** kg/SOURCE.json — the stage 4 commit the knowledge digest was built from. */
export const useKgSource = (enabled = true) =>
  useQuery({ queryKey: ["kg-source"], enabled, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1,
    queryFn: async () => { try { return await getJSON<{ repo: string; commit: string; path: string; generatedAt: string }>("/kg/SOURCE.json"); } catch { return null; } } });

/** The UTC day of an ISO time ("2026-12-06T02:00:25+05:30" → "2026-12-05"): the provenance pages give every time in
 *  UTC, so a commit is never dated after the sync that copied it. */
export function utcDay(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? iso.slice(0, 10) : new Date(t).toISOString().slice(0, 10);
}

/** The value of a figure of figures.json, when that file is there. */
export function figureOf(f: Figures | null | undefined, key: string): number | undefined {
  const v = f?.figures?.[key]?.value;
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}
