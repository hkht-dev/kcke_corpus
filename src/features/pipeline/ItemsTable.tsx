/**
 * Every stage 3 file of one collection with its stage 4 status: searchable, filterable, sortable, virtualised.
 * Each row links to the stage 3 page and to the stage 4 view. Filters live in the URL (st, q, fl, sort; by + g for the group).
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useVirtualizer } from "@tanstack/react-virtual";
import { BookOpen, Braces, Search, X } from "lucide-react";
import { Empty, ErrorState, Loading, Segmented, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fold, verseLabel } from "@/lib/refs";
import {
  S4_FLAG, S4_FLAG_LABEL, s4Bytes, s4StatusOf, s4To, useStage4Rows,
  type S4Collection, type S4FlagName, type S4Rows,
} from "@/lib/stage4";
import { KIND_PART, STATUS, StatusIcon, dateWords, stage3Route, statusSentence, useParams2 } from "./parts";

const ROW_H = 58;
type StatusFilter = "all" | "complete" | "partial" | "missing";
const SORTS: { value: string; label: string }[] = [
  { value: "order", label: "Corpus order" }, { value: "gaps", label: "Missing first" }, { value: "concepts", label: "Most concepts" },
  { value: "claims", label: "Most claims" }, { value: "bytes", label: "Largest stage 4" }, { value: "parts", label: "Most parts" },
];
const FLAG_SHORT: Record<S4FlagName, string> = {
  alias: "alias twin", empty: "empty extraction", explicit: "own file names", excluded: "not to be extracted", quarantined: "quarantined upstream", unreadable: "unreadable file", extra: "extra file", irregular: "sections absent",
};
const norm = (s: string) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();

function useHaystack(rows: S4Rows | undefined) {
  return useMemo(() => {
    if (!rows) return [];
    const { id } = rows.cols, label = rows.label;
    return id.map((x, i) => norm(`${x} ${rows.kind === "v" ? verseLabel(x) : label?.[i] ?? ""} ${rows.date?.[i] ?? ""}`));
  }, [rows]);
}

/** A text box that answers at once and writes its value to the URL a moment later (and follows the URL when it changes elsewhere). */
function useUrlText(value: string, commit: (v: string) => void, delay = 220): [string, (v: string) => void] {
  const [text, setText] = useState(value);
  const last = useRef(value);
  useEffect(() => { if (value !== last.current) { last.current = value; setText(value); } }, [value]);
  useEffect(() => {
    if (text === last.current) return;
    const t = window.setTimeout(() => { last.current = text; commit(text); }, delay);
    return () => window.clearTimeout(t);
  }, [text, delay]); // eslint-disable-line react-hooks/exhaustive-deps
  return [text, setText];
}

