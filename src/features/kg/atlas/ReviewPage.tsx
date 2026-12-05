/* /knowledge/review — pipeline health for the team: review status, extraction confidence, siddhānta flags by topic,
   coverage per collection and the most common validation warnings. */
import { useMemo, useState } from "react";
import { Braces } from "lucide-react";
import { fmtDate } from "@/lib/refs";
import { Loading, Page, PageHeader, nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { kgTo, kgUrl, useKgManifest, useKgReview } from "@/lib/kg";
import { HBars, KIND, KIND_ORDER, KgPreparing, Section, human, useSize } from "./shared";

const COLLECTION: Record<string, string> = { v: "Verses & purports", l: "Talks & conversations", t: "Letters", b: "Books", verses: "Verses & purports", lectures: "Talks & conversations", letters: "Letters", books: "Books", prose: "Books" };
const pct = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(n / d < 0.1 ? 1 : 0)}%` : "—");
// one hue, light → dark, for the ordered shares of a single whole
const STEPS = [1, 0.62, 0.38, 0.22];

export default function ReviewPage() {
  const review = useKgReview();
  const manifest = useKgManifest();
  const r = review.data; const m = manifest.data;
  const status = useMemo(() => Object.entries(r?.status ?? m?.review ?? {}).sort((a, b) => b[1] - a[1]), [r, m]);
  const statusTotal = status.reduce((s, [, n]) => s + n, 0);
  const collections = useMemo(() => Object.entries(r?.byCollection ?? {}), [r]);
  const sums = collections.reduce((a, [, c]) => ({ units: a.units + c.units, claims: a.claims + c.claims, flagged: a.flagged + c.flagged, conf: a.conf + c.avgConf * c.claims }), { units: 0, claims: 0, flagged: 0, conf: 0 });

  return (
    <Page className="pb-14">
      <PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Pipeline health" }]} eyebrow="For the team" title="Pipeline health"
        lede="The state of the stage-4 extraction: how much of the corpus has been processed, how confident the extraction is, and what is waiting for review by senior devotees." />
      <KgNotice className="mb-6" />
      {review.isLoading || manifest.isLoading ? <Loading label="Reading the pipeline reports…" /> : review.isError && manifest.isError ? <KgPreparing what="The pipeline report" /> : (
        <>
          {m && (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {KIND_ORDER.map((k) => (
                <div key={k} className="card p-4">
                  <dt className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-faint"><span className={`size-2 rounded-full ${KIND[k].dot}`} />{KIND[k].units} processed</dt>
                  <dd className="mt-1 font-display text-3xl font-semibold tabular-nums text-ink">{nf(m.units?.[k])}</dd>
                </div>
              ))}
            </dl>
          )}

          {status.length > 0 && (
            <Section title="Review status" hint={`${nf(statusTotal)} source units`}>
              <div className="card p-4 sm:p-5">
                <div className="flex h-3 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={status.map(([s, n]) => `${human(s)}: ${nf(n)}`).join(", ")}>
                  {status.map(([s, n], i) => <span key={s} title={`${human(s)}: ${nf(n)} (${pct(n, statusTotal)})`} style={{ flexGrow: n, flexBasis: 0, minWidth: 3, background: "var(--accent)", opacity: STEPS[Math.min(i, STEPS.length - 1)] }} />)}
                </div>
                <ul className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2">
                  {status.map(([s, n], i) => (
                    <li key={s} className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="flex min-w-0 items-center gap-2"><span className="size-2.5 shrink-0 rounded-sm" style={{ background: "var(--accent)", opacity: STEPS[Math.min(i, STEPS.length - 1)] }} /><span className="truncate text-ink">{human(s)}</span></span>
                      <span className="shrink-0 tabular-nums text-muted"><span className="text-ink">{nf(n)}</span> · {pct(n, statusTotal)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Section>
          )}

          {review.isError ? <KgPreparing what="The detailed pipeline report" className="mt-10" /> : r && (
            <>
              <div className="grid gap-x-6 lg:grid-cols-2">
                <Section title="Extraction confidence" hint="Claims per confidence band">
                  <div className="card p-4 sm:p-5"><Histogram bins={r.confidence ?? []} /></div>
                </Section>
                <Section title="Flags by topic" hint="Siddhānta topics marked for senior review">
                  <div className="card p-4 sm:p-5">
                    {r.flagsByTopic?.length ? <HBars unit="flags" rows={r.flagsByTopic.slice(0, 14).map(([t, n]) => ({ key: t, label: human(t), value: n }))} /> : <p className="py-8 text-center text-sm text-muted">No topic flags were raised.</p>}
                  </div>
                </Section>
              </div>

              {collections.length > 0 && (
                <Section title="By collection">
                  <div className="card scrollbar-thin overflow-x-auto">
                    <table className="w-full min-w-[540px] text-sm">
                      <thead>
                        <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-faint">
                          <th scope="col" className="px-4 py-3 font-semibold">Collection</th>
                          <th scope="col" className="px-4 py-3 text-right font-semibold">Units</th>
                          <th scope="col" className="px-4 py-3 text-right font-semibold">Claims</th>
                          <th scope="col" className="px-4 py-3 text-right font-semibold">Flagged</th>
                          <th scope="col" className="px-4 py-3 text-right font-semibold">Flag rate</th>
                          <th scope="col" className="px-4 py-3 font-semibold">Average confidence</th>
                        </tr>
                      </thead>
                      <tbody>
                        {collections.map(([name, c]) => (
                          <tr key={name} className="border-b border-line/60 last:border-0">
                            <th scope="row" className="px-4 py-3 text-left font-medium text-ink">{COLLECTION[name] ?? human(name)}</th>
                            <td className="px-4 py-3 text-right tabular-nums text-ink">{nf(c.units)}</td>
                            <td className="px-4 py-3 text-right tabular-nums text-ink">{nf(c.claims)}</td>
                            <td className="px-4 py-3 text-right tabular-nums text-ink">{nf(c.flagged)}</td>
                            <td className="px-4 py-3 text-right tabular-nums text-muted">{pct(c.flagged, c.claims)}</td>
                            <td className="px-4 py-3">
                              <span className="flex items-center gap-2"><span className="relative h-1.5 w-24 overflow-hidden rounded-full bg-raised"><span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${Math.max(0, Math.min(100, c.avgConf))}%` }} /></span><span className="tabular-nums text-ink">{c.avgConf.toFixed(1)}%</span></span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      {collections.length > 1 && (
                        <tfoot>
                          <tr className="border-t border-line bg-raised/40 font-medium">
                            <th scope="row" className="px-4 py-3 text-left text-ink">All collections</th>
                            <td className="px-4 py-3 text-right tabular-nums text-ink">{nf(sums.units)}</td>
                            <td className="px-4 py-3 text-right tabular-nums text-ink">{nf(sums.claims)}</td>
                            <td className="px-4 py-3 text-right tabular-nums text-ink">{nf(sums.flagged)}</td>
                            <td className="px-4 py-3 text-right tabular-nums text-muted">{pct(sums.flagged, sums.claims)}</td>
                            <td className="px-4 py-3 tabular-nums text-ink">{sums.claims ? `${(sums.conf / sums.claims).toFixed(1)}%` : "—"}</td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </Section>
              )}

              {r.warnings?.length > 0 && (
                <Section title="Common warnings" hint="Most frequent validation messages">
                  <ol className="card divide-y divide-line/60">
                    {r.warnings.slice(0, 20).map(([w, n]) => (
                      <li key={w} className="flex items-baseline justify-between gap-4 px-4 py-2.5 text-sm"><span className="min-w-0 text-ink">{w}</span><span className="shrink-0 tabular-nums text-muted">{nf(n)}</span></li>
                    ))}
                  </ol>
                </Section>
              )}
            </>
          )}

          <p className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            {m && <span>Digest generated {fmtDate(m.generatedAt?.slice(0, 10))}{m.source?.commit ? <> from <code className="text-xs">{m.source.repo}@{m.source.commit.slice(0, 8)}</code></> : null}</span>}
            <a href={kgUrl("review.json")} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-accent"><Braces className="size-4" />View source JSON</a>
          </p>
        </>
      )}
    </Page>
  );
}

