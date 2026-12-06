import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { sankey as d3Sankey, sankeyLeft, sankeyLinkHorizontal, type SankeyLink, type SankeyNode } from "d3-sankey";
import { X } from "lucide-react";
import { getJSON, indexUrl, useStats } from "@/lib/data";
import { BOOK_SHORT, BOOK_TITLES, catLabel, divisionLabel, fmtDate, to, verseLabel } from "@/lib/refs";
import type { LectureStub, LetterStub, ProseBook, Stats, XrefKind, XrefShard } from "@/lib/types";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { heatScale } from "@/features/reader/lib";
import { catGroup } from "@/features/lectures/lib";
import { TALK_KIND_PLURAL } from "@/features/timeplace/shared";
import { LensBanner, lensLabel, useLensFilter } from "@/features/shell/TimeLens";
import { prefersReducedMotion } from "@/features/shell/dom";
import { CiteBasis, ExploreNav, Legend, PeriodButton, Seg, Tip, TipHint, TipRow, TipTitle, ViewFoot, VizCard, oneOf, useBox, usePalette, useTip, useViewState, type Palette } from "./viz";

type Kind = "source" | "book" | "division";
interface FNode { id: string; label: string; long: string; kind: Kind; color: string; href: string }
interface FLink { source: string; target: string; value: number }
type SN = SankeyNode<FNode, FLink>;
type SL = SankeyLink<FNode, FLink>;
type Flow = Stats["flows"][number];

const BOOK_ORDER = ["BG", "SB", "CC", "ISO", "NOI"];
const LILA_ORDER = ["ADI", "MADHYA", "ANTYA"];
const LILA: Record<string, string> = { ADI: "Ādi-līlā", MADHYA: "Madhya-līlā", ANTYA: "Antya-līlā" };
function divLabel(key: string) {
  const p = key.split("_");
  if (p[0] === "SB" && p.length === 2) return `Canto ${parseInt(p[1], 10)}`;
  if (p[0] === "CC" && p.length === 2) return LILA[p[1]] ?? p[1];
  return divisionLabel(key);
}
/** "Śrīmad-Bhāgavatam" · "Śrīmad-Bhāgavatam · Canto 7" */
const targetLong = (t: string) => { const b = t.split("_")[0]; return t.includes("_") ? `${BOOK_TITLES[b] ?? b} · ${divLabel(t)}` : (BOOK_TITLES[b] ?? b); };
/** sources that are not kinds of talk: letters, prose books, and the purports of other verses */
const FIXED = new Set(["letter", "book", "purport"]);
/** The kinds of talk are the six of the whole site, under the names Trends gives them ("Classes", "Room conversations",
    "Morning walks", "Initiations", "Interviews", "Other talks"): one name per kind on every picture. */
const srcLabel = (f: string) => (f === "letter" ? "Letters" : f === "book" ? "Books" : f === "purport" ? "Verse purports" : (TALK_KIND_PLURAL[f] ?? catLabel(f)));
const srcHref = (f: string) => (f === "letter" ? to.letters() : f === "book" ? to.proseBooks() : f === "purport" ? to.library() : `${to.lectures()}?cat=${encodeURIComponent(f)}`);
/** One colour per collection: every kind of talk is the talks colour (each source is named beside its block). */
const srcColor = (f: string, pal: Palette) => (f === "letter" ? pal.letters : f === "book" ? pal.books : f === "purport" ? pal.verses : pal.lectures);
/** What a source's places are called: "talk", "letter", "book chapter", "purport". */
const PLACE: Record<string, [string, string]> = { letter: ["letter", "letters"], book: ["book chapter", "book chapters"], purport: ["purport", "purports"] };
const places = (from: string, n: number) => { const [one, many] = PLACE[from] ?? ["talk", "talks"]; return `${nf(n)} ${n === 1 ? one : many}`; };
const placesWord = (from: string) => (PLACE[from] ?? ["talk", "talks"])[1];

