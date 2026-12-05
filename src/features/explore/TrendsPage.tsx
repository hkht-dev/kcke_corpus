import { useMemo, useState, type PointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as d3 from "d3";
import { useManifest, useStats } from "@/lib/data";
import { catLabel, to } from "@/lib/refs";
import { ErrorState, Loading, Page, PageHeader, compact, nf } from "@/components/ui";
import type { Manifest, Stats } from "@/lib/types";
import { topRound } from "./CorpusPulse";
import { ExploreNav, Legend, MILESTONES, Seg, Tip, TipHint, TipRow, TipTitle, VizCard, useBox, usePalette, useTip, useYearJump, yearHref, yearRows, type Palette, type YearRow } from "./viz";

const OTHER = "__other";
const human = (k: string) => (k === OTHER ? "Other" : catLabel(k));

/* ------------------------------------------------------------------ streamgraph: talks by category */
function Stream({ rows, pal }: { rows: YearRow[]; pal: Palette }) {
  const [ref, width] = useBox();
  const jump = useYearJump();
  const { tip, show, hide } = useTip();
  const [off, setOff] = useState<Set<string>>(() => new Set());
  const [mode, setMode] = useState<"stream" | "stacked">("stream");
  const [hot, setHot] = useState<{ year: number; key: string | null } | null>(null);

  const cats = useMemo(() => {
    const tot = new Map<string, number>();
    for (const r of rows) for (const [k, v] of Object.entries(r.byCat)) tot.set(k, (tot.get(k) ?? 0) + v);
    const ranked = [...tot.entries()].sort((a, b) => b[1] - a[1]);
    const head = ranked.length <= 8 ? ranked : ranked.slice(0, 7);
    const tail = ranked.slice(head.length);
    const keys = head.map((d) => d[0]);
    const color: Record<string, string> = {};
    keys.forEach((k, i) => { color[k] = pal.cat[i]; });
    const totals: Record<string, number> = Object.fromEntries(head);
    if (tail.length) { keys.push(OTHER); color[OTHER] = pal.other; totals[OTHER] = d3.sum(tail, (d) => d[1]); }
    return { keys, color, totals, tailKeys: new Set(tail.map((d) => d[0])), tailNames: tail.map((d) => catLabel(d[0])) };
  }, [rows, pal]);

  const data = useMemo(() => {
    const yrs = rows.filter((r) => Object.values(r.byCat).some((v) => v > 0)).map((r) => r.year);
    if (!yrs.length) return [] as YearRow[];
    const a = Math.min(...yrs), b = Math.max(...yrs);
    return rows.filter((r) => r.year >= a && r.year <= b);
  }, [rows]);
  const first = data[0]?.year ?? 1966, last = data[data.length - 1]?.year ?? 1977;

  const active = useMemo(() => cats.keys.filter((k) => !off.has(k)), [cats, off]);
  const series = useMemo(() => {
    const val = (r: YearRow, k: string) => (k === OTHER ? d3.sum(Object.entries(r.byCat), ([c, v]) => (cats.tailKeys.has(c) ? v : 0)) : (r.byCat[k] ?? 0));
    return d3.stack<YearRow, string>().keys(active).value((d, k) => val(d, k))
      .offset(mode === "stream" ? d3.stackOffsetWiggle : d3.stackOffsetNone)
      .order(mode === "stream" ? d3.stackOrderInsideOut : d3.stackOrderNone)(data);
  }, [data, active, mode, cats]);

  const W = Math.max(width, 280), H = W < 520 ? 280 : 360;
  const m = { t: 30, r: 14, b: 26, l: mode === "stacked" ? 40 : 14 };
  const x = d3.scaleLinear().domain([first, Math.max(last, first + 1)]).range([m.l, W - m.r]);
  const lo = d3.min(series, (s) => d3.min(s, (p) => p[0])) ?? 0, hi = d3.max(series, (s) => d3.max(s, (p) => p[1])) ?? 1;
  const y = d3.scaleLinear().domain([lo, hi > lo ? hi : lo + 1]).range([H - m.b, m.t]);
  if (mode === "stacked") y.nice(4);
  const area = d3.area<d3.SeriesPoint<YearRow>>().x((p) => x(p.data.year)).y0((p) => y(p[0])).y1((p) => y(p[1])).curve(d3.curveMonotoneX);
  const step = d3.tickStep(0, hi - lo, 3) || 1;
  const everyOther = (W - m.l - m.r) / Math.max(1, last - first) < 36;

  const valueOf = (i: number, k: string) => { const s = series.find((q) => q.key === k); return s && s[i] ? s[i][1] - s[i][0] : 0; };
  const onMove = (e: PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
    if (!box || !data.length) return;
    const px = e.clientX - box.left, py = e.clientY - box.top;
    const yr = Math.max(first, Math.min(last, Math.round(x.invert(px))));
    const i = yr - first;
    const hit = series.find((s) => { const p = s[i]; return !!p && p[1] > p[0] && py <= y(p[0]) && py >= y(p[1]); });
    setHot({ year: yr, key: hit?.key ?? null });
    const ms = MILESTONES.find((q) => q.year === yr);
    show(e, <>
      <TipTitle>{yr}{ms ? <span className="font-normal text-muted"> · {ms.label}</span> : null}</TipTitle>
      {active.map((k) => <TipRow key={k} color={cats.color[k]} label={<span className={hit?.key === k ? "text-ink" : undefined}>{human(k)}</span>} value={nf(valueOf(i, k))} />)}
      <div className="mt-1 border-t border-line pt-1"><TipRow label="All talks shown" value={nf(d3.sum(active, (k) => valueOf(i, k)))} /></div>
      <TipHint>Click to browse {hit && hit.key !== OTHER ? human(hit.key).toLowerCase() + " talks" : "talks"} from {yr}</TipHint>
    </>);
  };

  return (
    <VizCard title="Talks by kind, year by year" sub="Each band is one kind of recorded talk; its thickness is the number of recordings that year."
      actions={<Seg label="Chart layout" value={mode} onChange={setMode} options={[{ value: "stream", label: "Stream" }, { value: "stacked", label: "Stacked" }]} />}
      footer={cats.tailNames.length ? <>“Other” folds together: {cats.tailNames.join(", ")}.</> : undefined}>
      <Legend className="mb-2" items={cats.keys.map((k) => ({ key: k, label: human(k), color: cats.color[k], off: off.has(k), value: nf(cats.totals[k]) }))}
        onToggle={(k) => setOff((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else if (n.size < cats.keys.length - 1) n.add(k); return n; })} />
      <div ref={ref} className="w-full">
        {width > 0 && data.length > 0 && (
          <svg width={W} height={H} role="img" aria-label={`Recorded talks per year by kind, ${first} to ${last}`} className="block">
            {mode === "stacked" && y.ticks(4).map((t) => (
              <g key={t}><line x1={m.l} x2={W - m.r} y1={y(t) + 0.5} y2={y(t) + 0.5} stroke={pal.line} /><text x={m.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10.5} fill={pal.faint} style={{ fontVariantNumeric: "tabular-nums" }}>{nf(t)}</text></g>
            ))}
            {series.map((s) => (
              <path key={s.key} d={area(s) ?? ""} fill={cats.color[s.key]} stroke={pal.surface} strokeWidth={1.5} strokeLinejoin="round"
                opacity={hot?.key && hot.key !== s.key ? 0.45 : 0.92} style={{ transition: "d 500ms ease, opacity 200ms" }} />
            ))}
            {MILESTONES.filter((q) => q.year >= first && q.year <= last).map((q) => (
              <g key={q.year} className="pointer-events-none">
                <line x1={x(q.year) + 0.5} x2={x(q.year) + 0.5} y1={m.t - 8} y2={H - m.b} stroke={pal.faint} strokeOpacity={0.7} />
                <text x={x(q.year) + (q.year - first < (last - first) / 2 ? 5 : -5)} y={m.t - 12} textAnchor={q.year - first < (last - first) / 2 ? "start" : "end"} fontSize={11} fill={pal.muted}>{q.year} · {q.short}</text>
              </g>
            ))}
            {mode === "stream" && (
              <g className="pointer-events-none" transform={`translate(${m.l + 12},${H - m.b - 8})`}>
                <line x1={0.5} x2={0.5} y1={0} y2={-Math.abs(y(lo) - y(lo + step))} stroke={pal.muted} strokeWidth={1.5} />
                <text x={7} y={-2} fontSize={10.5} fill={pal.muted}>{nf(step)} talks</text>
              </g>
            )}
            {hot && <line className="pointer-events-none" x1={x(hot.year) + 0.5} x2={x(hot.year) + 0.5} y1={m.t} y2={H - m.b} stroke={pal.ink} strokeOpacity={0.55} />}
            <line x1={m.l} x2={W - m.r} y1={H - m.b + 0.5} y2={H - m.b + 0.5} stroke={pal.line} />
            {data.filter((r, i) => !everyOther || i % 2 === 0).map((r) => (
              <text key={r.year} x={x(r.year)} y={H - 8} textAnchor={r.year === first ? "start" : r.year === last ? "end" : "middle"} fontSize={10.5} fill={pal.faint} style={{ fontVariantNumeric: "tabular-nums" }}>{r.year}</text>
            ))}
            <rect x={m.l} y={m.t} width={W - m.l - m.r} height={H - m.t - m.b} fill="transparent" className="cursor-pointer" onPointerMove={onMove} onPointerLeave={() => { setHot(null); hide(); }}
              onClick={() => hot && jump(hot.year, "lectures", hot.key && hot.key !== OTHER ? hot.key : undefined)} />
          </svg>
        )}
      </div>
      <Tip tip={tip} />
    </VizCard>
  );
}

/* ------------------------------------------------------------------ small multiples on a shared 1947–1977 axis */
interface Pt { year: number; v: number }
function YearMini({ title, sub, pts, pal, color, mode, unit, kind }: { title: string; sub: string; pts: Pt[]; pal: Palette; color: string; mode: "columns" | "line"; unit: string; kind: "lectures" | "letters" | "timeline" }) {
  const [ref, width] = useBox();
  const jump = useYearJump();
  const { tip, show, hide } = useTip();
  const [hot, setHot] = useState<number | null>(null);
  const W = Math.max(width, 220), H = 200;
  const m = { t: 24, r: 12, b: 22, l: 40 };
  const x = d3.scaleBand<number>().domain(pts.map((p) => p.year)).range([m.l, W - m.r]).paddingInner(0.24);
  const maxV = d3.max(pts, (p) => p.v) ?? 0;
  const y = d3.scaleLinear().domain([0, maxV || 1]).nice(3).range([H - m.b, m.t]);
  const cx = (yr: number) => (x(yr) ?? 0) + x.bandwidth() / 2;
  const bw = Math.min(x.bandwidth(), 24);
  const base = y(0);
  const peak = pts.find((p) => p.v === maxV && maxV > 0);
  const lastPt = pts[pts.length - 1];
  const line = d3.line<Pt>().x((p) => cx(p.year)).y((p) => y(p.v)).curve(d3.curveMonotoneX);
  const area = d3.area<Pt>().x((p) => cx(p.year)).y0(base).y1((p) => y(p.v)).curve(d3.curveMonotoneX);
  const hotPt = hot != null ? pts.find((p) => p.year === hot) : undefined;
  return (
    <VizCard title={title} sub={sub}>
      <div ref={ref} className="w-full">
        {width > 0 && (
          <svg width={W} height={H} role="img" aria-label={`${title}, 1947 to 1977`} className="block">
            {y.ticks(3).map((t) => (
              <g key={t}><line x1={m.l} x2={W - m.r} y1={y(t) + 0.5} y2={y(t) + 0.5} stroke={pal.line} /><text x={m.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10.5} fill={pal.faint} style={{ fontVariantNumeric: "tabular-nums" }}>{compact(t)}</text></g>
            ))}
            <g className="pointer-events-none">
              <line x1={cx(1966) + 0.5} x2={cx(1966) + 0.5} y1={m.t - 6} y2={base} stroke={pal.faint} strokeOpacity={0.7} />
              <text x={cx(1966) - 4} y={m.t - 9} textAnchor="end" fontSize={10} fill={pal.muted}>1966 · ISKCON founded</text>
            </g>
            {mode === "columns" ? pts.map((p) => {
              const h = p.v ? Math.max(1.5, base - y(p.v)) : 0;
              return h > 0 ? <path key={p.year} d={topRound(cx(p.year) - bw / 2, base - h, bw, h, 3)} fill={color} opacity={hot != null && hot !== p.year ? 0.45 : 1} style={{ transition: "opacity 160ms" }} /> : null;
            }) : (
              <g className="pointer-events-none">
                <path d={area(pts) ?? ""} fill={color} fillOpacity={0.12} />
                <path d={line(pts) ?? ""} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {lastPt && <circle cx={cx(lastPt.year)} cy={y(lastPt.v)} r={4} fill={color} stroke={pal.surface} strokeWidth={2} />}
                {hotPt && <circle cx={cx(hotPt.year)} cy={y(hotPt.v)} r={4} fill={color} stroke={pal.surface} strokeWidth={2} />}
              </g>
            )}
            {mode === "columns" && peak && <text className="pointer-events-none" x={cx(peak.year)} y={y(peak.v) - 5} textAnchor={peak.year >= 1975 ? "end" : "middle"} fontSize={10.5} fontWeight={600} fill={pal.ink}>{compact(peak.v)}</text>}
            {mode === "line" && lastPt && <text className="pointer-events-none" x={cx(lastPt.year) - 8} y={y(lastPt.v) - 8} textAnchor="end" fontSize={10.5} fontWeight={600} fill={pal.ink}>{compact(lastPt.v)}</text>}
            {hot != null && mode === "line" && <line className="pointer-events-none" x1={cx(hot) + 0.5} x2={cx(hot) + 0.5} y1={m.t} y2={base} stroke={pal.ink} strokeOpacity={0.5} />}
            <line x1={m.l} x2={W - m.r} y1={base + 0.5} y2={base + 0.5} stroke={pal.faint} strokeOpacity={0.6} />
            {[1950, 1960, 1970, 1977].map((t) => <text key={t} x={cx(t)} y={H - 6} textAnchor={t === 1977 ? "end" : "middle"} fontSize={10.5} fill={pal.faint} style={{ fontVariantNumeric: "tabular-nums" }}>{t}</text>)}
            {pts.map((p) => (
              <rect key={p.year} x={(x(p.year) ?? 0) - x.step() * 0.12} y={m.t} width={x.step()} height={base - m.t} fill="transparent" className="cursor-pointer"
                onPointerMove={(e) => { setHot(p.year); const ms = MILESTONES.find((q) => q.year === p.year); show(e, <><TipTitle>{p.year}</TipTitle><TipRow color={color} label={unit} value={nf(p.v)} />{ms && <TipHint>{ms.label}</TipHint>}</>); }}
                onPointerLeave={() => { setHot(null); hide(); }} onClick={() => jump(p.year, kind)} />
            ))}
          </svg>
        )}
      </div>
      <Tip tip={tip} />
    </VizCard>
  );
}

/* ------------------------------------------------------------------ donut with a readable legend */
function Donut({ title, sub, entries, pal }: { title: string; sub: string; entries: [string, number][]; pal: Palette }) {
  const nav = useNavigate();
  const { tip, show, hide } = useTip();
  const [hot, setHot] = useState<string | null>(null);
  const segs = useMemo(() => {
    const ranked = [...entries].filter((d) => d[1] > 0).sort((a, b) => b[1] - a[1]);
    const keep = ranked.slice(0, ranked.length <= 6 ? 6 : 5);
    const rest = ranked.slice(keep.length);
    const order = keep.map((d) => d[0]).sort(); // colour follows the entity (alphabetical slot), not its rank
    const out = keep.map(([k, n]) => ({ key: k, label: k.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()), n, color: pal.cat[order.indexOf(k)] }));
    if (rest.length) out.push({ key: OTHER, label: `Other (${rest.length})`, n: d3.sum(rest, (d) => d[1]), color: pal.other });
    return out;
  }, [entries, pal]);
  const total = d3.sum(segs, (s) => s.n);
  const R = 74;
  const arcs = d3.pie<(typeof segs)[number]>().value((s) => s.n).sort(null).padAngle(0.03)(segs);
  const arc = d3.arc<d3.PieArcDatum<(typeof segs)[number]>>().innerRadius(R * 0.66).outerRadius(R).cornerRadius(3);
  const pct = (n: number) => (total ? `${((100 * n) / total).toFixed(n / total < 0.1 ? 1 : 0)}%` : "–");
  return (
    <VizCard title={title} sub={sub}>
      {total === 0 ? <p className="py-8 text-center text-sm text-muted">No data in the index yet.</p> : (
        <div className="flex flex-wrap items-center gap-5">
          <svg width={R * 2 + 8} height={R * 2 + 8} viewBox={`${-R - 4} ${-R - 4} ${R * 2 + 8} ${R * 2 + 8}`} role="img" aria-label={`${title}: ${segs.map((s) => `${s.label} ${pct(s.n)}`).join(", ")}`} className="shrink-0">
            {arcs.map((a) => (
              <path key={a.data.key} d={arc(a) ?? ""} fill={a.data.color} className="cursor-pointer" opacity={hot && hot !== a.data.key ? 0.4 : 1} style={{ transition: "opacity 160ms" }}
                onPointerMove={(e) => { setHot(a.data.key); show(e, <><TipTitle>{a.data.label}</TipTitle><TipRow color={a.data.color} label="Files" value={nf(a.data.n)} /><TipRow label="Share" value={pct(a.data.n)} /><TipHint>How this is assessed → About</TipHint></>); }}
                onPointerLeave={() => { setHot(null); hide(); }} onClick={() => nav(to.about())} />
            ))}
            <text textAnchor="middle" y={-2} fontSize={22} fontWeight={600} fill={pal.ink} className="font-sans">{compact(total)}</text>
            <text textAnchor="middle" y={15} fontSize={10.5} fill={pal.faint}>files</text>
          </svg>
          <table className="min-w-[180px] flex-1 text-sm">
            <tbody>
              {segs.map((s) => (
                <tr key={s.key} onPointerEnter={() => setHot(s.key)} onPointerLeave={() => setHot(null)} className={hot === s.key ? "text-ink" : "text-muted"}>
                  <td className="py-1 pr-2"><span className="flex items-center gap-2"><span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} /><span className="break-words">{s.label}</span></span></td>
                  <td className="py-1 pl-2 text-right tabular-nums text-ink">{nf(s.n)}</td>
                  <td className="w-12 py-1 pl-2 text-right tabular-nums text-faint">{pct(s.n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Tip tip={tip} />
    </VizCard>
  );
}

/* ------------------------------------------------------------------ pipeline health */
const QUALITY: { key: keyof Stats["quality"]; label: string; hint: string; of?: (m: Manifest) => number; ofLabel?: string }[] = [
  { key: "undatedLetters", label: "Undated letters", hint: "Letters with no usable date in the source", of: (m) => m.counts.letters, ofLabel: "of all letters" },
  { key: "unresolvedReplies", label: "Unresolved replies", hint: "Replies whose earlier letter has not been matched", of: (m) => m.counts.letters, ofLabel: "of all letters" },
  { key: "unknownLocations", label: "Unknown locations", hint: "Talks and letters with no recorded place", of: (m) => m.counts.lectures + m.counts.letters, ofLabel: "of talks and letters" },
  { key: "ungeocodedPlaces", label: "Places not yet mapped", hint: "Named places still without coordinates", of: (m) => m.counts.places, ofLabel: "of all places" },
  { key: "segmentsWithoutTimestamps", label: "Segments without timestamps", hint: "Talk segments not yet aligned to a time code" },
];
function Health({ stats, manifest }: { stats: Stats; manifest?: Manifest }) {
  return (
    <VizCard title="Pipeline health" sub="What the source files still leave open. Nothing is hidden or patched: these gaps are counted straight from the corpus."
      footer={<>Method and provenance are described on the <Link to={to.about()} className="text-accent hover:underline">About</Link> and <Link to={to.openData()} className="text-accent hover:underline">Open data</Link> pages.</>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {QUALITY.map((q) => {
          const n = stats.quality?.[q.key] ?? 0;
          const denom = manifest && q.of ? q.of(manifest) : 0;
          const share = denom > 0 ? Math.min(1, n / denom) : null;
          return (
            <div key={q.key} className="rounded-xl border border-line bg-bg/40 p-3">
              <div className="text-xs text-muted">{q.label}</div>
              <div className="mt-1 font-sans text-2xl font-semibold text-ink">{nf(n)}</div>
              {share != null ? (
                <>
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-raised" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)} aria-label={`${q.label} ${q.ofLabel}`}>
                    <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(share * 100, n > 0 ? 1.5 : 0)}%` }} />
                  </div>
                  <div className="mt-1 text-[11px] tabular-nums text-faint">{(share * 100).toFixed(share < 0.1 ? 1 : 0)}% {q.ofLabel}</div>
                </>
              ) : <div className="mt-2 h-1" />}
              <div className="mt-1.5 text-[11px] leading-snug text-faint">{q.hint}</div>
            </div>
          );
        })}
      </div>
    </VizCard>
  );
}

/* ------------------------------------------------------------------ page */
export default function TrendsPage() {
  const stats = useStats();
  const manifest = useManifest();
  const pal = usePalette();
  const rows = useMemo(() => yearRows(stats.data, 1947, 1977), [stats.data]);
  const cum = useMemo(() => { let s = 0; return rows.map((r) => ({ year: r.year, v: (s += r.words) })); }, [rows]);
  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Explore", to: to.explore() }, { label: "Trends" }]} eyebrow="The corpus in pictures" title="Trends"
        lede="Three decades of teaching, counted year by year: what was spoken, what was written, and how the record grew." />
      <ExploreNav />
      {stats.isLoading ? <Loading label="Loading corpus statistics…" /> : stats.error || !stats.data ? <ErrorState error={stats.error ?? "stats.json is not available yet"} /> : (
        <div className="space-y-5">
          <Stream rows={rows} pal={pal} />
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <YearMini title="Letters per year" sub="Dated letters written each year" pts={rows.map((r) => ({ year: r.year, v: r.letters }))} pal={pal} color={pal.letters} mode="columns" unit="Letters" kind="letters" />
            <YearMini title="Words per year" sub="Words spoken and written each year" pts={rows.map((r) => ({ year: r.year, v: r.words }))} pal={pal} color={pal.lectures} mode="columns" unit="Words" kind="timeline" />
            <YearMini title="The record grows" sub="Cumulative words of dated talks and letters" pts={cum} pal={pal} color={pal.accent} mode="line" unit="Words so far" kind="timeline" />
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Donut title="Authority" sub="Files by authority code" entries={Object.entries(stats.data.authority ?? {})} pal={pal} />
            <Donut title="Verification" sub="Files by verification status" entries={Object.entries(stats.data.verification ?? {})} pal={pal} />
          </div>
          <Health stats={stats.data} manifest={manifest.data} />
          <details className="card p-4 text-sm">
            <summary className="cursor-pointer text-muted hover:text-ink">View the yearly figures as a table</summary>
            <div className="scrollbar-thin mt-3 max-h-96 overflow-auto">
              <table className="w-full min-w-[360px] text-right tabular-nums">
                <thead className="sticky top-0 bg-surface text-xs uppercase tracking-wider text-faint"><tr><th className="py-1.5 text-left font-medium">Year</th><th className="font-medium">Talks</th><th className="font-medium">Letters</th><th className="font-medium">Words</th></tr></thead>
                <tbody>
                  {rows.filter((r) => r.lectures || r.letters || r.words).map((r) => (
                    <tr key={r.year} className="border-t border-line text-muted">
                      <td className="py-1.5 text-left"><Link to={yearHref(r.year)} className="text-ink hover:text-accent">{r.year}</Link></td>
                      <td><Link to={yearHref(r.year, "lectures")} className="hover:text-accent">{nf(r.lectures)}</Link></td>
                      <td><Link to={yearHref(r.year, "letters")} className="hover:text-accent">{nf(r.letters)}</Link></td>
                      <td>{nf(r.words)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </Page>
  );
}