export function ItemsTable({ coll, by, group, onClearGroup }: { coll: S4Collection; by: string | null; group: string | null; onClearGroup: () => void }) {
  const [sp, set] = useParams2();
  const q = useStage4Rows(coll.key);
  const rows = q.data;
  const st = (["complete", "partial", "missing"].includes(sp.get("st") ?? "") ? sp.get("st") : "all") as StatusFilter;
  const [text, setText] = useUrlText(sp.get("q") ?? "", (v) => set({ q: v || null }));
  const query = useDeferredValue(text);
  const flag = (sp.get("fl") && sp.get("fl")! in S4_FLAG ? sp.get("fl") : null) as S4FlagName | null;
  const sort = SORTS.some((s) => s.value === sp.get("sort")) ? sp.get("sort")! : "order";
  const hay = useHaystack(rows);

  const groupSet = coll.groups.find((g) => g.by === by) ?? null;
  const groupIndex = useMemo(() => (group && groupSet ? groupSet.items.findIndex((it) => it[0] === group) : -1), [group, groupSet]);
  const groupLabel = useMemo(() => {
    if (groupIndex < 0 || !groupSet) return null;
    const it = groupSet.items[groupIndex], label = String(it[1]), sec = groupSet.sections?.find(([k]) => k === String(it[2]))?.[1];
    return sec && sec !== label ? `${sec} · ${label}` : label;
  }, [groupIndex, groupSet]);
  const flagsPresent = useMemo(() => {
    if (!rows) return [] as S4FlagName[];
    let all = 0;
    for (const f of rows.cols.fl) all |= f;
    return (Object.keys(S4_FLAG) as S4FlagName[]).filter((f) => (all & S4_FLAG[f]) !== 0);
  }, [rows]);

  const idx = useMemo(() => {
    if (!rows) return [] as number[];
    const c = rows.cols, gi = groupIndex >= 0 && by ? rows.gi[by] : null, nq = norm(query), want = st === "complete" ? 2 : st === "partial" ? 1 : st === "missing" ? 0 : -1, bit = flag ? S4_FLAG[flag] : 0;
    const out: number[] = [];
    for (let i = 0; i < rows.n; i++) {
      if (want >= 0 && c.st[i] !== want) continue;
      if (gi && gi[i] !== groupIndex) continue;
      if (bit && (c.fl[i] & bit) === 0) continue;
      if (nq && !hay[i].includes(nq)) continue;
      out.push(i);
    }
    if (sort !== "order") {
      const key = sort === "concepts" ? rows.counts.concepts : sort === "claims" ? rows.counts.claims : sort === "bytes" ? c.bytes : sort === "parts" ? c.exp : null;
      if (key) out.sort((a, b) => key[b] - key[a] || a - b);
      else out.sort((a, b) => c.st[a] - c.st[b] || a - b);   // gaps first
    }
    return out;
  }, [rows, st, query, flag, sort, groupIndex, by, hay]);

  const scroller = useRef<HTMLDivElement>(null);
  const virt = useVirtualizer({ count: idx.length, getScrollElement: () => scroller.current, estimateSize: () => ROW_H, overscan: 12 });
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [idx]);

  const pending = !coll.folder;
  const hasDate = !!rows?.date;
  const showParts = coll.kind !== "v" && coll.kind !== "t";   // one file per verse / letter: a parts column would only repeat the status
  const cols = "md:[grid-template-columns:var(--cols)]";
  const tracks = { "--cols": ["1.5rem", "minmax(0,1fr)", ...(hasDate ? ["8.5rem"] : []), ...(showParts ? ["5rem"] : []), "5rem", "5rem", "5.5rem", "10.5rem"].join(" ") } as CSSProperties;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <div className="max-w-full overflow-x-auto">
          <Segmented size="sm" aria-label="Stage 4 status" value={st} onChange={(v) => set({ st: v === "all" ? null : v })}
            options={[
              { value: "all", label: `All ${nf(coll.stage3Files)}` },
              { value: "complete", label: `Complete ${nf(coll.complete)}` },
              { value: "partial", label: `Partial ${nf(coll.partial)}` },
              { value: "missing", label: `${pending ? "Not extracted" : "Missing"} ${nf(coll.none)}` },
            ]} />
        </div>
        <label className="relative min-w-[12rem] flex-1 sm:max-w-xs">
          <span className="sr-only">Search {coll.label} by id or title</span>
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
          <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search id or title…" autoComplete="off" spellCheck={false} className="input h-9 pl-9 text-sm" />
        </label>
        {flagsPresent.length > 0 && (
          <label className="inline-flex items-center gap-1.5 text-xs text-muted">Only
            <select value={flag ?? ""} onChange={(e) => set({ fl: e.target.value || null })} className="h-9 rounded-xl border border-line bg-surface px-2 text-sm text-ink">
              <option value="">everything</option>
              {flagsPresent.map((f) => <option key={f} value={f} title={S4_FLAG_LABEL[f]}>{FLAG_SHORT[f]}</option>)}
            </select>
          </label>
        )}
        <label className="inline-flex items-center gap-1.5 text-xs text-muted">Sort
          <select value={sort} onChange={(e) => set({ sort: e.target.value === "order" ? null : e.target.value })} className="h-9 rounded-xl border border-line bg-surface px-2 text-sm text-ink">
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-2 flex min-h-7 flex-wrap items-center gap-2 text-sm text-muted">
        <span role="status" aria-live="polite">{rows ? <>{nf(idx.length)} of {nf(rows.n)} {coll.label.toLowerCase()} files</> : "Loading the list…"}</span>
        {groupLabel && (
          <button type="button" onClick={onClearGroup} className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft/50 px-2.5 py-0.5 text-xs font-medium text-ink hover:border-accent">
            {groupSet?.label}: {groupLabel} <X aria-hidden className="size-3" /><span className="sr-only">remove this filter</span>
          </button>
        )}
        {(st !== "all" || text || flag) && (
          <button type="button" onClick={() => { setText(""); set({ st: null, q: null, fl: null }); }} className="text-xs text-accent hover:underline">Reset filters</button>
        )}
      </div>

      {q.isError ? <div className="mt-3"><ErrorState error={q.error} title="The list of items could not be loaded." onRetry={() => q.refetch()} /></div>
        : !rows ? <Loading label={`Loading ${nf(coll.stage3Files)} items…`} />
          : idx.length === 0 ? <Empty icon={<Search />} title="Nothing matches" className="py-10">No {coll.label.toLowerCase()} file fits these filters.</Empty>
            : (
              <div role="table" aria-label={`${coll.label}: stage 3 files and their stage 4 status`} aria-rowcount={idx.length + 1} className="card mt-3 min-w-0 overflow-hidden">
                <div role="row" style={tracks} className={cn("hidden items-center gap-3 border-b border-line bg-raised/60 px-4 py-2 text-xs font-medium uppercase tracking-wide text-faint md:grid", cols)}>
                  <span role="columnheader"><span className="sr-only">Status</span></span>
                  <span role="columnheader">Stage 3 file</span>
                  {hasDate && <span role="columnheader">Date</span>}
                  {showParts && <span role="columnheader" className="text-right">{coll.partPlural}</span>}
                  <span role="columnheader" className="text-right">Concepts</span>
                  <span role="columnheader" className="text-right">Claims</span>
                  <span role="columnheader" className="text-right">Stage 4 size</span>
                  <span role="columnheader" className="text-right">Open</span>
                </div>
                <div ref={scroller} tabIndex={0} aria-label="Items (scrollable)" className="scrollbar-thin overflow-y-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring" style={{ height: Math.min(idx.length * ROW_H, 620) }}>
                  <div style={{ height: virt.getTotalSize(), position: "relative" }}>
                    {virt.getVirtualItems().map((v) => {
                      const i = idx[v.index], c = rows.cols, id = c.id[i];
                      const status = s4StatusOf(rows.collection, c.found[i], c.exp[i], !!rows.folder);
                      const label = rows.kind === "v" ? verseLabel(id) : rows.label?.[i] || "";
                      const route3 = stage3Route(rows.kind, id, rows.books && rows.bo ? rows.books[rows.bo[i]] : null);
                      const flags = (Object.keys(S4_FLAG) as S4FlagName[]).filter((f) => (c.fl[i] & S4_FLAG[f]) !== 0 && f !== "explicit");
                      const partsWords = c.exp[i] ? `${nf(c.found[i])}/${nf(c.exp[i])}` : "–";
                      return (
                        <div key={id} role="row" aria-rowindex={v.index + 2}
                          className={cn("absolute inset-x-0 top-0 grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-line px-4 text-sm hover:bg-raised/50", cols)}
                          style={{ ...tracks, height: ROW_H, transform: `translateY(${v.start}px)` }}>
                          <span role="cell"><StatusIcon status={status} title={`${STATUS[status].label}. ${statusSentence(rows.kind, status, c.found[i], c.exp[i])}`} /></span>
                          <span role="cell" className="min-w-0">
                            <Link to={s4To.item(rows.kind, id)} className="block truncate font-medium text-ink underline-offset-4 hover:text-accent hover:underline" title={id}>
                              {label && rows.kind !== "v" ? label : id}
                            </Link>
                            <span className="block truncate text-xs text-faint">
                              {label && rows.kind !== "v" ? <span className="font-mono">{id}</span> : label}
                              <span className="md:hidden">{label ? " · " : ""}{c.exp[i] > 1 ? `${partsWords} ${KIND_PART[rows.kind][1]} · ` : ""}{c.found[i] ? s4Bytes(c.bytes[i]) : STATUS[status].short.toLowerCase()}</span>
                              {flags.length > 0 && <span className="text-muted"> · {flags.map((f) => FLAG_SHORT[f]).join(", ")}</span>}
                            </span>
                          </span>
                          {hasDate && <span role="cell" className="hidden truncate text-muted md:block">{dateWords(rows.date?.[i])}</span>}
                          {showParts && <span role="cell" className="hidden text-right tabular-nums text-muted md:block">{partsWords}</span>}
                          <span role="cell" className="hidden text-right tabular-nums text-muted md:block">{c.found[i] ? nf(rows.counts.concepts[i]) : "–"}</span>
                          <span role="cell" className="hidden text-right tabular-nums text-muted md:block">{c.found[i] ? nf(rows.counts.claims[i]) : "–"}</span>
                          <span role="cell" className="hidden text-right tabular-nums text-muted md:block">{c.found[i] ? s4Bytes(c.bytes[i]) : "–"}</span>
                          <span role="cell" className="flex items-center justify-end gap-1">
                            {route3 && (
                              <Link to={route3} aria-label={`Stage 3 page of ${id}`} title="Open the stage 3 page" className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted outline-none hover:bg-raised hover:text-accent focus-visible:ring-2 focus-visible:ring-ring">
                                <BookOpen aria-hidden className="size-3.5" /><span className="hidden md:inline">Stage 3</span>
                              </Link>
                            )}
                            <Link to={s4To.item(rows.kind, id)} aria-label={`Stage 4 view of ${id}`} title="Open the stage 4 view" className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-muted outline-none hover:bg-raised hover:text-accent focus-visible:ring-2 focus-visible:ring-ring">
                              <Braces aria-hidden className="size-3.5" /><span className="hidden md:inline">Stage 4</span>
                            </Link>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
    </div>
  );
}