function buildModel(flows: Flow[], pal: Palette) {
  // every occasion of talk goes to its kind (the small occasions to "Other talks"; the footer names them with their counts)
  const fold = (f: string) => (FIXED.has(f) ? f : catGroup(f));
  const gathered = new Map<string, number>();
  for (const f of flows) if (f.n > 0 && !f.to.includes("_") && !FIXED.has(f.from) && catGroup(f.from) === "other") gathered.set(f.from, (gathered.get(f.from) ?? 0) + f.n);
  const other = [...gathered].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  const sb = new Map<string, { direct: number; subs: number }>();
  const bd = new Map<string, number>();
  for (const f of flows) {
    if (!(f.n > 0)) continue;
    const book = f.to.split("_")[0], isSub = f.to.includes("_"), k = `${fold(f.from)}|${book}`;
    const e = sb.get(k) ?? { direct: 0, subs: 0 };
    if (isSub) e.subs += f.n; else e.direct += f.n;
    sb.set(k, e);
    if (isSub) bd.set(f.to, (bd.get(f.to) ?? 0) + f.n);
  }
  const nodes = new Map<string, FNode>();
  const links: FLink[] = [];
  const matrix = new Map<string, Map<string, number>>(); // source -> book -> n
  for (const [k, e] of sb) {
    const [from, book] = k.split("|");
    const value = e.direct && e.subs ? Math.max(e.direct, e.subs) : e.direct + e.subs; // book totals may be given both directly and per canto
    if (!value) continue;
    const c = srcColor(from, pal), href = srcHref(from);
    nodes.set(`s:${from}`, { id: `s:${from}`, label: srcLabel(from), long: srcLabel(from), kind: "source", color: c, href });
    nodes.set(`b:${book}`, { id: `b:${book}`, label: BOOK_SHORT[book] ?? book, long: BOOK_TITLES[book] ?? book, kind: "book", color: pal.verses, href: to.book(book) });
    links.push({ source: `s:${from}`, target: `b:${book}`, value });
    if (!matrix.has(from)) matrix.set(from, new Map());
    matrix.get(from)!.set(book, value);
  }
  for (const [div, n] of bd) {
    const book = div.split("_")[0];
    if (!nodes.has(`b:${book}`)) continue;
    // the book page chooses its canto or līlā from ?g= (the key of the group in its table of contents, which is this key)
    nodes.set(`d:${div}`, { id: `d:${div}`, label: divLabel(div), long: `${BOOK_TITLES[book] ?? book} · ${divLabel(div)}`, kind: "division", color: pal.verses, href: `${to.book(book)}?g=${encodeURIComponent(div)}` });
    links.push({ source: `b:${book}`, target: `d:${div}`, value: n });
  }
  // deliberate vertical order (the layout keeps it): sources by volume, scriptures and their divisions in canonical order
  const bookIds = [...nodes.values()].filter((n) => n.kind === "book").map((n) => n.id.slice(2));
  const books = [...BOOK_ORDER.filter((b) => bookIds.includes(b)), ...bookIds.filter((b) => !BOOK_ORDER.includes(b))];
  const rowTotal = (s: string) => [...matrix.get(s)!.values()].reduce((x, y) => x + y, 0);
  const sources = [...matrix.keys()].sort((a, b) => rowTotal(b) - rowTotal(a));
  const divRank = (id: string) => { const p = id.slice(2).split("_"); return books.indexOf(p[0]) * 1000 + (p[0] === "CC" ? LILA_ORDER.indexOf(p[1]) : parseInt(p[1], 10) || 0); };
  const list = [
    ...sources.map((s) => nodes.get(`s:${s}`)!),
    ...books.map((b) => nodes.get(`b:${b}`)!),
    ...[...nodes.values()].filter((n) => n.kind === "division").sort((a, b) => divRank(a.id) - divRank(b.id)),
  ];
  return { nodes: list, links, matrix, books, sources, other, hasDivisions: bd.size > 0 };
}
type Model = ReturnType<typeof buildModel>;
/** The ribbon whose places are listed under the picture: a source of the picture and a scripture (or one of its divisions). */
interface Chosen { from: string; target: string; book: string }

/* ------------------------------------------------------------------ the citation index behind the picture */
/** The files of the citation index (xref/<name>.json): one per scripture, or one per canto or līlā where the index divides
    the scripture — the names stats.flows uses, for it is counted from these files. `book` narrows to one scripture. */
function xrefFiles(flows: Flow[], book?: string): string[] {
  const divs = new Set<string>(), books = new Set<string>();
  for (const f of flows) (f.to.includes("_") ? divs : books).add(f.to);
  return [...books].filter((b) => !book || b === book).flatMap((b) => { const d = [...divs].filter((x) => x.startsWith(`${b}_`)); return d.length ? d.sort((x, y) => divRankOf(x) - divRankOf(y)) : [b]; });
}
const divRankOf = (div: string) => { const p = div.split("_"); return p[0] === "CC" ? LILA_ORDER.indexOf(p[1]) : parseInt(p[1], 10) || 0; };

const indexFile = <R,>(rel: string) => ({ queryKey: ["index", rel], queryFn: () => getJSON<R>(indexUrl(rel)), staleTime: Infinity, gcTime: 30 * 60_000, retry: 1 });
/** A list of the index, read only when it is needed (the same cache entry as the data layer's own hooks). */
const useIndexFile = <R,>(rel: string, on: boolean) => useQuery({ ...indexFile<R>(rel), enabled: on });
type Files = (readonly [string, XrefShard])[];
/** Files of the citation index, read together: `data` once every one of them is in. */
function useXrefFiles(names: string[]) {
  const qs = useQueries({ queries: names.map((n) => indexFile<XrefShard>(`xref/${n}.json`)) });
  const sig = qs.map((q) => q.dataUpdatedAt).join(",");
  const data = useMemo<Files | undefined>(() => (names.length && qs.every((q) => q.data) ? names.map((n, i) => [n, qs[i].data!] as const) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sig, names.join(",")]);
  return { data, error: qs.find((q) => q.error)?.error ?? null };
}
interface Lists { talks?: Map<string, LectureStub>; letters?: Map<string, LetterStub>; chapters?: Map<string, { code: string; book: string; title: string }> }
/** The lists that date and name what the index cites from: talks, letters, prose books — each read only when needed. */
function useLists(talksOn: boolean, lettersOn: boolean, booksOn: boolean) {
  const t = useIndexFile<LectureStub[]>("lectures.json", talksOn), l = useIndexFile<LetterStub[]>("letters.json", lettersOn), b = useIndexFile<ProseBook[]>("books.json", booksOn);
  const talks = useMemo(() => (t.data ? new Map(t.data.map((x) => [x.id, x])) : undefined), [t.data]);
  const letters = useMemo(() => (l.data ? new Map(l.data.map((x) => [x.id, x])) : undefined), [l.data]);
  const chapters = useMemo(() => (b.data ? new Map(b.data.flatMap((bk) => bk.chapters.map((c) => [c.id, { code: bk.code, book: bk.title, title: c.title }] as const))) : undefined), [b.data]);
  const lists = useMemo<Lists>(() => ({ talks, letters, chapters }), [talks, letters, chapters]);
  return {
    lists, error: (talksOn && t.error) || (lettersOn && l.error) || (booksOn && b.error) || null,
    ready: (!talksOn || !!talks) && (!lettersOn || !!letters) && (!booksOn || !!chapters),
  };
}

