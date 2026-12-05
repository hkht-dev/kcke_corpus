import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { motion } from "framer-motion";
import { ArrowDownWideNarrow, BookOpenText, Clock, MapPin, MessageCircleQuestion, Search, Users, X } from "lucide-react";
import { useLectures } from "@/lib/data";
import { catLabel, fmtDate, fold, to } from "@/lib/refs";
import { inLens, useTimeLens } from "@/lib/store";
import type { LectureStub } from "@/lib/types";
import { Empty, ErrorState, Loading, Page, PageHeader, compact, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { YearCategoryChart } from "./YearCategoryChart";
import { COLS, COL_SHORT, byDate, catColor, colColor, matchesCat, readMins, readTime, yearOf } from "./lib";

interface Prep { l: LectureStub; hay: string; y: string }
type Skip = "col" | "cat" | "y" | "place" | "qa";
const SORTS: Record<string, { label: string; cmp: (a: LectureStub, b: LectureStub) => number }> = {
  date: { label: "Oldest first", cmp: byDate },
  "-date": { label: "Newest first", cmp: (a, b) => (b.d ?? "0000").localeCompare(a.d ?? "0000") || a.id.localeCompare(b.id) },
  "-len": { label: "Longest first", cmp: (a, b) => b.wc - a.wc || byDate(a, b) },
  len: { label: "Shortest first", cmp: (a, b) => a.wc - b.wc || byDate(a, b) },
};

function Facet({ active, onClick, children, count, dot, disabled }: { active: boolean; onClick: () => void; children: ReactNode; count?: number; dot?: string; disabled?: boolean }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} disabled={disabled && !active}
      className={cn("chip shrink-0 !py-1 transition-colors", active ? "!border-accent !bg-accent-soft !text-ink" : "hover:border-faint hover:text-ink", disabled && !active && "opacity-40")}>
      {dot && <span className="size-2 rounded-full" style={{ background: dot }} />}
      {children}
      {count != null && <span className="tabular-nums text-faint">{nf(count)}</span>}
    </button>
  );
}

function Row({ l, maxWc }: { l: LectureStub; maxWc: number }) {
  return (
    <Link to={to.lecture(l.id)} className="group flex items-stretch gap-3 rounded-2xl border border-transparent px-2 py-3 transition-colors hover:border-line hover:bg-surface sm:gap-5 sm:px-4">
      <div className="w-[4.25rem] shrink-0 pt-0.5 text-right font-sans sm:w-24">
        {l.d ? (
          <>
            <div className="text-sm font-semibold tabular-nums text-ink">{fmtDate(l.d, { day: "numeric", month: "short" })}</div>
            <div className="text-xs tabular-nums text-faint">{l.d.slice(0, 4)}</div>
          </>
        ) : <div className="text-xs text-faint">Undated</div>}
      </div>
      <span className="w-1 shrink-0 rounded-full" style={{ background: catColor(l.cat) }} aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 font-display text-[1.05rem] font-medium leading-snug text-ink group-hover:text-accent sm:line-clamp-1 sm:text-lg">{l.t}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {l.loc && <span className="inline-flex items-center gap-1"><MapPin className="size-3 text-faint" />{l.loc}</span>}
          <span className="chip !px-2 !py-0 !text-[11px]"><span className="size-1.5 rounded-full" style={{ background: catColor(l.cat) }} />{catLabel(l.cat)}</span>
          {l.qa && <span className="inline-flex items-center gap-1 text-ink"><MessageCircleQuestion className="size-3 text-convo" />Q&amp;A</span>}
          {l.sp.length > 0 && <span className="inline-flex items-center gap-1"><Users className="size-3 text-faint" />{l.sp.length} other {l.sp.length === 1 ? "voice" : "voices"}</span>}
          <span className="inline-flex items-center gap-1 sm:hidden"><Clock className="size-3 text-faint" />{readTime(l.wc)}</span>
          {l.refs.length > 0 && <span className="inline-flex items-center gap-1 sm:hidden"><BookOpenText className="size-3 text-faint" />{l.refs.length}</span>}
        </div>
      </div>
      <div className="hidden w-40 shrink-0 flex-col items-end justify-center gap-1 font-sans text-xs sm:flex">
        <div className="tabular-nums text-ink"><span className="font-semibold">{readTime(l.wc)}</span> <span className="text-faint">· {nf(l.wc)} words</span></div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-line" aria-hidden><div className="ml-auto h-full rounded-full bg-lectures/70" style={{ width: `${Math.max(2, (l.wc / maxWc) * 100)}%` }} /></div>
        <div className="tabular-nums text-muted">{l.refs.length ? `${l.refs.length} verse${l.refs.length === 1 ? "" : "s"} cited` : <span className="text-faint">no verses cited</span>}</div>
      </div>
    </Link>
  );
}

