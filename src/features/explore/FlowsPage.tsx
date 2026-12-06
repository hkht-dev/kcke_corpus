import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { sankey as d3Sankey, sankeyLeft, sankeyLinkHorizontal, type SankeyLink, type SankeyNode } from "d3-sankey";
import { useStats } from "@/lib/data";
import { BOOK_SHORT, BOOK_TITLES, catLabel, divisionLabel, to } from "@/lib/refs";
import type { Stats } from "@/lib/types";
import { ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { heatScale } from "@/features/reader/lib";
import { catGroup } from "@/features/lectures/lib";
import { TALK_KIND_PLURAL } from "@/features/timeplace/shared";
import { CiteBasis, ExploreNav, Legend, Seg, Tip, TipHint, TipRow, TipTitle, ViewFoot, VizCard, oneOf, useBox, usePalette, useTip, useViewState, type Palette } from "./viz";

type Kind = "source" | "book" | "division";
interface FNode { id: string; label: string; long: string; kind: Kind; color: string; href: string }
interface FLink { source: string; target: string; value: number }
type SN = SankeyNode<FNode, FLink>;
type SL = SankeyLink<FNode, FLink>;

const BOOK_ORDER = ["BG", "SB", "CC", "ISO", "NOI"];
const LILA_ORDER = ["ADI", "MADHYA", "ANTYA"];
const LILA: Record<string, string> = { ADI: "Ādi-līlā", MADHYA: "Madhya-līlā", ANTYA: "Antya-līlā" };
function divLabel(key: string) {
  const p = key.split("_");
  if (p[0] === "SB" && p.length === 2) return `Canto ${parseInt(p[1], 10)}`;
  if (p[0] === "CC" && p.length === 2) return LILA[p[1]] ?? p[1];
  return divisionLabel(key);
}
/** sources that are not kinds of talk: letters, prose books, and the purports of other verses */
const FIXED = new Set(["letter", "book", "purport"]);
/** The kinds of talk are the six of the whole site, under the names Trends gives them ("Classes", "Room conversations",
    "Morning walks", "Initiations", "Interviews", "Other talks"): one name per kind on every picture. */
const srcLabel = (f: string) => (f === "letter" ? "Letters" : f === "book" ? "Books" : f === "purport" ? "Verse purports" : (TALK_KIND_PLURAL[f] ?? catLabel(f)));
const srcHref = (f: string) => (f === "letter" ? to.letters() : f === "book" ? to.proseBooks() : f === "purport" ? to.library() : `${to.lectures()}?cat=${encodeURIComponent(f)}`);
/** One colour per collection: every kind of talk is the talks colour (each source is named beside its block). */
const srcColor = (f: string, pal: Palette) => (f === "letter" ? pal.letters : f === "book" ? pal.books : f === "purport" ? pal.verses : pal.lectures);

function buildModel(flows: Stats["flows"], pal: Palette) {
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

/* ------------------------------------------------------------------ sankey */
function Sankey({ model, pal }: { model: ReturnType<typeof buildModel>; pal: Palette }) {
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
  if (!graph) return <p className="py-12 text-center text-muted">No citation flows in the index yet.</p>;
  const src = (l: SL) => l.source as SN, tgt = (l: SL) => l.target as SN;
  const linkOn = (l: SL, i: number) => !hot || hot.link === i || (hot.node != null && (src(l).id === hot.node || tgt(l).id === hot.node));
  const nodeOn = (n: SN) => !hot || hot.node === n.id || graph.links.some((l, i) => linkOn(l, i) && (hot.link === i || hot.node != null) && (src(l).id === n.id || tgt(l).id === n.id));
  const cols = [...new Set(graph.nodes.map((n) => Math.round(n.x0 ?? 0)))].sort((a, b) => a - b);
  const heads = ["Who is citing", "Scripture cited", "Canto or līlā"];
  return (
    <div ref={ref} className="w-full">
      {width > 0 && (
        <svg width={W} height={H} role="group" aria-label="Diagram of citations from kinds of talks, letters and books to the scriptures they cite. Every block is a link; the Matrix view gives the same numbers as a table." className="block">
          {cols.map((cx, i) => <text key={cx} x={i === cols.length - 1 ? W - 1 : i === 0 ? 1 : cx + 6} y={11} textAnchor={i === cols.length - 1 ? "end" : i === 0 ? "start" : "middle"} fontSize={11} letterSpacing="0.08em" fill={pal.faint} style={{ textTransform: "uppercase" }}>{heads[i] ?? ""}</text>)}
          <g fill="none">
            {graph.links.map((l, i) => (
              <path key={i} d={path(l) ?? ""} stroke={src(l).color} strokeWidth={Math.max(1, l.width ?? 1)} strokeOpacity={hot ? (linkOn(l, i) ? 0.7 : 0.07) : 0.3} className="cursor-pointer" style={{ transition: "stroke-opacity 180ms", mixBlendMode: pal.dark ? "screen" : "multiply" }}
                onPointerMove={(e) => { setHot({ link: i }); show(e, <><TipTitle>{src(l).long} → {tgt(l).long}</TipTitle><TipRow color={src(l).color} label="Citations" value={nf(l.value)} /><TipRow label={`Share of ${src(l).label}`} value={`${((100 * l.value) / (src(l).value || 1)).toFixed(1)}%`} /><TipHint>Click to open {tgt(l).long}</TipHint></>); }}
                onPointerLeave={() => { setHot(null); hide(); }} onClick={() => nav(tgt(l).href)} />
            ))}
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
function Matrix({ model, pal }: { model: ReturnType<typeof buildModel>; pal: Palette }) {
  const max = Math.max(1, ...model.sources.flatMap((s) => [...model.matrix.get(s)!.values()]));
  const scale = heatScale(max);      // at most five shades, each with its range in the legend below; the number in a cell is exact
  const shade = (level: number) => `color-mix(in oklab, ${pal.verses} ${Math.round((0.14 + 0.76 * level) * 100)}%, ${pal.surface})`;
  const colTotal = (b: string) => model.sources.reduce((a, s) => a + (model.matrix.get(s)!.get(b) ?? 0), 0);
  return (
    <>
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[520px] border-separate border-spacing-[2px] text-sm tabular-nums">
        <caption className="sr-only">Citations by source kind (rows) and scripture cited (columns)</caption>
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
                  const n = row.get(b) ?? 0, t = scale.level(n);
                  return (
                    <td key={b} className="rounded-[4px] px-2 py-1.5 text-right" title={`${srcLabel(s)} → ${BOOK_TITLES[b] ?? b}: ${nf(n)} citations`}
                      style={{ background: n ? shade(t) : pal.raised, color: t > 0.7 ? pal.bg : pal.ink, opacity: n ? 1 : 0.55 }}>
                      {n ? nf(n) : "·"}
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

export default function FlowsPage() {
  const stats = useStats();
  const pal = usePalette();
  // The view is in the address (?view=matrix), so it survives a reload and can be linked to. With no choice made, a
  // phone gets the table — its rows are full-size, where the blocks of the diagram are a few pixels high — and a wider
  // screen the diagram.
  const [sp, write] = useViewState();
  const view = oneOf(sp.get("view"), ["flows", "matrix"] as const, typeof window !== "undefined" && window.innerWidth < 640 ? "matrix" : "flows");
  const model = useMemo(() => (stats.data ? buildModel(stats.data.flows ?? [], pal) : null), [stats.data, pal]);
  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Explore", to: to.explore() }, { label: "Citation flows" }]} eyebrow="The corpus in pictures" title="Citation flows"
        lede="Every time a talk, a letter or a book quotes scripture, a thread is drawn. Bundled together, the threads show which teachings each setting leans on." />
      <ExploreNav />
      {stats.isLoading ? <Loading label="Tracing citations…" /> : stats.error || !model ? <ErrorState error={stats.error ?? "stats.json is not available yet"} /> : (
        <VizCard title="From the setting to the scripture" sub="The width of a ribbon is the number of citations. Point at a ribbon or a block to isolate its threads; select a block to open it. “Matrix” gives the same numbers as a table."
          actions={<Seg label="View" value={view} onChange={(v) => write({ view: v })} options={[{ value: "flows", label: "Flows" }, { value: "matrix", label: "Matrix" }]} />}
          footer={<ViewFoot>
            Colour marks the collection a source belongs to; each source is named beside its block. {model.hasDivisions ? "The third column splits the Bhāgavatam by canto and the Caitanya-caritāmṛta by līlā where the index records it. " : ""}
            {model.other.length > 0 && <>“Other talks” gathers: {model.other.map(([c, n]) => `${catLabel(c)} (${nf(n)})`).join(", ")}. </>}
            <CiteBasis stats={stats.data} />
          </ViewFoot>}>
          {view === "flows" && <Legend className="mb-3" items={[
            { key: "lectures", label: "Talks of every kind", color: pal.lectures }, { key: "letters", label: "Letters", color: pal.letters },
            { key: "books", label: "Books", color: pal.books }, { key: "verses", label: "Scripture and its purports", color: pal.verses },
          ]} />}
          {view === "flows" ? <Sankey model={model} pal={pal} /> : <Matrix model={model} pal={pal} />}
        </VizCard>
      )}
    </Page>
  );
}