/** The flows of one period, counted from the citation index the way the index counts them for all years (one for every
    entry, to the scripture and to its canto or līlā) — from the talks and letters dated inside the lens alone. */
function periodFlows(files: Files, talks: Map<string, LectureStub>, letters: Map<string, LetterStub>, test: (d: string | null | undefined) => boolean): Flow[] {
  const n = new Map<string, number>();
  const add = (k: string) => n.set(k, (n.get(k) ?? 0) + 1);
  for (const [file, shard] of files) {
    const book = file.split("_")[0], sub = file.includes("_");
    for (const entries of Object.values(shard)) for (const [k, src] of entries) {
      const t = k === "L" ? talks.get(src) : undefined, l = k === "T" ? letters.get(src) : undefined;
      const from = t && test(t.d) ? t.cat : l && test(l.d) ? "letter" : null;
      if (!from) continue;
      add(`${from}|${book}`);
      if (sub) add(`${from}|${file}`);
    }
  }
  return [...n].map(([k, v]) => { const i = k.indexOf("|"); return { from: k.slice(0, i), to: k.slice(i + 1), n: v }; });
}

interface Place { id: string; kind: XrefKind; n: number; seg: number | null; verses: Map<string, number>; date: string | null; sort: string; year: string | null }
interface Behind { total: number; byFile: Map<string, number>; list: Place[]; folded: number; years: { y: string; n: number; places: number }[]; undated: number }
/** Everything behind one ribbon: the entries of the citation index from one source into one scripture or one of its
    divisions (under a lens, only those of the talks and letters dated in that period), gathered by the talk, letter,
    chapter or purport they come from. `total` is the index's own count, the figure of the ribbon. A recording kept in
    two transcript files is listed once, under its first file, as on the verse page; its count stays as the index has it. */
function behindRibbon(files: Files, c: Chosen, lists: Lists, test?: (d: string | null | undefined) => boolean): Behind {
  const found = new Map<string, Place>(), byFile = new Map<string, number>(), perYear = new Map<string, number>();
  let total = 0, undated = 0;
  for (const [file, shard] of files) {
    let inFile = 0;
    for (const [verse, entries] of Object.entries(shard)) for (const [k, src, seg] of entries) {
      let date: string | null = null, part: string | undefined;
      if (k === "L") { const t = lists.talks?.get(src); if (!t || FIXED.has(c.from) || catGroup(t.cat) !== c.from) continue; date = t.d; part = t.dp; }
      else if (k === "T") { if (c.from !== "letter") continue; const l = lists.letters?.get(src); date = l?.d ?? null; part = l?.dp; }
      else if (k === "B") { if (c.from !== "book") continue; }
      else if (c.from !== "purport" || src === verse) continue;
      if (test && !test(date)) continue;
      inFile++;
      if (c.target !== c.book && file !== c.target) continue;
      total++;
      const year = (date ?? part)?.slice(0, 4) ?? null;
      if (k === "L" || k === "T") { if (year) perYear.set(year, (perYear.get(year) ?? 0) + 1); else undated++; }
      let p = found.get(src);
      if (!p) { p = { id: src, kind: k, n: 0, seg: null, verses: new Map(), date, sort: date ?? part ?? "9999", year }; found.set(src, p); }
      p.n++;
      p.verses.set(verse, (p.verses.get(verse) ?? 0) + 1);
      if (seg != null && (p.seg == null || seg < p.seg)) p.seg = seg;
    }
    byFile.set(file, inFile);
  }
  let folded = 0;
  for (const p of [...found.values()]) { const first = p.kind === "L" ? lists.talks?.get(p.id)?.dupOf : undefined; if (first && found.has(first)) { found.delete(p.id); folded++; } }
  // talks and letters oldest first (undated last), purports scripture by scripture, book chapters book by book
  const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
  const rank = (id: string) => { const i = BOOK_ORDER.indexOf(id.split("_")[0]); return i < 0 ? BOOK_ORDER.length : i; };
  const bookOf = (id: string) => lists.chapters?.get(id)?.book ?? id;
  const list = [...found.values()].sort((a, b) =>
    c.from === "purport" ? rank(a.id) - rank(b.id) || natural(a.id, b.id)
      : c.from === "book" ? bookOf(a.id).localeCompare(bookOf(b.id)) || natural(a.id, b.id)
        : (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0) || natural(a.id, b.id));
  const placesIn = new Map<string, number>();
  for (const p of list) if (p.year) placesIn.set(p.year, (placesIn.get(p.year) ?? 0) + 1);
  const ys = [...perYear.keys()].map(Number), lo = Math.min(...ys), hi = Math.max(...ys);
  const years = ys.length ? Array.from({ length: hi - lo + 1 }, (_, i) => { const y = String(lo + i); return { y, n: perYear.get(y) ?? 0, places: placesIn.get(y) ?? 0 }; }) : [];
  return { total, byFile, list, folded, years, undated };
}

