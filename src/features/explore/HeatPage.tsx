import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { interpolateRgb } from "d3";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getJSON, indexUrl, useCiteCounts, useStats, useVerseToc, useXrefShard } from "@/lib/data";
import { BOOK_SHORT, BOOK_TITLES, divisionKey, divisionLabel, to, verseBook, verseLabel } from "@/lib/refs";
import type { VerseChapter, XrefEntry } from "@/lib/types";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { heatScale, type HeatScale } from "@/features/reader/lib";
import { LensBanner, lensLabel, useLensFilter } from "@/features/shell/TimeLens";
import { CiteBasis, ExploreNav, PeriodButton, Seg, Tip, TipHint, TipRow, TipTitle, ViewFoot, VizCard, oneOf, useBox, usePalette, useTip, useViewState, type Palette } from "./viz";

const BOOKS = ["BG", "SB", "CC", "ISO", "NOI"] as const;
type Book = (typeof BOOKS)[number];
/** What stands behind the count of a verse: the places that cite it, by kind (from the citation index, xref/…). */
interface Behind { talks: number; passages: number; letters: number; chapters: number; purports: number }
interface Cell { id: string | null; label: string; n: number; tr?: string; behind?: Behind }
interface Row { key: string; chapter: number; title: string; cells: Cell[]; exact: boolean; y: number; lines: number }

/** Colour of one step of the citation scale (`heatScale` of the reader: at most five steps, level 0.2 … 1, each with its
    range written in the legend). One hue, from the card surface to the verses colour, so the steps differ in lightness and
    stay readable without colour vision; the first step is already clearly not the empty cell. */
export function heatRamp(pal: Palette) {
  const mix = interpolateRgb(pal.surface, pal.verses);
  return (level: number) => (level > 0 ? mix(0.2 + 0.8 * Math.min(1, level)) : pal.raised);
}
const range = (l: { from: number; to: number }) => (l.from === l.to ? nf(l.to) : `${nf(l.from)}–${nf(l.to)}`);
const many = (n: number, one: string) => `${nf(n)} ${n === 1 ? one : `${one}s`}`;

const pad = (n: number, w: number) => String(n).padStart(w, "0");
const guessId = (divKey: string, n: number) => `${divKey}_${pad(n, divKey.startsWith("SB") || divKey.startsWith("CC") ? 3 : 2)}`;
const tailNum = (id: string) => parseInt(id.slice(id.lastIndexOf("_") + 1), 10);
function exactLabel(id: string, label: string) {
  if (label && !/\d/.test(label)) return `${BOOK_SHORT[verseBook(id)] ?? ""} ${label}`.trim(); // e.g. "Īśo Invocation"
  const base = verseLabel(id), m = label.match(/[–-]\s*(\d+)\s*$/);
  return m ? `${base}–${m[1]}` : base;
}
/** The places behind one verse. `ok`: while a time lens is set, only the talks and letters of that period (a purport and a
    book chapter carry no date, so they belong to no period). A purport that names its own verse is not a citation. */
function behindOf(entries: XrefEntry[] | undefined, self: string, ok?: (kind: "L" | "T", src: string) => boolean): Behind {
  const talks = new Set<string>(), letters = new Set<string>(), chapters = new Set<string>(), purports = new Set<string>();
  let passages = 0;
  for (const [k, src] of entries ?? []) {
    if (k === "L") { if (!ok || ok("L", src)) { talks.add(src); passages++; } }
    else if (k === "T") { if (!ok || ok("T", src)) letters.add(src); }
    else if (ok) continue;
    else if (k === "B") chapters.add(src);
    else if (src !== self) purports.add(src);
  }
  return { talks: talks.size, passages, letters: letters.size, chapters: chapters.size, purports: purports.size };
}
const sumBehind = (b: Behind) => b.passages + b.letters + b.chapters + b.purports;
/** "24 talks (112 passages) · 4 letters · 12 book chapters · 35 purports" */
const behindText = (b: Behind) => [
  b.talks ? `${many(b.talks, "talk")}${b.passages > b.talks ? ` (${nf(b.passages)} passages)` : ""}` : "",
  b.letters ? many(b.letters, "letter") : "", b.chapters ? many(b.chapters, "book chapter") : "", b.purports ? many(b.purports, "purport") : "",
].filter(Boolean).join(" · ");
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);