export default function LecturesPage() {
  const lectures = useLectures();
  const lens = useTimeLens();
  const [sp, setSp] = useSearchParams();
  const col = sp.get("col"), cat = sp.get("cat"), year = sp.get("y"), place = sp.get("place"), qa = sp.get("qa") === "1";
  const sort = SORTS[sp.get("sort") ?? ""] ? sp.get("sort")! : "date";
  const urlQ = sp.get("q") ?? "";
  const [text, setText] = useState(urlQ);
  useEffect(() => { setText(urlQ); }, [urlQ]);
  const set = (patch: Record<string, string | null>) =>
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) { if (v == null || v === "") n.delete(k); else n.set(k, v); }
      return n;
    }, { replace: true, preventScrollReset: true });
  const q = useDeferredValue(text);

  const prepared = useMemo<Prep[]>(() => (lectures.data ?? []).map((l) => ({ l, hay: fold(`${l.t} ${l.loc ?? ""} ${catLabel(l.cat)} ${l.id.replace(/_/g, " ")}`), y: yearOf(l.d) })), [lectures.data]);
  const lensFrom = lens.from, lensTo = lens.to;

  const view = useMemo(() => {
    const terms = fold(q).split(/\s+/).filter(Boolean);
    const lensed = { from: lensFrom, to: lensTo };
    const base = prepared.filter((r) => inLens(r.l.d, lensed) && terms.every((t) => r.hay.includes(t)));
    const pass = (r: Prep, skip: Skip[] = []) =>
      (skip.includes("col") || !col || r.l.col === col) &&
      (skip.includes("cat") || !cat || matchesCat(r.l.cat, cat)) &&
      (skip.includes("y") || !year || r.y === year) &&
      (skip.includes("place") || !place || r.l.place === place) &&
      (skip.includes("qa") || !qa || r.l.qa);
    const tally = (skip: Skip, key: (r: Prep) => string | null) => {
      const m = new Map<string, number>();
      for (const r of base) { if (!pass(r, [skip])) continue; const k = key(r); if (k != null) m.set(k, (m.get(k) ?? 0) + 1); }
      return m;
    };
    const rows = base.filter((r) => pass(r)).map((r) => r.l).sort(SORTS[sort].cmp);
    const placeNames = new Map<string, string>();
    for (const r of prepared) if (r.l.place && r.l.loc && !placeNames.has(r.l.place)) placeNames.set(r.l.place, r.l.loc);
    return {
      rows,
      chartRows: base.filter((r) => pass(r, ["y", "cat"])).map((r) => r.l),
      cols: tally("col", (r) => r.l.col),
      cats: [...tally("cat", (r) => r.l.cat)].sort((a, b) => b[1] - a[1]),
      years: tally("y", (r) => r.y),
      places: [...tally("place", (r) => r.l.place)].sort((a, b) => b[1] - a[1]),
      qaCount: base.filter((r) => pass(r, ["qa"]) && r.l.qa).length,
      placeNames,
      words: 0,
    };
  }, [prepared, q, col, cat, year, place, qa, sort, lensFrom, lensTo]);
  const rows = view.rows;
  const words = useMemo(() => rows.reduce((a, l) => a + l.wc, 0), [rows]);
  const maxWc = useMemo(() => rows.reduce((a, l) => Math.max(a, l.wc), 1), [rows]);
  const allYears = useMemo(() => [...new Set(prepared.map((r) => r.y))].sort(), [prepared]);
  const topPlaces = view.places.slice(0, 8);
  const placeMax = topPlaces[0]?.[1] ?? 1;
  const activeCount = [col, cat, year, place, qa ? "1" : null, urlQ || null].filter(Boolean).length;
  const clear = () => { setText(""); set({ q: null, col: null, cat: null, y: null, place: null, qa: null }); };

  /* ----- virtualised list, scrolling with the window ----- */
  const listRef = useRef<HTMLDivElement>(null);
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const m = Math.round(el.getBoundingClientRect().top + window.scrollY);
    if (Math.abs(m - margin) > 1) setMargin(m);
  });
  const virt = useWindowVirtualizer({ count: rows.length, estimateSize: () => 78, overscan: 10, scrollMargin: margin });

  if (lectures.isLoading) return <Page><Loading label="Loading 3,854 talks…" /></Page>;
  if (lectures.isError || !lectures.data) {
    return <Page><PageHeader eyebrow="Talks" title="Lectures & conversations" /><ErrorState error={lectures.error ?? "The talk index is not available yet."} /></Page>;
  }

  return (
    <Page wide>
      <PageHeader
        eyebrow="Talks · 1966–1977"
        title="Lectures & conversations"
        lede={<>Every recorded class, morning walk, room conversation, interview and address — {nf(lectures.data.length)} transcripts you can filter by year, occasion and place, then read as dialogue.</>}
        actions={<Link to={to.qa()} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm text-muted hover:border-accent hover:text-accent"><MessageCircleQuestion className="size-4" />Questions people asked</Link>}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="card min-w-0 p-4 sm:p-5 lg:col-span-2" aria-label="Talks per year">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-ink">When he spoke</h2>
            <p className="text-xs text-muted">Talks per year by occasion{col || place || qa || q ? " · within your other filters" : ""}</p>
          </div>
          <YearCategoryChart rows={view.chartRows} year={year} cat={cat} onPick={(y, c) => set({ y, cat: c })} />
        </motion.section>

        <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.06 }} className="card flex min-w-0 flex-col p-4 sm:p-5" aria-label="Places with the most talks">
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-ink">Where he spoke</h2>
            <Link to={to.globe()} className="text-xs text-muted hover:text-accent">Globe →</Link>
          </div>
          {topPlaces.length === 0 && <p className="text-sm text-muted">No located talks match these filters.</p>}
          <ol className="space-y-1">
            {topPlaces.map(([slug, n], i) => (
              <li key={slug}>
                <button type="button" aria-pressed={place === slug} onClick={() => set({ place: place === slug ? null : slug })}
                  title={`Show talks given in ${view.placeNames.get(slug) ?? slug}`}
                  className={cn("group grid w-full grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-raised", place === slug && "bg-accent-soft")}>
                  <span className="text-[11px] tabular-nums text-faint">{i + 1}</span>
                  <span className="truncate text-sm text-ink group-hover:text-accent">{view.placeNames.get(slug) ?? slug}</span>
                  <span className="text-xs tabular-nums text-muted">{nf(n)}</span>
                  <span className="col-start-2 col-end-4 h-1 overflow-hidden rounded-full bg-line" aria-hidden><span className="block h-full rounded-full bg-lectures" style={{ width: `${(n / placeMax) * 100}%` }} /></span>
                </button>
              </li>
            ))}
          </ol>
          {view.places.length > 8 && <p className="mt-auto pt-3 text-xs text-faint">and {nf(view.places.length - 8)} more places — use the place filter below.</p>}
        </motion.section>
      </div>

      {/* search + sort stay within reach while scrolling */}
      <div className="sticky top-14 z-20 -mx-4 mt-6 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 basis-64">
            <span className="sr-only">Filter talks by title or place</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
            <input type="search" value={text} onChange={(e) => { setText(e.target.value); set({ q: e.target.value }); }} placeholder="Filter by title or place — try “vrndavana” or “morning walk”"
              className="w-full rounded-full border border-line bg-surface py-2 pl-10 pr-9 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none [&::-webkit-search-cancel-button]:hidden" />
            {text && <button type="button" aria-label="Clear text filter" onClick={() => { setText(""); set({ q: null }); }} className="absolute right-2.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-faint hover:text-ink"><X className="size-3.5" /></button>}
          </label>
          <label className="flex items-center gap-1.5 rounded-full border border-line bg-surface py-1 pl-3 pr-1 text-sm text-muted">
            <ArrowDownWideNarrow className="size-4" /><span className="sr-only">Sort</span>
            <select value={sort} onChange={(e) => set({ sort: e.target.value === "date" ? null : e.target.value })} className="rounded-full bg-transparent py-1 pr-1 text-sm text-ink focus:outline-none">
              {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
          </label>
          <div className="ml-auto text-sm tabular-nums text-muted" aria-live="polite">
            <span className="font-semibold text-ink">{nf(rows.length)}</span> {rows.length === 1 ? "talk" : "talks"}
            <span className="hidden sm:inline"> · {compact(words)} words · ≈ {nf(Math.round(readMins(words) / 60))} h of reading</span>
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        <div className="scrollbar-thin -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Collection and Q&A">
          {COLS.map((c) => <Facet key={c} active={col === c} onClick={() => set({ col: col === c ? null : c })} count={view.cols.get(c) ?? 0} dot={colColor(c)} disabled={!view.cols.get(c)}>{COL_SHORT[c]}</Facet>)}
          <span className="mx-1 w-px shrink-0 self-stretch bg-line" />
          <Facet active={qa} onClick={() => set({ qa: qa ? null : "1" })} count={view.qaCount} disabled={!view.qaCount}><MessageCircleQuestion className="size-3.5 text-convo" />Has Q&amp;A</Facet>
          <span className="mx-1 w-px shrink-0 self-stretch bg-line" />
          <label className="chip shrink-0 !py-0.5 !pr-1">
            <MapPin className="size-3.5" /><span className="sr-only">Place</span>
            <select value={place ?? ""} onChange={(e) => set({ place: e.target.value || null })} className="max-w-44 bg-transparent py-0.5 text-xs text-ink focus:outline-none">
              <option value="">Any place</option>
              {view.places.map(([slug, n]) => <option key={slug} value={slug}>{view.placeNames.get(slug) ?? slug} ({n})</option>)}
            </select>
          </label>
        </div>
        <div className="scrollbar-thin -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Year">
          {allYears.map((y) => <Facet key={y} active={year === y} onClick={() => set({ y: year === y ? null : y })} count={view.years.get(y) ?? 0} disabled={!view.years.get(y)}>{y === "undated" ? "Undated" : y}</Facet>)}
        </div>
        <div className="scrollbar-thin -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Category">
          {cat === "other" && <Facet active onClick={() => set({ cat: null })} dot={catColor("other")}>Other occasions</Facet>}
          {view.cats.map(([c, n]) => <Facet key={c} active={cat === c} onClick={() => set({ cat: cat === c ? null : c })} count={n} dot={catColor(c)}>{catLabel(c)}</Facet>)}
        </div>
        {(activeCount > 0 || lens.from || lens.to) && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted">
            {(lens.from || lens.to) && (
              <span className="chip !border-accent/50 !text-ink">Time lens: {lens.from ? fmtDate(lens.from, { year: "numeric", month: "short", day: "numeric" }) : "start"} – {lens.to ? fmtDate(lens.to, { year: "numeric", month: "short", day: "numeric" }) : "end"}
                <button type="button" aria-label="Clear time lens" onClick={() => lens.clearLens()} className="ml-0.5 text-faint hover:text-ink"><X className="size-3" /></button>
              </span>
            )}
            {activeCount > 0 && <button type="button" onClick={clear} className="inline-flex items-center gap-1 text-accent hover:underline"><X className="size-3" />Clear {activeCount} filter{activeCount === 1 ? "" : "s"}</button>}
          </div>
        )}
      </div>

      <div ref={listRef} className="relative mt-4" style={{ height: rows.length ? virt.getTotalSize() : undefined }} role="list" aria-label="Talks">
        {rows.length === 0 && <Empty>No talks match. <button type="button" onClick={clear} className="text-accent underline">Clear filters</button></Empty>}
        {virt.getVirtualItems().map((v) => {
          const l = rows[v.index];
          if (!l) return null;
          return (
            <div key={l.id} role="listitem" data-index={v.index} ref={virt.measureElement} className="absolute left-0 top-0 w-full border-b border-line/60" style={{ transform: `translateY(${v.start - virt.options.scrollMargin}px)` }}>
              <Row l={l} maxWc={maxWc} />
            </div>
          );
        })}
      </div>
    </Page>
  );
}
