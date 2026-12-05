import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { interpolateRgb } from "d3";
import { getJSON, indexUrl, useCiteCounts, useStats, useVerseToc } from "@/lib/data";
import { BOOK_SHORT, BOOK_TITLES, divisionKey, divisionLabel, to, verseBook, verseLabel } from "@/lib/refs";
import type { VerseChapter } from "@/lib/types";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { heatScale, type HeatScale } from "@/features/reader/lib";
import { ExploreNav, Seg, Tip, TipHint, TipRow, TipTitle, VizCard, useBox, usePalette, useTip, type Palette } from "./viz";

const BOOKS = ["BG", "SB", "CC", "ISO", "NOI"] as const;
type Book = (typeof BOOKS)[number];
interface Cell { id: string | null; label: string; n: number; tr?: string }
interface Row { key: string; chapter: number; title: string; cells: Cell[]; exact: boolean; y: number; lines: number }

/** Colour of one step of the citation scale (`heatScale` of the reader: at most five steps, level 0.2 … 1, each with its
    range written in the legend). One hue, from the card surface to the verses colour, so the steps differ in lightness and
    stay readable without colour vision; the first step is already clearly not the empty cell. */
export function heatRamp(pal: Palette) {
  const mix = interpolateRgb(pal.surface, pal.verses);
  return (level: number) => (level > 0 ? mix(0.2 + 0.8 * Math.min(1, level)) : pal.raised);
}
const range = (l: { from: number; to: number }) => (l.from === l.to ? nf(l.to) : `${nf(l.from)}–${nf(l.to)}`);

const pad = (n: number, w: number) => String(n).padStart(w, "0");
const guessId = (divKey: string, n: number) => `${divKey}_${pad(n, divKey.startsWith("SB") || divKey.startsWith("CC") ? 3 : 2)}`;
function exactLabel(id: string, label: string) {
  if (label && !/\d/.test(label)) return `${BOOK_SHORT[verseBook(id)] ?? ""} ${label}`.trim(); // e.g. "Īśo Invocation"
  const base = verseLabel(id), m = label.match(/[–-]\s*(\d+)\s*$/);
  return m ? `${base}–${m[1]}` : base;
}