/** Confidence histogram: one series (claims), so no legend; the tallest band and the hovered one carry their value. */
function Histogram({ bins }: { bins: [string, number][] }) {
  const [ref, { w }] = useSize<HTMLDivElement>();
  const [hot, setHot] = useState<number | null>(null);
  if (!bins.length) return <p className="py-8 text-center text-sm text-muted">No confidence figures yet.</p>;
  const H = 220, m = { l: 8, r: 8, t: 22, b: 38 }; const W = Math.max(w, 240); const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const max = Math.max(1, ...bins.map((b) => b[1])); const step = iw / bins.length; const bw = Math.max(4, Math.min(56, step - 2)); const peak = bins.findIndex((b) => b[1] === max);
  const total = bins.reduce((s, b) => s + b[1], 0);
  return (
    <div ref={ref} onPointerLeave={() => setHot(null)}>
      <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Claims per confidence band: ${bins.map(([b, n]) => `${b} ${n}`).join(", ")}`}>
        <line x1={m.l} x2={W - m.r} y1={m.t + ih} y2={m.t + ih} stroke="var(--line)" />
        {bins.map(([b, n], i) => {
          const x = m.l + i * step + (step - bw) / 2; const bh = n ? Math.max(2, (n / max) * ih) : 0; const y0 = m.t + ih, y1 = y0 - bh; const r = Math.min(4, bw / 2, bh);
          const show = hot === i || (hot == null && i === peak);
          return (
            <g key={b}>
              {bh > 0 && <path d={`M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + bw - r}Q${x + bw},${y1} ${x + bw},${y1 + r}V${y0}Z`} fill="var(--accent)" opacity={hot == null || hot === i ? 0.92 : 0.45} />}
              {show && <text x={x + bw / 2} y={y1 - 6} textAnchor="middle" fontSize={11} fill="var(--ink)" className="tabular-nums">{nf(n)}{hot === i && total ? ` · ${pct(n, total)}` : ""}</text>}
              <text x={x + bw / 2} y={H - 22} textAnchor="middle" fontSize={10} fill="var(--faint)" className="tabular-nums">{bins.length > 12 && i % 2 ? "" : b}</text>
              <rect x={m.l + i * step} y={m.t} width={step} height={ih + 16} fill="transparent" tabIndex={0} aria-label={`${b}: ${nf(n)} claims`} className="outline-none" onPointerEnter={() => setHot(i)} onFocus={() => setHot(i)} onBlur={() => setHot(null)} />
            </g>
          );
        })}
        <text x={m.l + iw / 2} y={H - 4} textAnchor="middle" fontSize={10.5} fill="var(--muted)">Confidence of the extraction (%)</text>
      </svg>
    </div>
  );
}
