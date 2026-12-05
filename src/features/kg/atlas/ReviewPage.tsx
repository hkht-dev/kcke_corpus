/* /knowledge/review — "Review status" (nav label = h1, design ruling D93): the extraction's own status, extraction confidence, siddhānta flags by topic,
   coverage per collection and the most common validation warnings. */
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Braces } from "lucide-react";
import { BOOK_TITLES, fmtDate, to } from "@/lib/refs";
import { useBooks } from "@/lib/data";
import { Loading, Page, PageHeader, nf } from "@/components/ui";
import { KgNotice } from "@/features/kg/KgNotice";
import { kgTo, kgUrl, useKgManifest, useKgReview } from "@/lib/kg";
import { HBars, KIND, KIND_ORDER, KgPreparing, Section, human, isCode, labelOf, useSize } from "./shared";

const pct = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(n / d < 0.1 ? 1 : 0)}%` : "—");
// one hue, light → dark, for the ordered shares of a single whole
const STEPS = [1, 0.74, 0.56, 0.42, 0.32, 0.24, 0.18];
/** How many status wordings are shown by name; the rest fold into "Other" (the full table is one click away). */
const STATUS_TOP = 7;
/** A status / warning code in plain words: PASS_WITH_WARNINGS -> "Pass with warnings", OK -> "OK". */
const codeWords = (code: string) => human(code).replace(/\bok\b/gi, "OK");
/** The by-collection keys are display labels already ("Verses · SB", "Books · KRSNA", "Lectures · CONV", "Letters"):
    they are shown verbatim; this only adds what the code stands for, and puts the groups in reading order. */
const GROUP_ORDER = ["Verses", "Lectures", "Letters", "Books"];
function collectionNote(key: string, prose: Map<string, string>): string | null {
  const [group, code] = key.split(" · ");
  if (!code) return null;
  if (group === "Lectures") return code === "CONV" ? "Conversations, walks, addresses and every other talk" : BOOK_TITLES[code] ? `Classes on ${BOOK_TITLES[code]}` : null;
  if (group === "Verses") return BOOK_TITLES[code] ? `${BOOK_TITLES[code]} — verses and purports` : null;
  return prose.get(code) ?? (code === "BG_FRONT_MATTER" ? "Bhagavad-gītā As It Is — front matter" : null);
}

export default function ReviewPage() {
  const review = useKgReview();
  const manifest = useKgManifest();
  const r = review.data; const m = manifest.data;
  const books = useBooks();
  const status = useMemo(() => Object.entries(r?.status ?? m?.review ?? {}).sort((a, b) => b[1] - a[1]), [r, m]);
  const statusTotal = status.reduce((s, [, n]) => s + n, 0);
  // the status is free text from the extraction (about 60 wordings): name the largest, fold the tail into "Other"
  const shares = useMemo(() => {
    const head = status.slice(0, STATUS_TOP).map(([code, n]) => ({ key: code, label: codeWords(code), n, code: code as string | null }));
    const tail = status.slice(STATUS_TOP); const rest = tail.reduce((a, [, n]) => a + n, 0);
    return tail.length ? [...head, { key: "·other", label: `Other (${nf(tail.length)} more wordings)`, n: rest, code: null }] : head;
  }, [status]);
  const prose = useMemo(() => new Map((books.data ?? []).map((b) => [b.code, b.title])), [books.data]);
  const collections = useMemo(() => {
    const rank = (k: string) => { const i = GROUP_ORDER.indexOf(k.split(" · ")[0]); return i < 0 ? GROUP_ORDER.length : i; };
    return Object.entries(r?.byCollection ?? {}).sort((a, b) => rank(a[0]) - rank(b[0]) || b[1].units - a[1].units);
  }, [r]);
  // warnings: the extraction's own validation codes, and (prefixed PIPELINE:) what the digest builder noticed
  const warn = useMemo(() => {
    const rows = [...(r?.warnings ?? [])].sort((a, b) => b[1] - a[1]);
    return { model: rows.filter(([w]) => !w.startsWith("PIPELINE:")), build: rows.filter(([w]) => w.startsWith("PIPELINE:")) };
  }, [r]);
  const sums = collections.reduce((a, [, c]) => ({ units: a.units + c.units, claims: a.claims + c.claims, flagged: a.flagged + c.flagged, conf: a.conf + c.avgConf * c.claims }), { units: 0, claims: 0, flagged: 0, conf: 0 });

  return (
    <Page wide className="pb-14">
      <PageHeader crumbs={[{ label: "Knowledge", to: kgTo.hub() }, { label: "Review status" }]} eyebrow="Knowledge layer" title="Review status"
        lede="Where the extraction stands: how much of the corpus has been read, how confident the extraction is, and what is waiting for review by senior devotees." />
      <KgNotice className="mb-6" />
      {review.isLoading || manifest.isLoading ? <Loading label="Reading the review report…" /> : review.isError && manifest.isError ? <KgPreparing what="The review report" /> : (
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
            <Section title="Extraction status" hint={`${nf(statusTotal)} source units · ${nf(status.length)} wordings`}>
              <div className="card p-4 sm:p-5">
                <p className="mb-4 max-w-3xl text-sm text-muted">
                  The closing status each extraction run gave itself, in its own words — a self-check by the AI, not a review.
                  <span className="text-ink"> No unit has been reviewed by senior devotees yet.</span>
                </p>
                <div className="flex h-3 gap-[2px] overflow-hidden rounded-full" role="img" aria-label={shares.map((x) => `${x.label}: ${nf(x.n)}`).join(", ")}>
                  {shares.map((x, i) => <span key={x.key} title={`${x.label}: ${nf(x.n)} (${pct(x.n, statusTotal)})`} style={x.code ? { flexGrow: x.n, flexBasis: 0, minWidth: 3, background: "var(--accent)", opacity: STEPS[Math.min(i, STEPS.length - 1)] } : { flexGrow: x.n, flexBasis: 0, minWidth: 3, background: "var(--faint)", opacity: 0.55 }} />)}
                </div>
                <ul className="mt-4 grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
                  {shares.map((x, i) => (
                    <li key={x.key} className="flex items-baseline justify-between gap-3 text-sm" title={x.code ?? undefined}>
                      <span className="flex min-w-0 items-baseline gap-2"><span className="size-2.5 shrink-0 translate-y-px rounded-sm" style={x.code ? { background: "var(--accent)", opacity: STEPS[Math.min(i, STEPS.length - 1)] } : { background: "var(--faint)", opacity: 0.55 }} /><span className="min-w-0 break-words text-ink">{x.label}</span></span>
                      <span className="shrink-0 tabular-nums text-muted"><span className="text-ink">{nf(x.n)}</span> · {pct(x.n, statusTotal)}</span>
                    </li>
                  ))}
                </ul>
                {status.length > STATUS_TOP && (
                  <details className="mt-4 text-sm">
                    <summary className="cursor-pointer text-accent hover:underline">All {nf(status.length)} wordings, as the extraction wrote them</summary>
                    <div className="scrollbar-thin mt-3 max-h-[26rem] overflow-auto rounded-xl border border-line">
                      <table className="w-full min-w-[30rem] text-sm">
                        <thead className="sticky top-0 bg-raised text-left text-xs uppercase tracking-wider text-faint">
                          <tr><th scope="col" className="px-3 py-2 font-semibold">Status</th><th scope="col" className="px-3 py-2 font-semibold">Code in the files</th><th scope="col" className="px-3 py-2 text-right font-semibold">Units</th><th scope="col" className="px-3 py-2 text-right font-semibold">Share</th></tr>
                        </thead>
                        <tbody>
                          {status.map(([code, n]) => (
                            <tr key={code} className="border-t border-line/60">
                              <th scope="row" className="px-3 py-1.5 text-left font-normal text-ink">{codeWords(code)}</th>
                              <td className="px-3 py-1.5"><code className="break-all text-xs text-muted">{code}</code></td>
                              <td className="px-3 py-1.5 text-right tabular-nums text-ink">{nf(n)}</td>
                              <td className="px-3 py-1.5 text-right tabular-nums text-muted">{pct(n, statusTotal)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                )}
              </div>
            </Section>
          )}

          {review.isError ? <KgPreparing what="The detailed pipeline report" className="mt-10" /> : r && (
            <>
              <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
                <Section title="Extraction confidence" hint="Claims per confidence band">
                  <div className="card p-4 sm:p-5"><Histogram bins={r.confidence ?? []} /></div>
                </Section>
                <Section title="Flags by topic" hint="Siddhānta topics marked for senior review">
                  <div className="card p-4 sm:p-5">
                    {r.flagsByTopic?.length ? (
                      <>
                        <HBars unit="flags" rows={r.flagsByTopic.slice(0, 14).map(([t, n]) => ({ key: t, label: labelOf(t), value: n, note: isCode(t) ? t : undefined }))} />
                        <p className="mt-3 text-xs text-muted">Topics as the extraction worded them — they are not yet normalised, so one topic can appear under several spellings.</p>
                        {r.flagsByTopic.length > 14 && (
                          <details className="mt-2 text-sm">
                            <summary className="cursor-pointer text-accent hover:underline">All {nf(r.flagsByTopic.length)} topics</summary>
                            <ul className="scrollbar-thin mt-3 flex max-h-64 flex-wrap gap-1.5 overflow-y-auto">
                              {r.flagsByTopic.map(([t, n]) => <li key={t} title={isCode(t) ? t : undefined} className="chip">{labelOf(t)} <span className="tabular-nums text-faint">{nf(n)}</span></li>)}
                            </ul>
                          </details>
                        )}
                      </>
                    ) : <p className="py-8 text-center text-sm text-muted">No topic flags were raised.</p>}
                  </div>
                </Section>
              </div>

              {collections.length > 0 && (
                <Section title="By collection" hint={`${nf(collections.length)} collections`}>
                  <div className="card scrollbar-thin overflow-x-auto">
                    <table className="w-full min-w-[620px] text-sm">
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
                            <th scope="row" className="px-4 py-2.5 text-left font-medium text-ink">
                              {name}
                              {collectionNote(name, prose) && <span className="block text-xs font-normal text-muted">{collectionNote(name, prose)}</span>}
                            </th>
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
                  <p className="mt-2 text-xs leading-relaxed text-faint">
                    Flagged: claims the extraction itself marked “senior review required”. Where the rate is close to 100 %, that collection carries the mark on almost every claim.
                  </p>
                </Section>
              )}

              {warn.model.length > 0 && (
                <Section title="Common warnings" hint="Notes the extraction attached to its own output, most frequent first">
                  <WarningList rows={warn.model} cap={20} />
                </Section>
              )}
              {warn.build.length > 0 && (
                <Section title="Noticed while building the digest" hint="Irregularities the digest builder met in the extraction files">
                  <WarningList rows={warn.build} cap={20} />
                </Section>
              )}
            </>
          )}

          <p className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            {m && <span>Digest generated {fmtDate(m.generatedAt?.slice(0, 10))}{m.source?.commit ? <> from <code className="text-xs">{m.source.repo}@{m.source.commit.slice(0, 8)}</code></> : null}</span>}
            <a href={kgUrl("review.json")} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-accent"><Braces className="size-4" />Knowledge digest file (JSON)</a>
            <Link to={to.pipeline()} className="inline-flex items-center gap-1.5 hover:text-accent">Stage 3 → stage 4 coverage, file by file <ArrowRight className="size-4" /></Link>
          </p>
        </>
      )}
    </Page>
  );
}

/** Warning codes in plain words, with the code as it stands in the files beside it. */
function WarningList({ rows, cap }: { rows: [string, number][]; cap: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, cap);
  const words = (w: string) => {
    const code = w.replace(/^PIPELINE:/, "");
    if (code === "OTHER") return "Other (uncategorised notes)";
    return code.split(":").map((part, i) => { const t = codeWords(part); return i ? t[0].toLowerCase() + t.slice(1) : t; }).join(": ");
  };
  return (
    <>
      <ol className="card divide-y divide-line/60">
        {shown.map(([w, n]) => (
          <li key={w} className="flex items-baseline justify-between gap-4 px-4 py-2.5 text-sm">
            <span className="min-w-0"><span className="text-ink">{words(w)}</span> <code className="break-all text-[11px] text-faint">{w}</code></span>
            <span className="shrink-0 tabular-nums text-muted">{nf(n)}</span>
          </li>
        ))}
      </ol>
      {rows.length > cap && <button type="button" onClick={() => setAll((a) => !a)} className="mt-2 text-sm text-accent hover:underline">{all ? "Show fewer" : `Show all ${nf(rows.length)}`}</button>}
    </>
  );
}

/** Confidence histogram: one series (claims), so no legend; the tallest band and the hovered one carry their value. */
function Histogram({ bins }: { bins: [string, number][] }) {
  const [ref, { w }] = useSize<HTMLDivElement>();
  const [hot, setHot] = useState<number | null>(null);
  if (!bins.length) return <p className="py-8 text-center text-sm text-muted">No confidence figures yet.</p>;
  const H = 300, m = { l: 8, r: 8, t: 22, b: 38 }; const W = Math.max(w, 240); const iw = W - m.l - m.r, ih = H - m.t - m.b;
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