function Grid({ rowsIn, scale, pal, hotId, onRowHover }: { rowsIn: Omit<Row, "y" | "lines">[]; scale: HeatScale; pal: Palette; hotId: string | null; onRowHover: (key: string) => void }) {
  const [ref, width] = useBox();
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const nav = useNavigate();
  const { tip, show, hide } = useTip();
  const [hover, setHover] = useState<{ r: number; i: number } | null>(null);

  const gutter = 30, rowGap = 4;
  const lay = useMemo(() => {
    const avail = Math.max(120, width - gutter);
    const longest = Math.max(1, ...rowsIn.map((r) => r.cells.length));
    // never below 7px: the row pitch (cell + gap) then clears the 10px chapter numbers, and a cell stays hittable on a phone
    const s = Math.max(7, Math.min(14, Math.floor(avail / Math.min(longest, 80))));
    const perLine = Math.max(1, Math.floor(avail / s));
    let y = 2;
    const rows: Row[] = rowsIn.map((r) => { const lines = Math.max(1, Math.ceil(r.cells.length / perLine)); const row = { ...r, y, lines }; y += lines * s + rowGap; return row; });
    return { s, perLine, rows, height: Math.max(40, y) };
  }, [rowsIn, width]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    c.width = Math.round(width * dpr); c.height = Math.round(lay.height * dpr);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, lay.height);
    const ramp = heatRamp(pal), { s, perLine } = lay, side = s - 1, rad = s >= 8 ? 2 : 1;
    const canRound = typeof ctx.roundRect === "function";
    ctx.font = "11px Inter Variable, ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    let ring: { x: number; y: number; accent: boolean }[] = [];
    lay.rows.forEach((row, ri) => {
      ctx.fillStyle = hover?.r === ri ? pal.ink : pal.faint;
      ctx.fillText(String(row.chapter), gutter - 8, row.y + s / 2);
      for (let i = 0; i < row.cells.length; i++) {
        const cell = row.cells[i], x = gutter + (i % perLine) * s, y = row.y + Math.floor(i / perLine) * s;
        ctx.fillStyle = ramp(scale.level(cell.n));
        if (canRound) { ctx.beginPath(); ctx.roundRect(x, y, side, side, rad); ctx.fill(); } else ctx.fillRect(x, y, side, side);
        if (hover?.r === ri && hover.i === i) ring.push({ x, y, accent: false });
        else if (hotId && cell.id === hotId) ring.push({ x, y, accent: true });
      }
    });
    for (const r of ring) {
      ctx.lineWidth = r.accent ? 2 : 1.5; ctx.strokeStyle = pal.ink;
      const o = r.accent ? 3 : 1.5;
      ctx.strokeRect(r.x - o, r.y - o, side + 2 * o, side + 2 * o);
    }
    ring = [];
  }, [lay, pal, width, scale, hover, hotId]);

  const locate = (e: PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    const b = e.currentTarget.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, { s, perLine, rows } = lay;
    const r = rows.findIndex((row) => py >= row.y - rowGap / 2 && py < row.y + row.lines * s + rowGap / 2);
    if (r < 0) return null;
    const col = Math.floor((px - gutter) / s), line = Math.max(0, Math.min(rows[r].lines - 1, Math.floor((py - rows[r].y) / s)));
    const i = line * perLine + col;
    return { r, i: col >= 0 && col < perLine && i < rows[r].cells.length ? i : -1 };
  };
  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const hit = locate(e);
    if (!hit) { setHover(null); hide(); return; }
    const row = lay.rows[hit.r];
    onRowHover(row.key);
    if (hit.i < 0) { setHover({ r: hit.r, i: -1 }); show(e, <><TipTitle>{divisionLabel(row.key)}</TipTitle>{row.title && <div className="text-muted">{row.title}</div>}<TipHint>{nf(row.cells.length)} verses</TipHint></>); return; }
    const cell = row.cells[hit.i];
    setHover(hit);
    show(e, <>
      <TipTitle>{cell.label}</TipTitle>
      <TipRow color={cell.n > 0 ? heatRamp(pal)(scale.level(cell.n)) : pal.faint} label="Cited elsewhere" value={cell.n > 0 ? `${nf(cell.n)}×` : "not cited"} />
      {cell.tr && <div className="mt-1.5 font-serif text-[12px] leading-snug text-muted">{cell.tr.length > 170 ? `${cell.tr.slice(0, 170).trimEnd()}…` : cell.tr}</div>}
      <TipHint>{row.title ? `${divisionLabel(row.key)} · ${row.title}` : divisionLabel(row.key)}</TipHint>
    </>);
  };
  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = locate(e);
    if (!hit) return;
    const row = lay.rows[hit.r], cell = hit.i >= 0 ? row.cells[hit.i] : null;
    nav(cell?.id ? to.verse(cell.id) : to.chapter(row.key));
  };
  return (
    <div ref={ref} className="w-full">
      <canvas ref={canvas} role="img" aria-label="Grid of verses, one cell per verse and one row per chapter, shaded in steps by how often the verse is cited elsewhere. The chapters and their citation totals are listed below the grid."
        style={{ width: "100%", height: lay.height, display: "block", cursor: "pointer" }} onPointerMove={onMove} onPointerLeave={() => { setHover(null); hide(); }} onClick={onClick} />
      <Tip tip={tip} />
    </div>
  );
}

