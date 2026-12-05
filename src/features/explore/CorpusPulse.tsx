/* CorpusPulse — a compact, control-free picture of the whole corpus in time: talks and letters per year, 1947–1977.
   Import path and export name are part of the contract with the home page. */
import { useMemo, useState } from "react";
import { max as d3max, scaleBand, scaleLinear } from "d3";
import { useStats } from "@/lib/data";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { Tip, TipHint, TipRow, TipTitle, useBox, usePalette, useTip, useYearJump, yearRows } from "./viz";

/** Rectangle with rounded top corners only (the data end), square at the baseline. */
export function topRound(x: number, y: number, w: number, h: number, r: number) {
  const q = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h}V${y + q}Q${x},${y} ${x + q},${y}H${x + w - q}Q${x + w},${y} ${x + w},${y + q}V${y + h}Z`;
}

export function CorpusPulse({ className, height = 160 }: { className?: string; height?: number }) {
  const { data } = useStats();
  const pal = usePalette();
  const [ref, width] = useBox();
  const jump = useYearJump();
  const { tip, show, hide } = useTip();
  const [hot, setHot] = useState<number | null>(null);
  const rows = useMemo(() => yearRows(data, 1947, 1977), [data]);

  const W = Math.max(width, 240), H = height;
  const m = { t: 18, r: 4, b: 20, l: 4 };
  const x = scaleBand<number>().domain(rows.map((r) => r.year)).range([m.l, W - m.r]).paddingInner(0.2);
  const peak = d3max(rows, (r) => r.lectures + r.letters) ?? 0;
  const y = scaleLinear().domain([0, peak || 1]).range([H - m.b, m.t]);
  const base = y(0);
  const bw = Math.min(x.bandwidth(), 24);
  const peakRow = rows.find((r) => r.lectures + r.letters === peak && peak > 0);
  const ticks = [1950, 1955, 1960, 1965, 1970, 1975].concat(W >= 520 ? [1947, 1977] : []);
  const totals = useMemo(() => rows.reduce((a, r) => ({ lectures: a.lectures + r.lectures, letters: a.letters + r.letters }), { lectures: 0, letters: 0 }), [rows]);
  const x66 = (x(1966) ?? 0) + x.bandwidth() / 2;
  const r66 = rows.find((r) => r.year === 1966);

  return (
    <div ref={ref} className={cn("relative w-full select-none", className)} style={{ height: H }}>
      <div className="pointer-events-none absolute left-1 top-0 flex items-center gap-3 text-[11px] text-muted">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px]" style={{ background: pal.lectures }} />Talks{rows.length > 0 && <span className="tabular-nums text-faint">{nf(totals.lectures)}</span>}</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px]" style={{ background: pal.letters }} />Letters{rows.length > 0 && <span className="tabular-nums text-faint">{nf(totals.letters)}</span>}</span>
      </div>
      {width > 0 && (
        <svg width={W} height={H} role="img" aria-label={`Talks and letters per year, 1947 to 1977. ${nf(totals.lectures)} talks and ${nf(totals.letters)} letters in total${peakRow ? `, peaking in ${peakRow.year}` : ""}.`} className="block overflow-visible">
          <line x1={m.l} x2={W - m.r} y1={base + 0.5} y2={base + 0.5} stroke={pal.line} />
          {rows.map((r) => {
            const cx = (x(r.year) ?? 0) + (x.bandwidth() - bw) / 2;
            const hL = r.lectures ? Math.max(1.5, base - y(r.lectures)) : 0;
            const gap = r.lectures && r.letters ? 2 : 0;
            const hT = r.letters ? Math.max(1.5, base - y(r.letters) - gap) : 0;
            const dim = hot != null && hot !== r.year;
            return (
              <g key={r.year} opacity={dim ? 0.45 : 1} style={{ transition: "opacity 160ms" }}>
                {hL > 0 && <path d={topRound(cx, base - hL, bw, hL, hT > 0 ? 0 : 3)} fill={pal.lectures} />}
                {hT > 0 && <path d={topRound(cx, base - hL - gap - hT, bw, hT, 3)} fill={pal.letters} />}
              </g>
            );
          })}
          {r66 && rows.length > 0 && (
            <g className="pointer-events-none">
              <line x1={x66} x2={x66} y1={m.t + 16} y2={Math.max(m.t + 16, y(r66.lectures + r66.letters) - 3)} stroke={pal.faint} />
              <text x={x66 - 5} y={m.t + 22} textAnchor="end" fontSize={10.5} fill={pal.muted}>1966 · ISKCON founded</text>
            </g>
          )}
          {peakRow && (
            <text className="pointer-events-none" x={(x(peakRow.year) ?? 0) + x.bandwidth() / 2} y={y(peak) - 5} textAnchor={peakRow.year >= 1976 ? "end" : "middle"} fontSize={10.5} fontWeight={600} fill={pal.ink} style={{ fontVariantNumeric: "tabular-nums" }}>{nf(peak)}</text>
          )}
          {ticks.map((t) => (
            <text key={t} x={(x(t) ?? 0) + x.bandwidth() / 2} y={H - 5} textAnchor={t === 1947 ? "start" : t === 1977 ? "end" : "middle"} fontSize={10} fill={pal.faint} style={{ fontVariantNumeric: "tabular-nums" }}>{t}</text>
          ))}
          {rows.map((r) => (
            <rect key={r.year} x={(x(r.year) ?? 0) - x.step() * 0.1} y={m.t} width={x.step()} height={H - m.t - m.b + 2} fill="transparent" className="cursor-pointer"
              onPointerMove={(e) => { setHot(r.year); show(e, <><TipTitle>{r.year}</TipTitle><TipRow color={pal.lectures} label="Talks" value={nf(r.lectures)} /><TipRow color={pal.letters} label="Letters" value={nf(r.letters)} /><TipHint>Open {r.year} on the timeline</TipHint></>); }}
              onPointerLeave={() => { setHot(null); hide(); }}
              onClick={() => jump(r.year)} />
          ))}
        </svg>
      )}
      <Tip tip={tip} />
    </div>
  );
}
export default CorpusPulse;
