/* Trends: the record year by year — the kinds of talk, the letters, the words, and what the sources leave open.
   Every number is counted from the talk and letter indexes (one recording is one talk), so each mark opens a list of the same size. */
import { useMemo, useState, type PointerEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import * as d3 from "d3";
import { useLetters, useManifest, useStats } from "@/lib/data";
import { to } from "@/lib/refs";
import { useTimeLens } from "@/lib/store";
import { ErrorState, Loading, Page, PageHeader, compact, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { LectureStub, LetterStub, Manifest, Stats } from "@/lib/types";
import { CAT_GROUPS, TALK_KIND_COLOR, type CatGroup } from "@/features/lectures/lib";
import { LensBanner, lensLabel, useLensFilter, type LensFilter } from "@/features/shell/TimeLens";
import { TALK_KIND_PLURAL, useRecordings, yearOfRecord } from "@/features/timeplace/shared";
import { topRound } from "./CorpusPulse";
import { AXIS_FROM, EARLY_LABEL, ExploreNav, Legend, MILESTONES, Tip, TipHint, TipRow, TipTitle, ViewFoot, VizCard, columnInLens, earlyAxis, earlyHref, foldEarly, lensHint, otherKinds, useBox, useTip, useViewState, useYearSeries, yearHref, yearInLens, type YearPoint, type YearSeries } from "./viz";

const TALKS = "var(--c-lectures)", LETTERS = "var(--c-letters)";
const tnum = { fontVariantNumeric: "tabular-nums" } as const;

/* ------------------------------------------------------------------ talks by kind: stacked columns */
function KindsChart({ series, lens }: { series: YearSeries; lens: LensFilter }) {
  const [ref, width] = useBox();
  const nav = useNavigate();
  const { tip, show, hide } = useTip();
  const [off, setOff] = useState<Set<CatGroup>>(() => new Set());
  const [hot, setHot] = useState<{ year: number; key: CatGroup | null } | null>(null);

  const data = useMemo(() => {
    const ys = series.rows.filter((r) => r.talks > 0);
    return ys.length ? series.rows.filter((r) => r.year >= ys[0].year && r.year <= ys[ys.length - 1].year) : [];
  }, [series]);
  const totals = useMemo(() => Object.fromEntries(CAT_GROUPS.map((g) => [g, d3.sum(data, (r) => r.kinds[g])])) as Record<CatGroup, number>, [data]);
  const present = CAT_GROUPS.filter((g) => totals[g] > 0);      // fixed order: classes at the base
  const active = present.filter((g) => !off.has(g));
  const first = data[0]?.year ?? 1966, last = data[data.length - 1]?.year ?? 1977;

  const W = Math.max(width, 280), H = W < 520 ? 290 : 360;
  const m = { t: 22, r: 8, b: 26, l: 44 };
  const x = d3.scaleBand<number>().domain(data.map((r) => r.year)).range([m.l, W - m.r]).paddingInner(0.26).paddingOuter(0.12);
  const colTotal = (r: YearPoint) => d3.sum(active, (g) => r.kinds[g]);
  const maxV = d3.max(data, colTotal) ?? 0;
  const y = d3.scaleLinear().domain([0, maxV || 1]).nice(4).range([H - m.b, m.t]);
  const base = y(0), bw = Math.min(x.bandwidth(), 76);
  const peak = data.find((r) => colTotal(r) === maxV && maxV > 0);

  const over = (e: PointerEvent, r: YearPoint, g: CatGroup | null) => {
    setHot({ year: r.year, key: g });
    const ms = MILESTONES.find((q) => q.year === r.year);
    show(e, <>
      <TipTitle>{r.year}{ms ? <span className="font-normal text-muted"> · {ms.label}</span> : null}</TipTitle>
      {active.map((k) => <TipRow key={k} color={TALK_KIND_COLOR[k]} label={<span className={g === k ? "font-medium text-ink" : undefined}>{TALK_KIND_PLURAL[k]}</span>} value={nf(r.kinds[k])} />)}
      <div className="mt-1 border-t border-line pt-1"><TipRow label={active.length === present.length ? "All talks" : "Talks shown"} value={nf(colTotal(r))} /></div>
      <TipHint>Select to open the {g ? TALK_KIND_PLURAL[g].toLowerCase() : "talks"} of {r.year}</TipHint>
      {lensHint(r.year, lens) && <TipHint>{lensHint(r.year, lens)}</TipHint>}
    </>);
  };
  const out = () => { setHot(null); hide(); };

  return (
    <VizCard title="Talks by kind, year by year" sub="Recordings per year. Each column is one year; its coloured parts are the kinds of talk, classes at the base."
      footer={<>{series.other.length > 0 && <>“Other talks” gathers: {otherKinds(series)}. </>}A recording that the source holds in two files is counted once{series.partial > 0 ? "; a talk dated to a month or a year only is counted in its year" : ""}.</>}>
      <Legend className="mb-3" items={present.map((g) => ({ key: g, label: TALK_KIND_PLURAL[g], color: TALK_KIND_COLOR[g], off: off.has(g), value: nf(totals[g]) }))}
        onToggle={(k) => setOff((s) => { const n = new Set(s); const g = k as CatGroup; if (n.has(g)) n.delete(g); else if (n.size < present.length - 1) n.add(g); return n; })} />
      <div ref={ref} className="w-full">
        {width > 0 && data.length > 0 && (
          <svg width={W} height={H} role="img" className="block"
            aria-label={`Recorded talks per year by kind, ${first} to ${last}: ${data.map((r) => `${r.year} ${nf(r.talks)}`).join(", ")}. The table at the end of the page gives every number as a link.`}>
            {y.ticks(4).map((t) => (
              <g key={t}><line x1={m.l} x2={W - m.r} y1={y(t) + 0.5} y2={y(t) + 0.5} stroke="var(--line)" strokeDasharray={t ? "2 4" : undefined} />
                <text x={m.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize={11} fill="var(--faint)" style={tnum}>{nf(t)}</text></g>
            ))}
            {data.map((r) => {
              const cx = (x(r.year) ?? 0) + (x.bandwidth() - bw) / 2;
              let acc = 0;
              const segs = active.filter((g) => r.kinds[g] > 0).map((g) => { const v0 = acc; acc += r.kinds[g]; return { g, y0: y(v0), y1: y(acc) }; });
              return (
                <g key={r.year} opacity={!yearInLens(r.year, lens) ? 0.3 : hot && hot.year !== r.year ? 0.6 : 1} style={{ transition: "opacity 160ms" }}>
                  <rect x={(x(r.year) ?? 0) - (x.step() - x.bandwidth()) / 2} y={m.t} width={x.step()} height={base - m.t} fill={hot?.year === r.year ? "var(--raised)" : "transparent"} className="cursor-pointer"
                    onPointerMove={(e) => over(e, r, null)} onPointerLeave={out} onClick={() => nav(yearHref(r.year, "lectures"))} />
                  {segs.map((s, i) => {
                    const gap = i > 0 && s.y0 - s.y1 > 3.5 ? 2 : 0, h = Math.max(1, s.y0 - s.y1 - gap);
                    return <path key={s.g} d={topRound(cx, s.y1, bw, h, i === segs.length - 1 ? 4 : 0)} fill={TALK_KIND_COLOR[s.g]} className="cursor-pointer"
                      opacity={hot?.year === r.year && hot.key && hot.key !== s.g ? 0.55 : 1}
                      onPointerMove={(e) => over(e, r, s.g)} onPointerLeave={out} onClick={() => nav(yearHref(r.year, "lectures", s.g))} />;
                  })}
                </g>
              );
            })}
            {peak && <text className="pointer-events-none" x={(x(peak.year) ?? 0) + x.bandwidth() / 2} y={y(maxV) - 6} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--ink)" style={tnum}>{nf(maxV)}</text>}
            {data.map((r) => (
              <text key={r.year} x={(x(r.year) ?? 0) + x.bandwidth() / 2} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--muted)" style={tnum}>{x.step() >= 40 ? r.year : `’${String(r.year).slice(2)}`}</text>
            ))}
          </svg>
        )}
      </div>
      <Tip tip={tip} />
    </VizCard>
  );
}

/* ------------------------------------------------------------------ small multiples on one year axis (1947–64 gathered, then 1965–1977) */
interface MiniSeries { label: string; color: string }
interface MiniPt { year: number | null; v: number[] }      // year null: the column that gathers 1947–1964
function YearMini({ title, sub, series, pts, mode, kind, lens, unit }: {
  title: string; sub: string; series: MiniSeries[]; pts: MiniPt[]; mode: "columns" | "area"; kind: "lectures" | "letters" | "timeline"; lens?: LensFilter; unit: string;
}) {
  const [ref, width] = useBox();
  const nav = useNavigate();
  const { tip, show, hide } = useTip();
  const [hot, setHot] = useState<number | null>(null);      // index into pts
  const W = Math.max(width, 220), H = 214;
  const m = { t: 26, r: 10, b: 24, l: 40 };
  const ax = earlyAxis(m.l, W - m.r);
  const total = (p: MiniPt) => d3.sum(p.v);
  const maxV = d3.max(pts, total) ?? 0;
  const y = d3.scaleLinear().domain([0, maxV || 1]).nice(3).range([H - m.b, m.t]);
  const base = y(0), bw = Math.min(ax.bw, 26);
  const slotX = (p: MiniPt) => (p.year == null ? m.l : ax.x(p.year) - (ax.slot - ax.bw) / 2);
  const mid = (p: MiniPt) => (p.year == null ? ax.stubX : ax.x(p.year)) + ax.bw / 2;
  const peakI = pts.findIndex((p) => total(p) === maxV && maxV > 0);
  const lastPt = pts[pts.length - 1];
  const x66 = ax.x(1966) + ax.bw / 2;
  const ticks = ax.slot >= 22 ? [1970, 1975, 1977].concat(ax.slot >= 30 ? [AXIS_FROM] : []) : [1970, 1977];
  const name = (p: MiniPt) => (p.year == null ? `1947–${AXIS_FROM - 1}` : String(p.year));
  // stacked areas for the running total: one band per series, the first at the base
  const bands = series.map((_, k) => d3.area<MiniPt>().x(mid).y0((p) => y(d3.sum(p.v.slice(0, k)))).y1((p) => y(d3.sum(p.v.slice(0, k + 1)))).curve(d3.curveMonotoneX)(pts) ?? "");
  return (
    <VizCard title={title} sub={sub}>
      {(series.length > 1 || mode === "area") && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <Legend items={series.map((s) => ({ key: s.label, label: s.label, color: s.color }))} />
          {mode === "area" && lastPt && <span className="text-xs tabular-nums text-muted"><span className="font-semibold text-ink">{compact(total(lastPt))}</span> by the end of 1977</span>}
        </div>
      )}
      <div ref={ref} className="w-full">
        {width > 0 && pts.length > 0 && (
          <svg width={W} height={H} role="img" className="block"
            aria-label={`${title}. ${pts.map((p) => `${name(p)}: ${series.map((s, k) => `${nf(p.v[k])} ${s.label.toLowerCase()}`).join(", ")}`).join("; ")}. ${unit}. The table at the end of the page repeats these numbers.`}>
            {y.ticks(3).map((t) => (
              <g key={t}><line x1={m.l} x2={W - m.r} y1={y(t) + 0.5} y2={y(t) + 0.5} stroke="var(--line)" strokeDasharray={t ? "2 4" : undefined} />
                <text x={m.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize={11} fill="var(--faint)" style={tnum}>{compact(t)}</text></g>
            ))}
            <g className="pointer-events-none">
              <line x1={x66 + 0.5} x2={x66 + 0.5} y1={m.t - 8} y2={base} stroke="var(--faint)" strokeOpacity={0.7} />
              <text x={x66 + 5} y={m.t - 11} fontSize={11} fill="var(--muted)">1966 · ISKCON founded</text>
            </g>
            {mode === "columns" ? pts.map((p, i) => {
              let acc = 0; const left = mid(p) - bw / 2; const n = p.v.filter((v) => v > 0).length; let drawn = 0;
              const dim = (hot != null && hot !== i) || (!!lens && !columnInLens(p.year, lens));
              return (
                <g key={i} opacity={dim ? 0.4 : 1} style={{ transition: "opacity 160ms" }}>
                  {p.v.map((v, k) => {
                    if (!(v > 0)) return null;
                    const y0 = y(acc); acc += v; const y1 = Math.min(y(acc), y0 - 1.5); const gap = drawn > 0 && y0 - y1 > 3.5 ? 2 : 0; drawn++;
                    return <path key={k} d={topRound(left, y1, bw, y0 - y1 - gap, drawn === n ? 3 : 0)} fill={series[k].color} />;
                  })}
                </g>
              );
            }) : (
              <g className="pointer-events-none">
                {bands.map((d, k) => <path key={k} d={d} fill={series[k].color} stroke="var(--surface)" strokeWidth={1} />)}
                {hot != null && <line x1={mid(pts[hot]) + 0.5} x2={mid(pts[hot]) + 0.5} y1={m.t} y2={base} stroke="var(--ink)" strokeOpacity={0.5} />}
              </g>
            )}
            {mode === "columns" && peakI >= 0 && <text className="pointer-events-none" x={mid(pts[peakI])} y={y(maxV) - 5} textAnchor={(pts[peakI].year ?? 0) >= 1976 ? "end" : "middle"} fontSize={11} fontWeight={600} fill="var(--ink)" style={tnum}>{compact(maxV)}</text>}
            <line x1={m.l} x2={ax.breakX - ax.slot * 0.14} y1={base + 0.5} y2={base + 0.5} stroke="var(--faint)" strokeOpacity={0.6} />
            <line x1={ax.breakX + ax.slot * 0.14} x2={W - m.r} y1={base + 0.5} y2={base + 0.5} stroke="var(--faint)" strokeOpacity={0.6} />
            <text x={m.l} y={H - 7} fontSize={11} fill="var(--faint)" style={tnum}>{EARLY_LABEL}</text>
            {ticks.map((t) => <text key={t} x={ax.x(t) + ax.bw / 2} y={H - 7} textAnchor={t === 1977 ? "end" : "middle"} fontSize={11} fill="var(--faint)" style={tnum}>{t}</text>)}
            {pts.map((p, i) => (
              <rect key={i} x={slotX(p)} y={m.t} width={p.year == null ? ax.slot * 1.25 : ax.slot} height={base - m.t} fill="transparent" className="cursor-pointer"
                onPointerMove={(e) => { setHot(i); const ms = MILESTONES.find((q) => q.year === p.year); show(e, <>
                  <TipTitle>{name(p)}{ms ? <span className="font-normal text-muted"> · {ms.label}</span> : null}</TipTitle>
                  {series.map((s, k) => <TipRow key={s.label} color={s.color} label={s.label} value={nf(p.v[k])} />)}
                  {series.length > 1 && <div className="mt-1 border-t border-line pt-1"><TipRow label="Together" value={nf(total(p))} /></div>}
                  <TipHint>{unit}{p.year == null ? " · eighteen years in one column" : ""} · select to open {p.year == null ? "these years" : p.year} {kind === "letters" && p.year != null ? "in the letters" : "on the timeline"}</TipHint>
                  {lens && lensHint(p.year, lens) && <TipHint>{lensHint(p.year, lens)}</TipHint>}
                </>); }}
                onPointerLeave={() => { setHot(null); hide(); }} onClick={() => nav(p.year == null ? earlyHref() : yearHref(p.year, kind))} />
            ))}
          </svg>
        )}
      </div>
      <Tip tip={tip} />
    </VizCard>
  );
}

/* ------------------------------------------------------------------ what the sources leave open */
const QUALITY: { key: keyof Stats["quality"]; label: string; hint: string; of?: (m: Manifest) => number; ofLabel?: string }[] = [
  { key: "unknownLocations", label: "No place recorded", hint: "Talks and letters whose source file names no place", of: (m) => m.counts.lectures + m.counts.letters, ofLabel: "of talks and letters" },
  { key: "unresolvedReplies", label: "Replies not yet matched", hint: "Replies whose earlier letter has not been matched", of: (m) => m.counts.letters, ofLabel: "of all letters" },
  { key: "segmentsWithoutTimestamps", label: "Segments without a time code", hint: "Segments of talks not yet aligned to the recording" },
  { key: "duplicateRecordings", label: "Recordings held in two files", hint: "The second file is listed with the first and counted once on these pages" },
  { key: "ungeocodedPlaces", label: "Places not on the map", hint: "Named places still without coordinates", of: (m) => m.counts.places, ofLabel: "of all places" },
];
function Open({ stats, manifest, series }: { stats: Stats; manifest?: Manifest; series: YearSeries }) {
  const tiles: { label: string; n: number; hint: string; share: number | null; ofLabel?: string }[] = [
    { label: "Letters without a date", n: series.undatedLetters, hint: "On no year axis; listed under “undated” in the letters", share: manifest ? series.undatedLetters / Math.max(1, manifest.counts.letters) : null, ofLabel: "of all letters" },
    { label: "Dates known only in part", n: series.partial, hint: "Talks and letters dated to a month or a year only; counted in that year", share: null },
    ...QUALITY.map((q) => { const n = stats.quality?.[q.key] ?? 0; const denom = manifest && q.of ? q.of(manifest) : 0; return { label: q.label, n, hint: q.hint, share: denom > 0 ? Math.min(1, n / denom) : null, ofLabel: q.ofLabel }; }),
  ];
  return (
    <VizCard title="What the sources leave open" sub="Nothing is hidden or patched: these gaps are counted straight from the source files."
      footer={<>How the files are weighed and checked is described on the <Link to={to.about()} className="text-accent hover:underline">About</Link> page; the files themselves are on the <Link to={to.openData()} className="text-accent hover:underline">Data files</Link> page.</>}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((q) => (
          <div key={q.label} className="rounded-xl border border-line bg-bg/40 p-4">
            <div className="label">{q.label}</div>
            <div className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-ink">{nf(q.n)}</div>
            {q.share != null && (
              <>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-raised" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(q.share * 100)} aria-label={`${q.label} ${q.ofLabel}`}>
                  <div className="h-full rounded-full bg-faint" style={{ width: `${Math.max(q.share * 100, q.n > 0 ? 1.5 : 0)}%` }} />
                </div>
                <div className="mt-1 text-xs tabular-nums text-faint">{(q.share * 100).toFixed(q.share < 0.1 ? 1 : 0)}% {q.ofLabel}</div>
              </>
            )}
            <div className="mt-1.5 text-xs leading-snug text-muted">{q.hint}</div>
          </div>
        ))}
      </div>
    </VizCard>
  );
}

/* ------------------------------------------------------------------ the same numbers as a table, every count a link */
function FiguresTable({ series }: { series: YearSeries }) {
  const rows = series.rows.filter((r) => r.talks || r.letters);
  const kinds = CAT_GROUPS.filter((g) => rows.some((r) => r.kinds[g] > 0));
  // on a phone every link of the table is a full 44 px target (the row grows with it); elsewhere the table stays compact
  const a = "text-ink hover:text-accent hover:underline max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-end";
  const sum = (f: (r: YearPoint) => number) => d3.sum(rows, f);
  const th = "label px-2.5 py-2";
  const td = "px-2.5 py-1.5 max-sm:py-0";
  return (
    <details className="card p-5 text-sm sm:p-6">
      <summary className="cursor-pointer font-medium text-accent hover:underline max-sm:flex max-sm:min-h-11 max-sm:items-center">Show the yearly figures as a table</summary>
      <div className="scrollbar-thin mt-3 max-h-[32rem] overflow-auto rounded-lg border border-line">
        <table className="w-full min-w-[820px] text-right tabular-nums">
          <caption className="sr-only">Talks by kind, letters and words for each year</caption>
          <thead className="sticky top-0 bg-raised">
            <tr><th scope="col" className={cn(th, "text-left")}>Year</th>{kinds.map((g) => <th key={g} scope="col" className={th}>{TALK_KIND_PLURAL[g]}</th>)}<th scope="col" className={th}>All talks</th><th scope="col" className={th}>Letters</th><th scope="col" className={th}>Words</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.year} className="border-t border-line/60 text-muted">
                <th scope="row" className={cn(td, "text-left font-medium")}><Link to={yearHref(r.year)} className={cn(a, "max-sm:justify-start")} title={`${r.year} on the timeline`}>{r.year}</Link></th>
                {kinds.map((g) => <td key={g} className={td}>{r.kinds[g] ? <Link to={yearHref(r.year, "lectures", g)} className={a}>{nf(r.kinds[g])}</Link> : <span className="text-faint">—</span>}</td>)}
                <td className={td}>{r.talks ? <Link to={yearHref(r.year, "lectures")} className={a}>{nf(r.talks)}</Link> : <span className="text-faint">—</span>}</td>
                <td className={td}>{r.letters ? <Link to={yearHref(r.year, "letters")} className={a}>{nf(r.letters)}</Link> : <span className="text-faint">—</span>}</td>
                <td className={td}>{nf(r.wTalks + r.wLetters)}</td>
              </tr>
            ))}
            {series.undatedLetters + series.undatedTalks > 0 && (
              <tr className="border-t border-line/60 text-muted">
                <th scope="row" className="px-2.5 py-1.5 text-left font-medium text-ink">No date</th>
                {kinds.map((g) => <td key={g} className="px-2.5 py-1.5 text-faint">—</td>)}
                <td className="px-2.5 py-1.5">{series.undatedTalks ? nf(series.undatedTalks) : <span className="text-faint">—</span>}</td>
                <td className={td}>{series.undatedLetters ? <Link to={yearHref("undated", "letters")} className={a}>{nf(series.undatedLetters)}</Link> : <span className="text-faint">—</span>}</td>
                <td className="px-2.5 py-1.5 text-faint">—</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="border-t border-line font-medium text-ink">
              <th scope="row" className="px-2.5 py-2 text-left">With a date</th>
              {kinds.map((g) => <td key={g} className="px-2.5 py-2">{nf(sum((r) => r.kinds[g]))}</td>)}
              <td className="px-2.5 py-2">{nf(series.talks)}</td><td className="px-2.5 py-2">{nf(series.letters)}</td><td className="px-2.5 py-2">{nf(sum((r) => r.wTalks + r.wLetters))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </details>
  );
}

/* ------------------------------------------------------------------ two periods side by side */
const SPAN_MIN = 1947, SPAN_MAX = 1977;
type Span = readonly [number, number];
/** with no choice yet: the twelve years of the recorded talks, in two halves */
const DEFAULT_A: Span = [1966, 1971], DEFAULT_B: Span = [1972, 1977];
/** "1968-1969" (or "1968") in the address; anything else is the default */
function readSpan(s: string | null, fallback: Span): Span {
  const m = s?.match(/^(\d{4})(?:-(\d{4}))?$/);
  if (!m) return fallback;
  const lo = Math.min(+m[1], +(m[2] ?? m[1])), hi = Math.max(+m[1], +(m[2] ?? m[1]));
  return lo >= SPAN_MIN && hi <= SPAN_MAX ? [lo, hi] : fallback;
}
const spanText = ([a, b]: Span) => (a === b ? String(a) : `${a}–${b}`);
const spanKey = ([a, b]: Span) => (a === b ? String(a) : `${a}-${b}`);
const inSpan = (y: number | null, [a, b]: Span) => y != null && y >= a && y <= b;
type Top = { name: string; slug: string | null; n: number }[];
interface Period { span: Span; years: number; talks: number; kinds: Record<CatGroup, number>; letters: number; words: number; places: Top; recipients: Top }
/** One period, counted as the charts above count (the same year rows): one recording is one talk, a record dated to a
    month or a year only is counted in its year, an undated one in no period. */
function periodOf(span: Span, series: YearSeries, talks: LectureStub[], letters: LetterStub[]): Period {
  const rows = series.rows.filter((r) => inSpan(r.year, span));
  const top = <T,>(items: T[], name: (x: T) => string | null, slug: (x: T) => string | null): Top => {
    const m = new Map<string, { slug: string | null; n: number }>();
    for (const x of items) { const k = name(x); if (!k) continue; const e = m.get(k) ?? { slug: slug(x), n: 0 }; e.n++; m.set(k, e); }
    return [...m].sort((p, q) => q[1].n - p[1].n || p[0].localeCompare(q[0])).slice(0, 5).map(([k, e]) => ({ name: k, slug: e.slug, n: e.n }));
  };
  return {
    span, years: span[1] - span[0] + 1,
    talks: d3.sum(rows, (r) => r.talks), letters: d3.sum(rows, (r) => r.letters), words: d3.sum(rows, (r) => r.wTalks + r.wLetters),
    kinds: Object.fromEntries(CAT_GROUPS.map((g) => [g, d3.sum(rows, (r) => r.kinds[g])])) as Record<CatGroup, number>,
    places: top(talks.filter((t) => inSpan(yearOfRecord(t), span)), (t) => t.loc, (t) => t.place),
    recipients: top(letters.filter((l) => inSpan(yearOfRecord(l), span)), (l) => l.to, (l) => l.toSlug),
  };
}
/** "151 a year"; `big` (the words): "918.5K a year" on a phone, where the exact figure would not fit beside the other */
const perYear = (n: number, years: number, big = false): ReactNode => {
  if (years < 2) return null;
  const v = Math.round(n / years);
  return big ? <><span className="sm:hidden">{compact(v)}</span><span className="max-sm:hidden">{nf(v)}</span> a year</> : `${nf(v)} a year`;
};
const share = (n: number, of: number) => (of ? `${Math.round((100 * n) / of)}%` : "–");

function ComparePeriods({ series }: { series: YearSeries }) {
  const rec = useRecordings(), letterList = useLetters();
  const lens = useLensFilter(), setLens = useTimeLens((s) => s.setLens);
  // the two periods are in the address (?a=1968-1969&b=1975-1976): a reload or a copied link compares the same years
  const [sp, write] = useViewState();
  const A = readSpan(sp.get("a"), DEFAULT_A), B = readSpan(sp.get("b"), DEFAULT_B);
  const pa = useMemo(() => (rec.talks && letterList.data ? periodOf(A, series, rec.talks, letterList.data) : null), [A[0], A[1], series, rec.talks, letterList.data]);      // eslint-disable-line react-hooks/exhaustive-deps
  const pb = useMemo(() => (rec.talks && letterList.data ? periodOf(B, series, rec.talks, letterList.data) : null), [B[0], B[1], series, rec.talks, letterList.data]);      // eslint-disable-line react-hooks/exhaustive-deps
  const years = Array.from({ length: SPAN_MAX - SPAN_MIN + 1 }, (_, i) => SPAN_MIN + i);
  const lensSpan: Span | null = lens.active ? [lens.from ? +lens.from.slice(0, 4) : SPAN_MIN, lens.to ? +lens.to.slice(0, 4) : SPAN_MAX] : null;
  const choose = (key: "a" | "b", span: Span) => write({ [key]: spanKey(span) });
  const kinds = CAT_GROUPS.filter((g) => (pa?.kinds[g] ?? 0) + (pb?.kinds[g] ?? 0) > 0);
  const sel = "min-h-9 rounded-lg border border-line bg-surface px-2 text-sm tabular-nums text-ink max-sm:min-h-11";
  const picker = (key: "a" | "b", name: string, s: Span) => (
    <fieldset className="min-w-0">
      <legend className="label mb-1">{name}</legend>
      <div className="flex flex-wrap items-center gap-1.5">
        <select aria-label={`${name}: first year`} value={s[0]} onChange={(e) => { const v = +e.target.value; choose(key, [v, Math.max(v, s[1])]); }} className={sel}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <span aria-hidden className="text-faint">–</span>
        <select aria-label={`${name}: last year`} value={s[1]} onChange={(e) => { const v = +e.target.value; choose(key, [Math.min(s[0], v), v]); }} className={sel}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <button type="button" onClick={() => setLens(`${s[0]}-01-01`, `${s[1]}-12-31`)} title={`Set the time lens to ${spanText(s)}: every list of the site then shows the talks and letters of these years`}
          className="btn btn-sm max-sm:min-h-11">Set as time lens</button>
      </div>
    </fieldset>
  );
  const cell = (n: number, sub: ReactNode) => <><span className="text-ink">{nf(n)}</span>{sub && <span className="block whitespace-nowrap text-xs text-faint">{sub}</span>}</>;
  const ofTalks = (n: number, all: number) => <>{share(n, all)}<span className="max-sm:sr-only"> of the talks</span></>;
  const tops = (title: string, pick: (p: Period) => Top, unit: [string, string], href: (slug: string) => string) => (
    <div className="grid grid-cols-2 gap-x-4">
      {[pa, pb].map((p, i) => p && (
        <div key={i} className="min-w-0">
          <h3 className="label mb-1">{title}, {spanText(p.span)}</h3>
          {pick(p).length === 0 ? <p className="text-sm text-faint">None recorded</p> : (
            <ol className="space-y-0.5 text-sm">
              {pick(p).map((x) => (
                <li key={x.name} className="flex items-baseline justify-between gap-2">
                  {x.slug ? <Link to={href(x.slug)} className="min-w-0 truncate text-ink hover:text-accent max-sm:inline-flex max-sm:min-h-11 max-sm:items-center">{x.name}</Link> : <span className="min-w-0 truncate text-ink">{x.name}</span>}
                  <span className="shrink-0 tabular-nums text-muted">{nf(x.n)}<span className="sr-only"> {x.n === 1 ? unit[0] : unit[1]}</span></span>
                </li>
              ))}
            </ol>
          )}
        </div>
      ))}
    </div>
  );
  return (
    <VizCard title="Two periods side by side" sub="Choose two spans of years: their talks by kind, their letters and words, where the talks were given and to whom the letters were written, next to each other."
      footer={<ViewFoot>Counted as the charts above count: one recording is one talk; a talk or letter dated to a month or a year only is counted in its year, and an undated one in neither period. “A year” is the period's figure divided by its number of years, so that periods of different lengths compare. “Set as time lens” narrows every list of the site to those years.</ViewFoot>}>
      <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-3">
        {picker("a", "Period A", A)}
        {picker("b", "Period B", B)}
        {lensSpan && spanKey(lensSpan) !== spanKey(B) && (
          <button type="button" onClick={() => choose("b", lensSpan)} title={`The time lens is ${lensLabel(lens.from, lens.to)}; the periods here are whole years`} className="btn btn-sm max-sm:min-h-11">Period B: the years of the time lens ({spanText(lensSpan)})</button>
        )}
      </div>
      {!pa || !pb ? <Loading label="Counting the two periods…" /> : (
        <div className="max-w-4xl space-y-5">
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full text-right text-sm tabular-nums max-sm:[&_td]:px-1">
              <caption className="sr-only">Talks by kind, letters and words of period A ({spanText(A)}) and period B ({spanText(B)})</caption>
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="label py-2 text-left font-medium">Counted</th>
                  <th scope="col" className="label px-2 py-2 font-medium">A · {spanText(A)}</th>
                  <th scope="col" className="label px-2 py-2 font-medium">B · {spanText(B)}</th>
                </tr>
              </thead>
              <tbody className="[&>tr]:border-b [&>tr]:border-line/60">
                <tr><th scope="row" className="py-1.5 text-left font-medium text-ink">Talks (recordings)</th><td className="px-2 py-1.5">{cell(pa.talks, perYear(pa.talks, pa.years))}</td><td className="px-2 py-1.5">{cell(pb.talks, perYear(pb.talks, pb.years))}</td></tr>
                {kinds.map((g) => (
                  <tr key={g}>
                    <th scope="row" className="py-1 pl-3 text-left font-normal text-muted"><span aria-hidden className="mr-1.5 inline-block size-2 rounded-full" style={{ background: TALK_KIND_COLOR[g] }} />{TALK_KIND_PLURAL[g]}</th>
                    <td className="px-2 py-1">{cell(pa.kinds[g], ofTalks(pa.kinds[g], pa.talks))}</td>
                    <td className="px-2 py-1">{cell(pb.kinds[g], ofTalks(pb.kinds[g], pb.talks))}</td>
                  </tr>
                ))}
                <tr><th scope="row" className="py-1.5 text-left font-medium text-ink">Letters</th><td className="px-2 py-1.5">{cell(pa.letters, perYear(pa.letters, pa.years))}</td><td className="px-2 py-1.5">{cell(pb.letters, perYear(pb.letters, pb.years))}</td></tr>
                <tr><th scope="row" className="py-1.5 text-left font-medium text-ink">Words of the talks and letters</th><td className="px-2 py-1.5">{cell(pa.words, perYear(pa.words, pa.years, true))}</td><td className="px-2 py-1.5">{cell(pb.words, perYear(pb.words, pb.years, true))}</td></tr>
              </tbody>
            </table>
          </div>
          {/* the mix of the kinds of talk, as two bars of the same length: the shares, whatever the number of talks */}
          <div className="space-y-1.5" aria-hidden>
            {[pa, pb].map((p, i) => (
              <div key={i} className="flex items-center gap-3 text-xs text-muted">
                <span className="w-24 shrink-0 tabular-nums">{i ? "B" : "A"} · {spanText(p.span)}</span>
                <div className="flex h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-raised">
                  {kinds.map((g) => p.talks > 0 && p.kinds[g] > 0 && <span key={g} title={`${TALK_KIND_PLURAL[g]}: ${share(p.kinds[g], p.talks)}`} style={{ width: `${(100 * p.kinds[g]) / p.talks}%`, background: TALK_KIND_COLOR[g] }} />)}
                </div>
              </div>
            ))}
          </div>
          {tops("Places of the most talks", (p) => p.places, ["talk", "talks"], (slug) => to.place(slug))}
          {tops("Most letters to", (p) => p.recipients, ["letter", "letters"], (slug) => to.person(slug))}
        </div>
      )}
    </VizCard>
  );
}

/* ------------------------------------------------------------------ page */
export default function TrendsPage() {
  const stats = useStats();
  const manifest = useManifest();
  const lens = useLensFilter();
  const { data: series, isLoading, error } = useYearSeries();
  const minis = useMemo(() => {
    if (!series) return null;
    const { early, years } = foldEarly(series.rows);
    const cols = [{ r: early, year: null as number | null }, ...years.map((r) => ({ r, year: r.year as number | null }))];
    let cT = 0, cL = 0;
    return {
      letters: cols.map((c) => ({ year: c.year, v: [c.r.letters] })),
      words: cols.map((c) => ({ year: c.year, v: [c.r.wTalks, c.r.wLetters] })),
      grown: cols.map((c) => ({ year: c.year, v: [(cT += c.r.wTalks), (cL += c.r.wLetters)] })),
    };
  }, [series]);
  const both: MiniSeries[] = [{ label: "Talks", color: TALKS }, { label: "Letters", color: LETTERS }];
  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Explore", to: to.explore() }, { label: "Trends" }]} eyebrow="The corpus in pictures" title="Trends"
        lede="Three decades of teaching, counted year by year: what was spoken, what was written, and how the record grew." />
      <ExploreNav />
      {error ? <ErrorState error={error} /> : isLoading || !series || !minis ? <Loading label="Counting talks and letters…" /> : (
        <div className="space-y-5">
          {lens.active && <div><LensBanner /><p className="mt-1.5 text-xs text-faint">These charts keep every year; the years outside the time lens are dimmed.</p></div>}
          <KindsChart series={series} lens={lens} />
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <YearMini title="Letters per year" sub="Letters written in each year" unit="Letters" series={[{ label: "Letters", color: LETTERS }]} pts={minis.letters} mode="columns" kind="letters" lens={lens} />
            <YearMini title="Words per year" sub="Words of the talks and letters of each year" unit="Words" series={both} pts={minis.words} mode="columns" kind="timeline" lens={lens} />
            <YearMini title="The record grows" sub="Words of the dated talks and letters, added up year by year" unit="Words so far" series={both} pts={minis.grown} mode="area" kind="timeline" />
          </div>
          <p className="-mt-2 text-xs text-faint">On the three small charts the first column gathers the eighteen years 1947–{AXIS_FROM - 1}, when only a few letters survive; from {AXIS_FROM} on, each column is one year.{series.undatedLetters > 0 ? ` ${nf(series.undatedLetters)} letters without a date are on no chart.` : ""}</p>
          <ComparePeriods series={series} />
          {stats.data && <Open stats={stats.data} manifest={manifest.data} series={series} />}
          <FiguresTable series={series} />
        </div>
      )}
    </Page>
  );
}