/** The dates of the talks or letters, read only while a time lens is set (the same files, and the same cache, as the lists). */
function useDates(rel: "lectures.json" | "letters.json", on: boolean) {
  return useQuery({ queryKey: ["index", rel], queryFn: () => getJSON<{ id: string; d: string | null }[]>(indexUrl(rel)), enabled: on, staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });
}

function Grid({ rowsIn, scale, pal, hotId, want, period }: { rowsIn: Omit<Row, "y" | "lines">[]; scale: HeatScale; pal: Palette; hotId: string | null; want: (key: string) => void; period: string | null }) {
  const [ref, width] = useBox();
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const nav = useNavigate();
  const { tip, show, hide } = useTip();
  const [hover, setHover] = useState<{ r: number; i: number } | null>(null);
  // A finger cannot point: the first tap chooses a cell and names it under the grid (with steps to its neighbours, for
  // a cell is far smaller than a fingertip), the second tap or the button there opens it. `num`: the verse number that
  // was meant, kept until the chapter's exact list of verses has arrived.
  const [sel, setSel] = useState<{ key: string; i: number; num: number | null } | null>(null);
  const pointer = useRef("mouse");
  const counted = period ? "Cited in this period" : "Cited elsewhere";

  const gutter = 30, rowGap = 4;
  const lay = useMemo(() => {
    const avail = Math.max(120, width - gutter);
    const longest = Math.max(1, ...rowsIn.map((r) => r.cells.length));
    // never below 7px: the row pitch (cell + gap) then clears the 10px chapter numbers
    const s = Math.max(7, Math.min(14, Math.floor(avail / Math.min(longest, 80))));
    const perLine = Math.max(1, Math.floor(avail / s));
    let y = 2;
    const rows: Row[] = rowsIn.map((r) => { const lines = Math.max(1, Math.ceil(r.cells.length / perLine)); const row = { ...r, y, lines }; y += lines * s + rowGap; return row; });
    return { s, perLine, rows, height: Math.max(40, y) };
  }, [rowsIn, width]);

  // the chosen cell, found again once its chapter's exact list is there (joined verses shift the places in a row)
  const selRow = sel ? lay.rows.findIndex((r) => r.key === sel.key) : -1;
  const selI = useMemo(() => {
    if (!sel || selRow < 0) return -1;
    const row = lay.rows[selRow];
    if (sel.num == null || !row.exact) return Math.min(sel.i, row.cells.length - 1);
    let at = 0;
    row.cells.forEach((c, j) => { if (c.id && tailNum(c.id) <= sel.num!) at = j; });
    return at;
  }, [sel, selRow, lay.rows]);
  const cur = selRow >= 0 && selI >= 0 ? { row: lay.rows[selRow], cell: lay.rows[selRow].cells[selI] } : null;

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
    ctx.font = "11px 'Vani Diacritics Sans', 'Inter Variable', ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "right"; ctx.textBaseline = "middle";
    let ring: { x: number; y: number; accent: boolean }[] = [];
    lay.rows.forEach((row, ri) => {
      ctx.fillStyle = hover?.r === ri || selRow === ri ? pal.ink : pal.faint;
      ctx.fillText(String(row.chapter), gutter - 8, row.y + s / 2);
      for (let i = 0; i < row.cells.length; i++) {
        const cell = row.cells[i], x = gutter + (i % perLine) * s, y = row.y + Math.floor(i / perLine) * s;
        ctx.fillStyle = ramp(scale.level(cell.n));
        if (canRound) { ctx.beginPath(); ctx.roundRect(x, y, side, side, rad); ctx.fill(); } else ctx.fillRect(x, y, side, side);
        if (hover?.r === ri && hover.i === i) ring.push({ x, y, accent: false });
        else if ((hotId && cell.id === hotId) || (selRow === ri && selI === i)) ring.push({ x, y, accent: true });
      }
    });
    for (const r of ring) {
      ctx.lineWidth = r.accent ? 2 : 1.5; ctx.strokeStyle = pal.ink;
      const o = r.accent ? 3 : 1.5;
      ctx.strokeRect(r.x - o, r.y - o, side + 2 * o, side + 2 * o);
    }
    ring = [];
  }, [lay, pal, width, scale, hover, hotId, selRow, selI]);

  const locate = (e: PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    const b = e.currentTarget.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, { s, perLine, rows } = lay;
    const r = rows.findIndex((row) => py >= row.y - rowGap / 2 && py < row.y + row.lines * s + rowGap / 2);
    if (r < 0) return null;
    const col = Math.floor((px - gutter) / s), line = Math.max(0, Math.min(rows[r].lines - 1, Math.floor((py - rows[r].y) / s)));
    const i = line * perLine + col;
    return { r, i: col >= 0 && col < perLine && i < rows[r].cells.length ? i : -1 };
  };
  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== "mouse") return;      // a finger has no hover: it chooses with a tap (see `choose`)
    const hit = locate(e);
    if (!hit) { setHover(null); hide(); return; }
    const row = lay.rows[hit.r];
    want(row.key);
    if (hit.i < 0) { setHover({ r: hit.r, i: -1 }); show(e, <><TipTitle>{divisionLabel(row.key)}</TipTitle>{row.title && <div className="text-muted">{row.title}</div>}<TipHint>{nf(row.cells.length)} verses</TipHint></>); return; }
    const cell = row.cells[hit.i];
    setHover(hit);
    show(e, <>
      <TipTitle>{cell.label}</TipTitle>
      <TipRow color={cell.n > 0 ? heatRamp(pal)(scale.level(cell.n)) : pal.faint} label={counted} value={cell.n > 0 ? `${nf(cell.n)}×` : "not cited"} />
      {cell.behind && cell.n > 0 && <div className="mt-1 text-muted">in {behindText(cell.behind)}</div>}
      {cell.tr && <div className="mt-1.5 font-serif text-[12px] leading-snug text-muted">{clip(cell.tr, 170)}</div>}
      <TipHint>{row.title ? `${divisionLabel(row.key)} · ${row.title}` : divisionLabel(row.key)}{cell.n > 0 ? " · select to open the verse and the list of the places that cite it" : ""}</TipHint>
    </>);
  };
  const choose = (r: number, i: number) => {
    const row = lay.rows[r];
    want(row.key);
    setSel({ key: row.key, i, num: row.exact ? null : i + 1 });
  };
  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = locate(e);
    if (!hit) return;
    const row = lay.rows[hit.r], cell = hit.i >= 0 ? row.cells[hit.i] : null;
    if (pointer.current !== "mouse" && !(cell && selRow === hit.r && selI === hit.i)) { choose(hit.r, Math.max(0, hit.i)); return; }
    nav(cell?.id ? to.verse(cell.id) : to.chapter(row.key));
  };
  const step = (d: 1 | -1) => {
    if (selRow < 0) return;
    let r = selRow, i = selI + d;
    if (i < 0) { r--; i = r >= 0 ? lay.rows[r].cells.length - 1 : 0; }
    else if (i >= lay.rows[r].cells.length) { r++; i = 0; }
    if (r >= 0 && r < lay.rows.length && lay.rows[r].cells.length) choose(r, i);
  };
  const first = selRow === 0 && selI === 0, last = selRow === lay.rows.length - 1 && cur != null && selI === cur.row.cells.length - 1;
  return (
    <div ref={ref} className="w-full">
      <canvas ref={canvas} role="img" aria-label="Grid of verses, one cell per verse and one row per chapter, shaded in steps by how often the verse is cited elsewhere. The list below the grid gives the same: each chapter opens its verses with their counts, every verse a link."
        style={{ width: "100%", height: lay.height, display: "block", cursor: "pointer", touchAction: "manipulation" }}
        onPointerDown={(e) => { pointer.current = e.pointerType; }} onPointerMove={onMove} onPointerLeave={() => { setHover(null); hide(); }} onClick={onClick} />
      {cur && (
        <div role="group" aria-label="The verse of the chosen cell" aria-live="polite" data-heat-chosen className="mt-3 rounded-xl border border-line bg-bg/40 p-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium text-ink">{cur.row.exact || cur.cell.id ? cur.cell.label : divisionLabel(cur.row.key)}</span>
            <span className="tabular-nums text-muted">{!cur.row.exact && !cur.cell.id ? "reading the verses of this chapter…" : cur.cell.n > 0 ? `${period ? "cited in this period" : "cited"} ${nf(cur.cell.n)}×` : "not cited"}</span>
          </div>
          {cur.cell.behind && cur.cell.n > 0 && <p className="mt-0.5 text-xs text-muted">in {behindText(cur.cell.behind)}</p>}
          {cur.cell.tr && <p className="mt-1.5 font-serif text-[13px] leading-snug text-muted">{clip(cur.cell.tr, 220)}</p>}
          <p className="mt-1 text-xs text-faint">{cur.row.title ? `${divisionLabel(cur.row.key)} · ${cur.row.title}` : divisionLabel(cur.row.key)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-sm" onClick={() => step(-1)} disabled={first}><ChevronLeft className="size-4" aria-hidden />Previous</button>
            <button type="button" className="btn btn-sm" onClick={() => step(1)} disabled={last}>Next<ChevronRight className="size-4" aria-hidden /></button>
            <Link className="btn btn-sm btn-primary ml-auto" to={cur.cell.id ? to.verse(cur.cell.id) : to.chapter(cur.row.key)}>{cur.cell.id ? "Open the verse" : "Open the chapter"}</Link>
          </div>
        </div>
      )}
      <Tip tip={tip} />
    </div>
  );
}