export default function HeatPage() {
  const pal = usePalette();
  const stats = useStats();
  const counts = useCiteCounts();
  const [book, setBook] = useState<Book>("BG");
  const toc = useVerseToc(book);
  const [groupKey, setGroupKey] = useState<string | null>(null);
  const [wanted, setWanted] = useState<string[]>([]);
  const [scope, setScope] = useState<"all" | "book">("all");
  const [hotId, setHotId] = useState<string | null>(null);

  const groups = toc.data?.groups ?? [];
  const group = groups.find((g) => g.key === groupKey) ?? groups[0];
  const divisions = useMemo(() => group?.divisions ?? [], [group]);
  const small = book === "BG" || book === "ISO" || book === "NOI";

  /* cited verses of this book, bucketed by chapter: citecounts keys alone give positions */
  const { byDiv, bookMax } = useMemo(() => {
    const m = new Map<string, Map<number, [string, number]>>();
    let mx = 0;
    for (const [id, n] of Object.entries(counts.data ?? {})) {
      if (verseBook(id) !== book) continue;
      const num = parseInt(id.slice(id.lastIndexOf("_") + 1), 10);
      if (!Number.isFinite(num)) continue;
      const k = divisionKey(id);
      if (!m.has(k)) m.set(k, new Map());
      m.get(k)!.set(num, [id, n]);
      if (n > mx) mx = n;
    }
    return { byDiv: m, bookMax: mx };
  }, [counts.data, book]);

  /* exact per-chapter files: all of them for the short books, on demand (row hover) for SB / CC */
  const keys = useMemo(() => (small ? divisions.map((d) => d.key) : wanted.filter((k) => divisions.some((d) => d.key === k))), [small, divisions, wanted]);
  const chQ = useQueries({ queries: keys.map((k) => ({ queryKey: ["index", `verses/ch/${k}.json`], queryFn: () => getJSON<VerseChapter>(indexUrl(`verses/ch/${k}.json`)), staleTime: Infinity, retry: 1 })) });
  const sig = chQ.map((q) => q.dataUpdatedAt).join(",");
  const rows = useMemo(() => {
    const loaded = new Map<string, VerseChapter>();
    chQ.forEach((q, i) => { if (q.data) loaded.set(keys[i], q.data); });
    return divisions.map((d) => {
      const ex = loaded.get(d.key);
      if (ex) return { key: d.key, chapter: d.chapter, title: d.title, exact: true, cells: ex.verses.map((v): Cell => ({ id: v.id, label: exactLabel(v.id, v.label), n: counts.data?.[v.id] ?? v.cites ?? 0, tr: v.tr })) };
      const cited = byDiv.get(d.key);
      const len = Math.max(d.count, cited ? Math.max(...cited.keys()) : 0);
      const cells = Array.from({ length: len }, (_, i): Cell => { const c = cited?.get(i + 1); return { id: c?.[0] ?? null, label: verseLabel(c?.[0] ?? guessId(d.key, i + 1)), n: c?.[1] ?? 0 }; });
      return { key: d.key, chapter: d.chapter, title: d.title, exact: false, cells };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [divisions, byDiv, counts.data, sig]);

  const summary = useMemo(() => {
    const verses = divisions.reduce((a, d) => a + d.count, 0);
    let cited = 0, total = 0;
    for (const d of divisions) for (const [, n] of byDiv.get(d.key)?.values() ?? []) { cited++; total += n; }
    return { verses, cited, total };
  }, [divisions, byDiv]);

  const top = useMemo(() => (stats.data?.topCited ?? []).filter(([id]) => scope === "all" || verseBook(id) === book).slice(0, 25), [stats.data, scope, book]);
  const topMax = top[0]?.[1] ?? 1;
  const ramp = heatRamp(pal);
  const scale = useMemo(() => heatScale(bookMax), [bookMax]);

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Explore", to: to.explore() }, { label: "Verse heat grids" }]} eyebrow="The corpus in pictures" title="Verse heat grids"
        lede="Every verse is one cell, every chapter one row. The warmer the cell, the more often that verse is quoted in talks, letters, books and other purports." />
      <ExploreNav />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Seg label="Scripture" value={book} onChange={(b) => { setBook(b); setGroupKey(null); setWanted([]); }} options={BOOKS.map((b) => ({ value: b, label: BOOK_SHORT[b] }))} />
        {groups.length > 1 && <Seg label="Canto or līlā" value={group?.key ?? ""} onChange={(k) => { setGroupKey(k); setWanted([]); }} options={groups.map((g) => ({ value: g.key, label: g.label }))} />}
      </div>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <VizCard title={<>{BOOK_TITLES[book]}{groups.length > 1 && group ? <span className="text-muted"> · {group.label}</span> : null}</>}
          sub={toc.data ? <span className="tabular-nums">{nf(summary.verses)} verse entries · {nf(summary.cited)} cited at least once · {nf(summary.total)} citations</span> : undefined}
          footer={<>Rows are chapters (numbered at left); long chapters wrap. The colour steps are spaced on a logarithmic scale, because a few verses are cited hundreds of times and most a handful; each step’s range is written in the legend. {small ? "" : "Hover a row to load its exact verse list. "}Select a cell to open the verse.</>}>
          {toc.isLoading || counts.isLoading ? <Loading label="Laying out verses…" /> : toc.error || !toc.data ? <ErrorState error={toc.error ?? "Table of contents not available yet"} /> : (
            <>
              <ul className="mb-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-muted" aria-label="Colour steps: how often a verse is cited elsewhere in the teachings">
                <li className="font-medium text-ink">Times cited</li>
                <li className="flex items-center gap-1.5"><span className="size-3 rounded-[3px]" style={{ background: ramp(0) }} />not cited</li>
                {scale.legend.map((l) => <li key={l.to} className="flex items-center gap-1.5 tabular-nums"><span className="size-3 rounded-[3px]" style={{ background: ramp(l.level) }} />{range(l)}</li>)}
              </ul>
              <Grid rowsIn={rows} scale={scale} pal={pal} hotId={hotId} onRowHover={(k) => { if (!small) setWanted((w) => (w.includes(k) ? w : [...w, k])); }} />
              <details className="mt-4 text-sm">
                <summary className="inline-flex min-h-9 cursor-pointer items-center text-xs font-medium text-accent hover:underline max-sm:min-h-11">Show the chapters as a list</summary>
                <ol className="mt-2 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                  {divisions.map((d) => (
                    <li key={d.key} className="flex items-baseline gap-2 border-t border-line py-1.5">
                      <span className="w-6 shrink-0 text-right tabular-nums text-faint">{d.chapter}</span>
                      <Link to={to.chapter(d.key)} className="min-w-0 flex-1 truncate text-ink hover:text-accent max-sm:py-3">{d.title || divisionLabel(d.key)}</Link>
                      <span className="shrink-0 tabular-nums text-muted">{nf(d.cites)} {d.cites === 1 ? "citation" : "citations"}</span>
                    </li>
                  ))}
                </ol>
              </details>
            </>
          )}
        </VizCard>
        <VizCard title="Most cited verses" sub="Citations across the whole corpus" actions={<Seg label="List scope" value={scope} onChange={setScope} options={[{ value: "all", label: "All" }, { value: "book", label: BOOK_SHORT[book] }]} />}>
          {stats.isLoading ? <Loading /> : stats.error ? <ErrorState error={stats.error} /> : top.length === 0 ? <p className="py-6 text-sm text-muted">No verse of this book is among the 200 most cited.</p> : (
            <ol className="space-y-0.5">
              {top.map(([id, n], i) => (
                <li key={id}>
                  <Link to={to.verse(id)} onPointerEnter={() => setHotId(id)} onPointerLeave={() => setHotId(null)} onFocus={() => setHotId(id)} onBlur={() => setHotId(null)}
                    className={cn("group grid grid-cols-[1.4rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-lg px-1.5 py-1 text-sm max-sm:min-h-11 hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent")}>
                    <span className="text-right text-xs tabular-nums text-faint">{i + 1}</span>
                    <span className="truncate text-ink group-hover:text-accent">{verseLabel(id)}</span>
                    <span className="tabular-nums text-muted">{nf(n)}</span>
                    <span className="col-span-2 col-start-2 h-1 overflow-hidden rounded-full bg-raised"><span className="block h-full rounded-full" style={{ width: `${Math.max(2, (100 * n) / topMax)}%`, background: pal.verses }} /></span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </VizCard>
      </div>
    </Page>
  );
}