/* ------------------------------------------------------------------ sankey */
function Sankey({ model, pal, chosen, onChoose }: { model: Model; pal: Palette; chosen: Chosen | null; onChoose: (from: string, target: string) => void }) {
  const [ref, width] = useBox();
  const nav = useNavigate();
  const { tip, show, hide } = useTip();
  const [hot, setHot] = useState<{ node?: string; link?: number } | null>(null);
  const W = Math.max(width, 300);
  const perCol = Math.max(model.sources.length, model.nodes.filter((n) => n.kind === "division").length, model.books.length);
  const H = Math.max(W < 560 ? 440 : 540, perCol * (W < 560 ? 26 : 36));
  const graph = useMemo(() => {
    if (!model.links.length) return null;
    const gen = d3Sankey<FNode, FLink>().nodeId((d) => d.id).nodeAlign(sankeyLeft).nodeWidth(12).nodePadding(W < 560 ? 9 : 15).nodeSort(null)
      .extent([[1, 22], [W - 1, H - 6]]);
    return gen({ nodes: model.nodes.map((d) => ({ ...d })), links: model.links.map((d) => ({ ...d })) });
  }, [model, W, H]);
  const path = sankeyLinkHorizontal<FNode, FLink>();
  if (!graph) return null;
  const src = (l: SL) => l.source as SN, tgt = (l: SL) => l.target as SN;
  const linkOn = (l: SL, i: number) => !hot || hot.link === i || (hot.node != null && (src(l).id === hot.node || tgt(l).id === hot.node));
  const nodeOn = (n: SN) => !hot || hot.node === n.id || graph.links.some((l, i) => linkOn(l, i) && (hot.link === i || hot.node != null) && (src(l).id === n.id || tgt(l).id === n.id));
  const isChosen = (l: SL) => !!chosen && src(l).id === `s:${chosen.from}` && tgt(l).id === `b:${chosen.book}`;
  const cols = [...new Set(graph.nodes.map((n) => Math.round(n.x0 ?? 0)))].sort((a, b) => a - b);
  const heads = ["Who is citing", "Scripture cited", "Canto or līlā"];
  return (
    <div ref={ref} className="w-full">
      {width > 0 && (
        <svg width={W} height={H} role="group" aria-label="Diagram of citations from kinds of talks, letters and books to the scriptures they cite. Every block is a link; the Matrix view gives the same numbers as a table, and each of its numbers lists the talks, letters, chapters or purports behind it." className="block">
          {cols.map((cx, i) => <text key={cx} x={i === cols.length - 1 ? W - 1 : i === 0 ? 1 : cx + 6} y={11} textAnchor={i === cols.length - 1 ? "end" : i === 0 ? "start" : "middle"} fontSize={11} letterSpacing="0.08em" fill={pal.faint} style={{ textTransform: "uppercase" }}>{heads[i] ?? ""}</text>)}
          <g fill="none">
            {graph.links.map((l, i) => {
              const fromSource = src(l).kind === "source", from = src(l).id.slice(2);
              return (
                <path key={i} d={path(l) ?? ""} stroke={src(l).color} strokeWidth={Math.max(1, l.width ?? 1)} data-ribbon={`${src(l).id.slice(2)}|${tgt(l).id.slice(2)}`}
                  strokeOpacity={hot ? (linkOn(l, i) ? 0.7 : 0.07) : chosen ? (isChosen(l) ? 0.75 : 0.16) : 0.3} className="cursor-pointer" style={{ transition: "stroke-opacity 180ms", mixBlendMode: pal.dark ? "screen" : "multiply" }}
                  onPointerMove={(e) => { setHot({ link: i }); show(e, <><TipTitle>{src(l).long} → {tgt(l).long}</TipTitle><TipRow color={src(l).color} label="Citations" value={nf(l.value)} /><TipRow label={`Share of ${src(l).label}`} value={`${((100 * l.value) / (src(l).value || 1)).toFixed(1)}%`} /><TipHint>{fromSource ? `Click to list the ${placesWord(from)} behind it, year by year` : `Click to open ${tgt(l).long}`}</TipHint></>); }}
                  onPointerLeave={() => { setHot(null); hide(); }} onClick={() => { hide(); if (fromSource) onChoose(from, tgt(l).id.slice(2)); else nav(tgt(l).href); }} />
              );
            })}
          </g>
          {graph.nodes.map((n) => {
            const x0 = n.x0 ?? 0, x1 = n.x1 ?? 0, y0 = n.y0 ?? 0, y1 = n.y1 ?? 0, left = x0 < W / 2, h = Math.max(1, y1 - y0), hit = Math.max(h + 6, W < 560 ? 24 : 0);
            return (
              <g key={n.id} opacity={nodeOn(n) ? 1 : 0.3} style={{ transition: "opacity 180ms" }} className="cursor-pointer" tabIndex={0} role="link" aria-label={`${n.long}: ${nf(n.value)} citations`}
                onPointerMove={(e) => { setHot({ node: n.id }); show(e, <><TipTitle>{n.long}</TipTitle><TipRow color={n.color} label={n.kind === "source" ? "Citations made" : "Times cited"} value={nf(n.value)} /><TipHint>Click to open</TipHint></>); }}
                onPointerLeave={() => { setHot(null); hide(); }} onFocus={() => setHot({ node: n.id })} onBlur={() => setHot(null)}
                onClick={() => nav(n.href)} onKeyDown={(e) => { if (e.key === "Enter") nav(n.href); }}>
                <rect x={x0} y={y0} width={x1 - x0} height={h} rx={2} fill={n.color} />
                {/* the hit area: the block and its label — on a phone at least 24 px high, for a finger */}
                <rect x={left ? x0 : x0 - 90} y={(y0 + y1) / 2 - hit / 2} width={x1 - x0 + 90} height={hit} fill="transparent" />
                {(h >= 8 || W >= 560) && (
                  <text x={left ? x1 + 6 : x0 - 6} y={(y0 + y1) / 2} dy="0.35em" textAnchor={left ? "start" : "end"} fontSize={W < 560 ? 11 : 12} fill={pal.ink} stroke={pal.surface} strokeWidth={3} strokeLinejoin="round" paintOrder="stroke">
                    {n.label}{W >= 480 ? <tspan fill={pal.faint} stroke="none" style={{ fontVariantNumeric: "tabular-nums" }}>{`  ${nf(n.value)}`}</tspan> : null}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      <Tip tip={tip} />
    </div>
  );
}

/* ------------------------------------------------------------------ matrix (also the table view of the same data) */
function Matrix({ model, pal, chosen, onChoose }: { model: Model; pal: Palette; chosen: Chosen | null; onChoose: (from: string, target: string) => void }) {
  const max = Math.max(1, ...model.sources.flatMap((s) => [...model.matrix.get(s)!.values()]));
  const scale = heatScale(max);      // at most five shades, each with its range in the legend below; the number in a cell is exact
  const shade = (level: number) => `color-mix(in oklab, ${pal.verses} ${Math.round((0.14 + 0.76 * level) * 100)}%, ${pal.surface})`;
  const colTotal = (b: string) => model.sources.reduce((a, s) => a + (model.matrix.get(s)!.get(b) ?? 0), 0);
  return (
    <>
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[520px] border-separate border-spacing-[2px] text-sm tabular-nums">
        <caption className="sr-only">Citations by source kind (rows) and scripture cited (columns); each number is a button that lists the talks, letters, chapters or purports behind it</caption>
        <thead>
          <tr>
            <th className="py-2 text-left text-xs font-medium uppercase tracking-wider text-faint">Who is citing</th>
            {model.books.map((b) => <th key={b} className="px-2 py-2 text-right text-xs font-medium"><Link to={to.book(b)} title={BOOK_TITLES[b]} className="text-muted hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-end">{BOOK_SHORT[b] ?? b}</Link></th>)}
            <th className="px-2 py-2 text-right text-xs font-medium uppercase tracking-wider text-faint">All</th>
          </tr>
        </thead>
        <tbody>
          {model.sources.map((s) => {
            const row = model.matrix.get(s)!, total = [...row.values()].reduce((a, b) => a + b, 0);
            return (
              <tr key={s}>
                <th scope="row" className="whitespace-nowrap py-1 pr-3 text-left font-normal max-sm:py-0"><Link to={srcHref(s)} className="text-muted hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{srcLabel(s)}</Link></th>
                {model.books.map((b) => {
                  const n = row.get(b) ?? 0, t = scale.level(n), on = chosen?.from === s && chosen.book === b;
                  return (
                    <td key={b} className="p-0">
                      {n ? (
                        <button type="button" onClick={() => onChoose(s, b)} aria-pressed={on} title={`${srcLabel(s)} → ${BOOK_TITLES[b] ?? b}: ${nf(n)} citations — list the ${placesWord(s)} behind them`}
                          aria-label={`${srcLabel(s)} → ${BOOK_TITLES[b] ?? b}: ${nf(n)} citations. List the ${placesWord(s)}`}
                          className={cn("block w-full rounded-[4px] px-2 py-1.5 text-right tabular-nums transition-[filter] hover:brightness-95 focus-visible:outline-offset-1 max-sm:min-h-11", on && "font-semibold outline-2 outline-offset-1 outline-ring")}
                          style={{ background: shade(t), color: t > 0.7 ? pal.bg : pal.ink }}>
                          {nf(n)}
                        </button>
                      ) : <span className="block rounded-[4px] px-2 py-1.5 text-right" style={{ background: pal.raised, color: pal.ink, opacity: 0.55 }}>·</span>}
                    </td>
                  );
                })}
                <td className="px-2 py-1.5 text-right font-medium text-ink">{nf(total)}</td>
              </tr>
            );
          })}
          <tr>
            <th scope="row" className="py-1.5 text-left text-xs font-medium uppercase tracking-wider text-faint">All sources</th>
            {model.books.map((b) => <td key={b} className="px-2 py-1.5 text-right font-medium text-ink">{nf(colTotal(b))}</td>)}
            <td className="px-2 py-1.5 text-right font-semibold text-ink">{nf(model.books.reduce((a, b) => a + colTotal(b), 0))}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <ul className="mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-muted" aria-label="Shading of the cells">
      <li className="font-medium text-ink">Citations</li>
      {scale.legend.map((l) => <li key={l.to} className="flex items-center gap-1.5 tabular-nums"><span className="size-3 rounded-[3px]" style={{ background: shade(l.level) }} />{l.from === l.to ? nf(l.to) : `${nf(l.from)}–${nf(l.to)}`}</li>)}
    </ul>
    </>
  );
}

/* ------------------------------------------------------------------ what stands behind one ribbon */
const PAGE = 30;
/** a link that is the title of a row: 44 px high on a phone (R12) */
const TAP = "max-sm:inline-flex max-sm:min-h-11 max-sm:items-center";
const short = (d: string | null) => (d ? fmtDate(d, { year: "numeric", month: "short", day: "numeric" }) : "Undated");
/** "SB 1.2.6 · 1.2.7 (2×) · 1.3.28 and 4 more" — the verses one place cites, most cited first */
function versesText(v: Map<string, number>) {
  const top = [...v].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], undefined, { numeric: true }));
  const shown = top.slice(0, 3).map(([id, n]) => `${verseLabel(id)}${n > 1 ? ` (${n}×)` : ""}`).join(" · ");
  return top.length > 3 ? `${shown} and ${top.length - 3} more` : shown;
}

function BehindPanel({ chosen, behind, waiting, error, files, lists, period, lensDrops, year, pal, onTarget, onYear, onClose }: {
  chosen: Chosen; behind: Behind | null; waiting: boolean; error: unknown; files: string[]; lists: Lists; period: string | null; lensDrops: boolean;
  year: string | null; pal: Palette; onTarget: (t: string) => void; onYear: (y: string | null) => void; onClose: () => void;
}) {
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [chosen.from, chosen.target, year]);
  const dated = chosen.from !== "book" && chosen.from !== "purport";
  const color = srcColor(chosen.from, pal);
  const shown = useMemo(() => (behind ? behind.list.filter((p) => !year || p.year === year) : []), [behind, year]);
  const verses = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of shown) for (const [v, n] of p.verses) m.set(v, (m.get(v) ?? 0) + n);
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], undefined, { numeric: true })).slice(0, 10);
  }, [shown]);
  const divisions = files.length > 1 && behind ? files.filter((f) => (behind.byFile.get(f) ?? 0) > 0) : [];
  const yearNow = year && behind ? behind.years.find((d) => d.y === year) : undefined;
  const maxYear = Math.max(1, ...(behind?.years ?? []).map((d) => d.n));
  const labelled = (i: number, len: number, y: string) => len <= 14 || i === 0 || i === len - 1 || (Number(y) % 5 === 0 && i >= 3 && i <= len - 4);
  const yearText = (d: { y: string; n: number; places: number }) => `${d.y}: ${nf(d.n)} ${d.n === 1 ? "citation" : "citations"} in ${places(chosen.from, d.places)}`;

  return (
    <VizCard title={<span id="flows-behind-title" tabIndex={-1} className="outline-none">{srcLabel(chosen.from)} → {targetLong(chosen.target)}</span>}
      sub={behind && !waiting ? <span className="tabular-nums">{nf(behind.total)} {behind.total === 1 ? "citation" : "citations"} in {places(chosen.from, behind.list.length)}{period ? `, ${period}` : ""}</span> : undefined}
      actions={<button type="button" onClick={onClose} className="btn btn-sm max-sm:min-h-11"><X className="size-3.5" aria-hidden />Close</button>}
      footer={<>
        What a ribbon counts is one citation for every passage of a talk, and every letter, book chapter or purport, that the citation index finds quoting a verse of this scripture{dated ? "; the list names each talk or letter once, with the verses it quotes" : ""}.
        {behind && behind.folded > 0 && <> {behind.folded === 1 ? "One recording" : `${nf(behind.folded)} recordings`} kept in two transcript files {behind.folded === 1 ? "is" : "are"} listed once, under the first file; the count of citations is the index’s own, which counts both files.</>}
        {" "}A verse’s own page lists every place that quotes it, year by year.
      </>}>
      {lensDrops ? (
        <p className="py-4 text-sm text-muted">Books and purports carry no date, so the time lens leaves them out of the picture and of this list. Clear the lens to list them.</p>
      ) : error ? <ErrorState error={error} /> : waiting || !behind ? <Loading label={`Gathering the ${placesWord(chosen.from)}…`} /> : (
        <>
          {divisions.length > 1 && (
            <div className="mb-3">
              <Seg label="Canto or līlā" value={chosen.target} onChange={onTarget}
                options={[{ value: chosen.book, label: "All" }, ...divisions.map((f) => ({ value: f, label: divLabel(f) }))]} />
            </div>
          )}
          {dated && behind.years.length > 1 && (
            <div className="mb-4">
              <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                <span className="font-medium text-ink">Citations by year</span>
                {yearNow
                  ? <button type="button" onClick={() => onYear(null)} aria-label={`Clear the year filter (${yearNow.y})`} className="ml-auto inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-accent max-sm:min-h-11"><X className="size-3" aria-hidden />{yearText(yearNow)}</button>
                  : <span className="ml-auto text-faint max-sm:hidden">Select a year to list its {placesWord(chosen.from)}</span>}
              </div>
              {/* on a phone the bars are too narrow for a finger (R12): there they are a picture, and the year is chosen in the list under them */}
              <div className="flex h-16 items-end gap-[3px]" role="group" aria-label={`Citations by year — select a year to list its ${placesWord(chosen.from)}`}>
                {behind.years.map((d) => (
                  <button key={d.y} type="button" disabled={!d.n} onClick={() => onYear(year === d.y ? null : d.y)} title={yearText(d)} aria-label={yearText(d)} aria-pressed={year === d.y}
                    className={cn("group flex h-full min-w-0 flex-1 flex-col justify-end rounded-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent max-sm:pointer-events-none", year && year !== d.y && "opacity-35")}>
                    {d.n > 0 ? <span className="block w-full rounded-t-[2px] transition-opacity group-hover:opacity-80" style={{ height: `${(d.n / maxYear) * 100}%`, minHeight: 2, background: color }} /> : <span className="block h-px w-full bg-line" />}
                  </button>
                ))}
              </div>
              <div aria-hidden className="mt-1 flex h-3.5 gap-[3px] text-[11px] leading-none tabular-nums text-faint">
                {behind.years.map((d, i) => (
                  <span key={d.y} className="relative min-w-0 flex-1">
                    {labelled(i, behind.years.length, d.y) && (
                      <span className={cn("absolute top-0 whitespace-nowrap", behind.years.length <= 14 ? "left-1/2 -translate-x-1/2" : i === 0 ? "left-0" : i === behind.years.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2", year === d.y && "font-semibold text-accent")}>
                        {behind.years.length > 6 && behind.years.length <= 14 ? <><span className="sm:hidden">’{d.y.slice(2)}</span><span className="max-sm:hidden">{d.y}</span></> : d.y}
                      </span>
                    )}
                  </span>
                ))}
              </div>
              <label className="mt-3 flex items-center gap-2 text-xs text-muted sm:hidden">
                Year
                <select value={year ?? ""} onChange={(e) => onYear(e.target.value || null)} className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-sm text-ink">
                  <option value="">All years</option>
                  {behind.years.filter((d) => d.n).map((d) => <option key={d.y} value={d.y}>{yearText(d)}</option>)}
                </select>
              </label>
              <p className="mt-2 text-xs text-faint">
                Each bar counts the citations made that year; the tallest stands for {nf(maxYear)}.
                {behind.undated > 0 && <> {nf(behind.undated)} {behind.undated === 1 ? "citation comes" : "citations come"} from {placesWord(chosen.from)} without a year and {behind.undated === 1 ? "is" : "are"} not on the chart.</>}
              </p>
            </div>
          )}
          {!dated && !period && <p className="mb-3 text-xs text-faint">{chosen.from === "book" ? "Book chapters" : "Purports"} carry no date: this list has no years.</p>}
          <div className="grid grid-cols-1 items-start gap-x-6 gap-y-4 lg:grid-cols-[minmax(0,1fr)_260px]">
            <div className="min-w-0">
              <h3 className="mb-1 text-xs font-medium uppercase tracking-wider text-faint">{year ? `${places(chosen.from, shown.length)} of ${year}` : `The ${placesWord(chosen.from)}, ${dated ? "oldest first" : chosen.from === "purport" ? "scripture by scripture" : "book by book"}`}</h3>
              {shown.length === 0 ? <p className="py-4 text-sm text-muted">Nothing {year ? `from ${year}` : "here"}.</p> : (
                <ul className="divide-y divide-line/70">
                  {shown.slice(0, limit).map((p) => {
                    const t = p.kind === "L" ? lists.talks?.get(p.id) : undefined, l = p.kind === "T" ? lists.letters?.get(p.id) : undefined, ch = p.kind === "B" ? lists.chapters?.get(p.id) : undefined;
                    const href = p.kind === "L" ? to.lecture(p.id, p.seg) : p.kind === "T" ? to.letter(p.id) : p.kind === "B" ? to.proseChapter(ch?.code ?? p.id.split("_")[0], p.id) : to.verse(p.id);
                    const name = p.kind === "L" ? (t?.t ?? p.id) : p.kind === "T" ? (l ? `Letter to ${l.to}` : p.id) : p.kind === "B" ? (ch?.title || p.id) : `Purport of ${verseLabel(p.id)}`;
                    // the occasion is named only under "Other talks", which gathers many (a class is a class on every row of "Classes")
                    const where = p.kind === "L" ? [t?.loc, chosen.from === "other" && t ? catLabel(t.cat) : null] : p.kind === "T" ? [l?.loc] : p.kind === "B" ? [ch?.book] : [];
                    return (
                      <li key={p.id} className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-baseline sm:gap-4">
                        {dated && <span className="w-24 shrink-0 text-xs tabular-nums text-faint">{p.date ? short(p.date) : p.year ?? "Undated"}</span>}
                        <span className="min-w-0 flex-1">
                          <Link to={href} className={cn("font-medium text-ink hover:text-accent", TAP)}>{name}</Link>
                          <span className="mt-0.5 block text-xs text-muted">
                            {where.filter(Boolean).map((w, i) => <span key={i}>{w}<span aria-hidden className="text-faint"> · </span></span>)}
                            <span className="tabular-nums">{p.kind === "L" ? `${nf(p.n)} ${p.n === 1 ? "passage" : "passages"}: ` : "quotes "}</span>{versesText(p.verses)}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              {shown.length > limit && (
                <div className="mt-2">
                  <button type="button" onClick={() => setLimit((n) => n + PAGE * 2)} className="btn btn-sm max-sm:min-h-11">Show more <span className="tabular-nums text-faint">({nf(shown.length - limit)} remaining)</span></button>
                </div>
              )}
            </div>
            {verses.length > 0 && (
              <div className="min-w-0 rounded-xl border border-line bg-bg/40 p-3">
                <h3 className="mb-1 text-xs font-medium uppercase tracking-wider text-faint">Most quoted here{year ? ` in ${year}` : ""}</h3>
                <ol className="space-y-0.5">
                  {verses.map(([id, n]) => (
                    <li key={id}>
                      <Link to={to.verse(id)} title="The verse, with every place that quotes it, year by year" className="flex items-baseline justify-between gap-2 rounded px-1 py-0.5 text-sm hover:bg-raised focus-visible:outline-2 focus-visible:outline-accent max-sm:min-h-11 max-sm:items-center">
                        <span className="truncate text-ink">{verseLabel(id)}</span>
                        <span className="shrink-0 tabular-nums text-muted">{nf(n)}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </>
      )}
    </VizCard>
  );
}

export default function FlowsPage() {
  const stats = useStats();
  const pal = usePalette();
  const lens = useLensFilter();
  // The view is in the address (?view=matrix), so it survives a reload and can be linked to. With no choice made, a
  // phone gets the table — its rows are full-size, where the blocks of the diagram are a few pixels high — and a wider
  // screen the diagram. So is the ribbon whose talks are listed (?from=morning_walk&to=SB_7) and the year (?y=1974).
  const [sp, write] = useViewState();
  const view = oneOf(sp.get("view"), ["flows", "matrix"] as const, typeof window !== "undefined" && window.innerWidth < 640 ? "matrix" : "flows");
  const flows = useMemo(() => stats.data?.flows ?? [], [stats.data]);
  const base = useMemo(() => (stats.data ? buildModel(flows, pal) : null), [stats.data, flows, pal]);

  const from = sp.get("from"), target = sp.get("to"), year = sp.get("y");
  const chosenKey = base && from && target && base.sources.includes(from) && flows.some((f) => f.to === target && (FIXED.has(from) ? f.from === from : catGroup(f.from) === from)) ? `${from}|${target}` : null;
  const chosen = useMemo<Chosen | null>(() => { if (!chosenKey) return null; const [f, t] = chosenKey.split("|"); return { from: f, target: t, book: t.split("_")[0] }; }, [chosenKey]);

  /* the citation index itself: every file while a time lens is set (the picture is counted again for that period), the
     chosen scripture's files while a ribbon is listed, none otherwise (the picture of all years is stats.json's) */
  const names = useMemo(() => (lens.active ? xrefFiles(flows) : chosen ? xrefFiles(flows, chosen.book) : []), [lens.active, flows, chosen]);
  const files = useXrefFiles(names);
  const { lists, error: listError, ready } = useLists(lens.active || (!!chosen && !FIXED.has(chosen.from)), lens.active || chosen?.from === "letter", chosen?.from === "book");
  const lensReady = lens.active && !!files.data && !!lists.talks && !!lists.letters;
  const lensFailed = lens.active && !!(files.error || listError);
  const period = lensReady ? lensLabel(lens.from, lens.to, true) : null;
  const model = useMemo(() => (lensReady ? buildModel(periodFlows(files.data!, lists.talks!, lists.letters!, lens.test), pal) : base), [lensReady, files.data, lists, lens, pal, base]);

  const bookFiles = useMemo(() => (chosen ? xrefFiles(flows, chosen.book) : []), [flows, chosen]);
  const lensDrops = !!chosen && lensReady && FIXED.has(chosen.from) && chosen.from !== "letter";
  const behind = useMemo(() => {
    if (!chosen || !files.data || !ready || lensDrops || (lens.active && !lensReady && !lensFailed)) return null;
    const mine = files.data.filter(([n]) => bookFiles.includes(n));
    return behindRibbon(mine, chosen, lists, lensReady ? lens.test : undefined);
  }, [chosen, files.data, ready, lensDrops, lens, lensReady, lensFailed, bookFiles, lists]);

  // a ribbon or a number chosen: its list opens under the picture, which scrolls there and gives it the focus
  const jump = useRef(false);
  const choose = (f: string, t: string) => { jump.current = true; write({ from: f, to: t, y: null }, true); };
  useEffect(() => {
    if (!jump.current || !chosen) return;
    jump.current = false;
    document.getElementById("flows-behind")?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    document.getElementById("flows-behind-title")?.focus({ preventScroll: true });
  }, [chosen]);

  const waitingLens = lens.active && !lensReady && !lensFailed;
  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Explore", to: to.explore() }, { label: "Citation flows" }]} eyebrow="The corpus in pictures" title="Citation flows"
        lede="Every time a talk, a letter or a book quotes scripture, a thread is drawn. Bundled together, the threads show which teachings each setting leans on." />
      <ExploreNav />
      {lens.active && (
        <div className="mb-4">
          <LensBanner />
          <p className="mt-1.5 text-xs text-faint">{lensFailed ? "The citation index or the dates of the talks and letters could not be read, so the picture shows the citations of all years." : "With a time lens the picture counts the citations made in the talks and letters of that period only. Purports and books carry no date and are left out; so are talks and letters without a full date."}</p>
        </div>
      )}
      {stats.isLoading ? <Loading label="Tracing citations…" /> : stats.error || !model ? <ErrorState error={stats.error ?? "stats.json is not available yet"} /> : (
        <>
          <VizCard title="From the setting to the scripture" sub={<>The width of a ribbon is the number of citations{period ? ` made in ${period}` : ""}. Point at a ribbon or a block to isolate its threads; select a ribbon, or a number of the Matrix, to list the talks, letters, chapters or purports behind it — a block opens its own page. “Matrix” gives the same numbers as a table.</>}
            actions={<><PeriodButton /><Seg label="View" value={view} onChange={(v) => write({ view: v })} options={[{ value: "flows", label: "Flows" }, { value: "matrix", label: "Matrix" }]} /></>}
            footer={<ViewFoot>
              Colour marks the collection a source belongs to; each source is named beside its block. {model.hasDivisions ? "The third column splits the Bhāgavatam by canto and the Caitanya-caritāmṛta by līlā where the index records it. " : ""}
              {model.other.length > 0 && <>“Other talks” gathers: {model.other.map(([c, n]) => `${catLabel(c)} (${nf(n)})`).join(", ")}. </>}
              <CiteBasis stats={stats.data} />
            </ViewFoot>}>
            {waitingLens ? <Loading label="Counting the citations of this period…" /> : !model.links.length ? (
              <p className="py-12 text-center text-muted">{period ? `No talk or letter of ${period} quotes scripture in the citation index.` : "No citation flows in the index yet."}</p>
            ) : (
              <>
                {view === "flows" && <Legend className="mb-3" items={[
                  { key: "lectures", label: "Talks of every kind", color: pal.lectures }, { key: "letters", label: "Letters", color: pal.letters },
                  { key: "books", label: "Books", color: pal.books }, { key: "verses", label: "Scripture and its purports", color: pal.verses },
                ]} />}
                {view === "flows" ? <Sankey model={model} pal={pal} chosen={chosen} onChoose={choose} /> : <Matrix model={model} pal={pal} chosen={chosen} onChoose={choose} />}
              </>
            )}
          </VizCard>
          {chosen && (
            <div id="flows-behind" className="mt-5 scroll-mt-24">
              <BehindPanel chosen={chosen} behind={behind} waiting={!behind && !lensDrops} error={files.error ?? listError} files={bookFiles} lists={lists}
                period={period} lensDrops={lensDrops} year={year} pal={pal}
                onTarget={(t) => write({ to: t, y: null })} onYear={(y) => write({ y })} onClose={() => write({ from: null, to: null, y: null })} />
            </div>
          )}
        </>
      )}
    </Page>
  );
}