/** One chapter of the list under the grid: the chapter and its total, and — opened — every verse with its count as a link.
    This is the grid without a pointer: what a cell shows on hover is here to read, to tab through and to hear. */
function ChapterRow({ row, total, open, onToggle, period }: { row: Omit<Row, "y" | "lines">; total: number; open: boolean; onToggle: () => void; period: string | null }) {
  const id = `heat-verses-${row.key}`;
  const name = row.title || divisionLabel(row.key);
  return (
    <li className="border-t border-line py-1.5">
      <div className="flex items-baseline gap-2">
        <span className="w-6 shrink-0 text-right tabular-nums text-faint">{row.chapter}</span>
        <Link to={to.chapter(row.key)} className="min-w-0 flex-1 truncate text-ink hover:text-accent max-sm:py-3">{name}</Link>
        <span className="shrink-0 tabular-nums text-muted">{nf(total)} {total === 1 ? "citation" : "citations"}</span>
        <button type="button" aria-expanded={open} aria-controls={id} aria-label={`${open ? "Hide" : "Show"} the verses of ${divisionLabel(row.key)} with their counts`} onClick={onToggle}
          className="shrink-0 rounded text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11 max-sm:min-w-11">{open ? "Hide verses" : "Verses"}</button>
      </div>
      {open && (
        <div id={id} className="mb-1 mt-1.5 pl-8">
          {!row.exact ? <p className="py-2 text-xs text-muted">Reading the verses of this chapter…</p> : (
            <ul className="grid grid-cols-2 gap-x-4 sm:grid-cols-3 xl:grid-cols-4" aria-label={`Verses of ${divisionLabel(row.key)} and how often each is cited${period ? ` in ${period}` : ""}`}>
              {row.cells.map((c) => (
                <li key={c.id ?? c.label}>
                  <Link to={c.id ? to.verse(c.id) : to.chapter(row.key)} title={c.behind && c.n > 0 ? `in ${behindText(c.behind)}` : undefined}
                    className="group flex items-baseline justify-between gap-2 rounded px-1 py-0.5 text-[13px] hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11 max-sm:items-center">
                    <span className="truncate text-ink group-hover:text-accent">{c.label}</span>
                    <span className={cn("shrink-0 tabular-nums", c.n > 0 ? "text-muted" : "text-faint")}>{c.n > 0 ? <>{nf(c.n)}<span className="sr-only"> {c.n === 1 ? "citation" : "citations"}</span></> : <><span aria-hidden>–</span><span className="sr-only">not cited</span></>}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

export default function HeatPage() {
  const pal = usePalette();
  const stats = useStats();
  const counts = useCiteCounts();
  const lens = useLensFilter();
  // The scripture, the canto or līlā and the scope of the list are in the address (?book=SB&g=SB_7&scope=book): Back from
  // a verse, a reload and a copied link all return to the grid that was in view. `g` is the key the book page reads too.
  const [sp, write] = useViewState();
  const book: Book = oneOf(sp.get("book"), BOOKS, "BG");
  const scope = oneOf(sp.get("scope"), ["all", "book"] as const, "all");
  const toc = useVerseToc(book);
  const [wanted, setWanted] = useState<string[]>([]);      // chapters whose exact list of verses was asked for (pointer, tap or list)
  const [openCh, setOpenCh] = useState<string[]>([]);      // chapters of the list that show their verses
  const [hotId, setHotId] = useState<string | null>(null);

  const groups = toc.data?.groups ?? [];
  const group = groups.find((g) => g.key === sp.get("g")) ?? groups[0];
  const divisions = useMemo(() => group?.divisions ?? [], [group]);
  const small = book === "BG" || book === "ISO" || book === "NOI";
  const want = (k: string) => { if (!small) setWanted((w) => (w.includes(k) ? w : [...w, k])); };

  /* the places behind every verse of the scripture or canto in view (one file of the citation index), and — while a time
     lens is set — the dates of the talks and letters, so that the grid can count the citations of that period alone */
  const shard = useXrefShard(group?.key);
  const talkDates = useDates("lectures.json", lens.active), letterDates = useDates("letters.json", lens.active);
  const lensReady = lens.active && !!shard.data && !!talkDates.data && !!letterDates.data;
  const lensFailed = lens.active && !!(shard.error || talkDates.error || letterDates.error);
  const period = lensReady ? lensLabel(lens.from, lens.to, true) : null;
  const inPeriod = useMemo(() => {
    if (!lensReady) return undefined;
    const L = new Map(talkDates.data!.map((l) => [l.id, l.d])), T = new Map(letterDates.data!.map((l) => [l.id, l.d]));
    return (kind: "L" | "T", src: string) => lens.test((kind === "L" ? L : T).get(src));
  }, [lensReady, talkDates.data, letterDates.data, lens]);
  const behind = useMemo(() => {
    const m = new Map<string, Behind>();
    for (const [id, entries] of Object.entries(shard.data ?? {})) m.set(id, behindOf(entries, id, inPeriod));
    return m;
  }, [shard.data, inPeriod]);
  /* the count of a verse: the citation index's own figure — or, under a lens, the citations of that period */
  const countOf = useMemo<Record<string, number>>(() => {
    if (!lensReady) return counts.data ?? {};
    const o: Record<string, number> = {};
    for (const [id, b] of behind) { const n = sumBehind(b); if (n > 0) o[id] = n; }
    return o;
  }, [lensReady, counts.data, behind]);

  /* cited verses of this book, bucketed by chapter: the keys of the counts alone give positions */
  const { byDiv, bookMax } = useMemo(() => {
    const m = new Map<string, Map<number, [string, number]>>();
    let mx = 0;
    for (const [id, n] of Object.entries(countOf)) {
      if (verseBook(id) !== book) continue;
      const num = tailNum(id);
      if (!Number.isFinite(num)) continue;
      const k = divisionKey(id);
      if (!m.has(k)) m.set(k, new Map());
      m.get(k)!.set(num, [id, n]);
      if (n > mx) mx = n;
    }
    return { byDiv: m, bookMax: mx };
  }, [countOf, book]);

  /* exact per-chapter files: all of them for the short books, on demand (pointer, tap, or the list) for SB / CC */
  const keys = useMemo(() => (small ? divisions.map((d) => d.key) : wanted.filter((k) => divisions.some((d) => d.key === k))), [small, divisions, wanted]);
  const chQ = useQueries({ queries: keys.map((k) => ({ queryKey: ["index", `verses/ch/${k}.json`], queryFn: () => getJSON<VerseChapter>(indexUrl(`verses/ch/${k}.json`)), staleTime: Infinity, retry: 1 })) });
  const sig = chQ.map((q) => q.dataUpdatedAt).join(",");
  const rows = useMemo(() => {
    const loaded = new Map<string, VerseChapter>();
    chQ.forEach((q, i) => { if (q.data) loaded.set(keys[i], q.data); });
    return divisions.map((d) => {
      const ex = loaded.get(d.key);
      if (ex) return { key: d.key, chapter: d.chapter, title: d.title, exact: true, cells: ex.verses.map((v): Cell => ({ id: v.id, label: exactLabel(v.id, v.label), n: countOf[v.id] ?? (lensReady ? 0 : (v.cites ?? 0)), tr: v.tr, behind: behind.get(v.id) })) };
      const cited = byDiv.get(d.key);
      const len = Math.max(d.count, cited ? Math.max(...cited.keys()) : 0);
      const cells = Array.from({ length: len }, (_, i): Cell => { const c = cited?.get(i + 1); return { id: c?.[0] ?? null, label: verseLabel(c?.[0] ?? guessId(d.key, i + 1)), n: c?.[1] ?? 0, behind: c ? behind.get(c[0]) : undefined }; });
      return { key: d.key, chapter: d.chapter, title: d.title, exact: false, cells };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [divisions, byDiv, countOf, behind, lensReady, sig]);

  const totals = useMemo(() => new Map(divisions.map((d) => { let t = 0; for (const [, n] of byDiv.get(d.key)?.values() ?? []) t += n; return [d.key, lensReady ? t : d.cites]; })), [divisions, byDiv, lensReady]);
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
  const toggleCh = (k: string) => { want(k); setOpenCh((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k])); };
  const waiting = toc.isLoading || counts.isLoading || (lens.active && !lensReady && !lensFailed);

  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Explore", to: to.explore() }, { label: "Verse heat grids" }]} eyebrow="The corpus in pictures" title="Verse heat grids"
        lede="Every verse is one cell, every chapter one row. The warmer the cell, the more often that verse is quoted in talks, letters, books and other purports." />
      <ExploreNav />
      {lens.active && (
        <div className="mb-4">
          <LensBanner />
          <p className="mt-1.5 text-xs text-faint">{lensFailed ? "The dates of the talks and letters could not be read, so the grid shows the citations of all years." : "With a time lens the grid counts the citations made in the talks and letters of that period only. Purports and books carry no date and are left out; so are talks and letters without a full date."}</p>
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Seg label="Scripture" value={book} onChange={(b) => { write({ book: b === "BG" ? null : b, g: null }); setWanted([]); setOpenCh([]); }} options={BOOKS.map((b) => ({ value: b, label: BOOK_SHORT[b] }))} />
        {groups.length > 1 && <Seg label="Canto or līlā" value={group?.key ?? ""} onChange={(k) => { write({ g: k === groups[0]?.key ? null : k }); setWanted([]); setOpenCh([]); }} options={groups.map((g) => ({ value: g.key, label: g.label }))} />}
      </div>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <VizCard title={<>{BOOK_TITLES[book]}{groups.length > 1 && group ? <span className="text-muted"> · {group.label}</span> : null}</>}
          sub={toc.data && !waiting ? <span className="tabular-nums">{nf(summary.verses)} verse entries · {nf(summary.cited)} cited {period ? `in ${period}` : "at least once"} · {nf(summary.total)} citations</span> : undefined}
          actions={<PeriodButton />}
          footer={<ViewFoot>
            Rows are chapters (numbered at left); long chapters wrap. The colour steps are spaced on a logarithmic scale, because a few verses are cited hundreds of times and most a handful; each step’s range is written in the legend. Select a cell to open its verse; on a touch screen the first tap names the verse under the grid and the second opens it. <CiteBasis stats={stats.data} />
          </ViewFoot>}>
          {waiting ? <Loading label="Laying out verses…" /> : toc.error || !toc.data ? <ErrorState error={toc.error ?? "Table of contents not available yet"} /> : (
            <>
              <ul className="mb-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-muted" aria-label="Colour steps: how often a verse is cited elsewhere in the teachings">
                <li className="font-medium text-ink">Times cited{period ? ` in ${period}` : ""}</li>
                <li className="flex items-center gap-1.5"><span className="size-3 rounded-[3px]" style={{ background: ramp(0) }} />not cited</li>
                {scale.legend.map((l) => <li key={l.to} className="flex items-center gap-1.5 tabular-nums"><span className="size-3 rounded-[3px]" style={{ background: ramp(l.level) }} />{range(l)}</li>)}
              </ul>
              <Grid key={group?.key} rowsIn={rows} scale={scale} pal={pal} hotId={hotId} want={want} period={period} />
              <details className="mt-4 text-sm">
                <summary className="inline-flex min-h-9 cursor-pointer items-center text-xs font-medium text-accent hover:underline max-sm:min-h-11">Show the chapters and their verses as a list</summary>
                <ol className="mt-2 grid grid-cols-1 items-start gap-x-6 xl:grid-cols-2">
                  {rows.map((r) => <ChapterRow key={r.key} row={r} total={totals.get(r.key) ?? 0} open={openCh.includes(r.key)} onToggle={() => toggleCh(r.key)} period={period} />)}
                </ol>
              </details>
            </>
          )}
        </VizCard>
        <VizCard title="Most cited verses" sub={period ? "Citations across the whole corpus, all years: the time lens does not narrow this list" : "Citations across the whole corpus"}
          actions={<Seg label="List scope" value={scope} onChange={(s) => write({ scope: s === "all" ? null : s })} options={[{ value: "all", label: "All" }, { value: "book", label: BOOK_SHORT[book] }]} />}>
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
