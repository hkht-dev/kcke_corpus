/**
 * /pipeline            — every collection: headline numbers, coverage, what stage 4 contains, versions, review, timeline, loose ends, all items
 * /pipeline/:collection — the same, drilled into one collection
 * Page state lives in the URL: c (collection of the explorer, dashboard only) · by + g (group set and selected group) · m (metric)
 * · st, q, fl, sort (items table).
 */
import { useMemo, useRef, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, Archive, CircleCheck, Files, GitCompareArrows, Hourglass, Layers, ShieldCheck, Workflow } from "lucide-react";
import { Button, Empty, ErrorState, Loading, Page, PageHeader, SectionTitle, Segmented, Stat, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { kgTo } from "@/lib/kg";
import { KgNotice } from "@/features/kg/KgNotice";
import {
  S4_COUNT_KEYS, S4_COUNT_LABELS, S4_KIND, S4_MAIN_KEYS, S4_VERDICT_LABEL, isS4Collection, s4Bytes, s4Pct, s4To, useStage4Orphans, useStage4Summary,
  type S4Collection, type S4CollectionKey, type S4CountKey, type S4Kind, type S4Orphans, type S4Summary,
} from "@/lib/stage4";
import { COLL_SHORT, CoverageMeter, DataTable, Figure, Legend, SERIES, TipRows, dateWords, hatchStyle, useParams2, useTip } from "./parts";
import { CoverageFigure, isMetric, type Metric } from "./CoverageGrid";
import { ItemsTable } from "./ItemsTable";

const SHORT = COLL_SHORT;
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const listCounts = (o: Record<string, number>): ReactNode => {
  const e = Object.entries(o).sort((a, b) => b[1] - a[1]);
  return e.length ? e.map(([k, n]) => <span key={k} className="block">{k} <span className="whitespace-nowrap">({nf(n)})</span></span>) : "–";
};

/* ───────────────────────────── headline numbers ───────────────────────────── */

function Headline({ s, scope }: { s: S4Summary; scope: S4Collection | null }) {
  const colls = scope ? [scope] : s.order.map((k) => s.collections[k]);
  const files = colls.reduce((a, c) => a + c.stage3Files, 0), complete = colls.reduce((a, c) => a + c.complete, 0), partial = colls.reduce((a, c) => a + c.partial, 0);
  const missing = colls.filter((c) => c.folder).reduce((a, c) => a + c.none, 0), pending = colls.filter((c) => !c.folder).reduce((a, c) => a + c.none, 0);
  const s4Files = colls.reduce((a, c) => a + c.stage4Files, 0), bytes = colls.reduce((a, c) => a + c.stage4Bytes, 0);
  const expected = colls.reduce((a, c) => a + c.parts.expected, 0), found = colls.reduce((a, c) => a + c.parts.found, 0);
  const orphans = colls.reduce((a, c) => a + c.orphans, 0), quarantined = colls.reduce((a, c) => a + c.quarantined, 0);
  const missingWords = colls.filter((c) => c.folder && c.none > 0).map((c) => `${nf(c.none)} ${SHORT[c.key].toLowerCase()}`).join(" · ");
  const allPending = scope != null && !scope.folder;
  return (
    <section aria-label="Headline numbers" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="card p-5 sm:col-span-2">
        <div className="text-[0.6875rem] font-medium uppercase tracking-[0.12em] text-faint">Stage 3 files with their stage 4 extraction</div>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-sans text-5xl font-semibold tracking-tight text-ink">{allPending ? "0%" : s4Pct(complete, files)}</span>
          <span className="text-sm text-muted">{nf(complete)} of {nf(files)} files</span>
        </div>
        <CoverageMeter className="mt-4" complete={complete} partial={partial} none={files - complete - partial} pending={allPending}
          label={`${nf(complete)} of ${nf(files)} stage 3 files have their complete stage 4 extraction`} />
        <p className="mt-2.5 text-xs text-muted">
          {allPending ? "No stage 4 folder exists for this collection yet: nothing has been extracted." : <>
            {scope
              ? (expected === files ? <>One stage 4 file is expected for each {scope.part}</> : <>{nf(found)} of {nf(expected)} {scope.partPlural} have a stage 4 file — one file per {scope.part}</>)
              : <>{nf(found)} of {nf(expected)} expected parts (verses, lecture segments, letters, chunks) have a stage 4 file</>}
            {partial > 0 && <> · {nf(partial)} files only partly</>}.
          </>}
        </p>
      </div>
      <Stat label="Stage 3 files" value={nf(files)} sub={scope ? (expected === files ? `one stage 4 file expected for each` : `${nf(expected)} ${scope.partPlural} to extract`) : `in ${colls.length} collections`} icon={<Layers />} />
      <Stat label="Stage 4 files" value={nf(s4Files)} sub={s4Files ? `${s4Bytes(bytes)} in ${scope ? scope.folder : `${colls.filter((c) => c.folder).length} folders`}` : "none yet"} icon={<Files />} />
      <Stat label="Missing" value={nf(missing)} tone={missing ? "danger" : "success"} sub={missing ? `stage 4 expected but absent${scope ? "" : `: ${missingWords}`}` : "nothing that should exist is absent"} />
      <Stat label="Not extracted yet" value={nf(pending)} tone="neutral" icon={<Hourglass />} sub={pending ? "songs: no stage 4 folder exists" : scope ? "this collection has been extracted" : "every collection has been extracted"} />
      <Stat label="Orphans" value={nf(orphans)} tone={orphans ? "warn" : "success"} icon={orphans ? undefined : <CircleCheck />} sub="stage 4 files without a stage 3 source" />
      <Stat label="Quarantined" value={nf(quarantined)} tone="neutral" icon={<Archive />} sub="withdrawn upstream, not counted" />
    </section>
  );
}

/* ───────────────────────────── coverage by collection ───────────────────────────── */

function Collections({ s }: { s: S4Summary }) {
  return (
    <section aria-labelledby="by-collection" className="card min-w-0 p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 id="by-collection" className="font-display text-lg font-semibold text-ink">Coverage by collection</h3>
          <p className="mt-0.5 text-sm text-muted">How many stage 3 files have every stage 4 file they should have. Open a collection to drill in.</p>
        </div>
        <Legend items={[{ label: "Complete", color: "var(--success)" }, { label: "Partial", style: hatchStyle }, { label: "None (empty track)", hollow: true }, { label: "Not extracted yet", dashed: true }]} />
      </div>
      <ul className="mt-3 divide-y divide-line">
        {s.order.map((key) => {
          const c = s.collections[key], pending = !c.folder;
          return (
            <li key={key}>
              <Link to={s4To.collection(key)} className="group -mx-2 block rounded-xl px-2 py-3 outline-none transition-colors hover:bg-raised/60 focus-visible:ring-2 focus-visible:ring-ring">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-2 font-medium text-ink group-hover:text-accent">
                    <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: SERIES[key] }} />{c.label}
                    <ArrowRight aria-hidden className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                  </span>
                  <span className="text-sm text-muted">
                    <span className="font-semibold text-ink">{pending ? "not extracted yet" : s4Pct(c.complete, c.stage3Files)}</span> · {nf(c.complete)} of {nf(c.stage3Files)} files
                  </span>
                </div>
                <CoverageMeter className="mt-2" complete={c.complete} partial={c.partial} none={c.none} pending={pending} label={`${c.label}: ${nf(c.complete)} of ${nf(c.stage3Files)} stage 3 files have stage 4`} />
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted">
                  <span>{nf(c.parts.found)} of {nf(c.parts.expected)} {c.partPlural}</span>
                  <span>{nf(c.stage4Files)} stage 4 files{c.stage4Files ? ` · ${s4Bytes(c.stage4Bytes)}` : ""}</span>
                  {c.folder && c.none > 0 && <span className="text-danger">{nf(c.none)} missing</span>}
                  {c.partial > 0 && <span className="text-warn">{nf(c.partial)} partial</span>}
                  {c.aliases > 0 && <span>{nf(c.aliases)} alias twins share files</span>}
                  {c.excluded > 0 && <span>{nf(c.excluded)} not to be extracted</span>}
                  <span className="font-mono">{c.folder ? `data/stage4/${c.folder}/` : "no stage 4 folder"}</span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ───────────────────────────── what stage 4 contains ───────────────────────────── */

function Contents({ s, scope }: { s: S4Summary; scope: S4Collection | null }) {
  const colls = (scope ? [scope] : s.order.map((k) => s.collections[k])).filter((c) => c.stage4Files > 0);
  const tip = useTip();
  const rows = useMemo(() => S4_MAIN_KEYS.map((k) => ({ k, total: colls.reduce((a, c) => a + c.counts[k], 0) })).sort((a, b) => b.total - a.total), [colls]);
  const max = rows[0]?.total ?? 0;
  const label = (k: S4CountKey) => s.countLabels[k] ?? S4_COUNT_LABELS[k];
  if (!colls.length) return null;
  return (
    <Figure title="What the stage 4 files contain"
      lede={<>Records in the {nf(colls.reduce((a, c) => a + c.stage4Files, 0))} raw files, by kind{colls.length > 1 ? " and collection" : ""}. These are counts of machine-extracted records, not of approved knowledge.</>}
      legend={colls.length > 1 ? <Legend items={colls.map((c) => ({ label: c.label, color: SERIES[c.key] }))} /> : undefined}
      chart={
        <ul className="space-y-1.5">
          {rows.map(({ k, total }) => (
            <li key={k} tabIndex={0} className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_4.5rem] items-center gap-3 rounded-md text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_5.5rem]"
              onPointerEnter={(e) => tip.show(e.currentTarget, <TipRows title={label(k)} rows={[...colls.map((c) => [c.label, nf(c.counts[k])] as [string, ReactNode]), ...(colls.length > 1 ? [["Total", nf(total)] as [string, ReactNode]] : [])]} />)}
              onPointerLeave={tip.hide}
              onFocus={(e) => tip.show(e.currentTarget, <TipRows title={label(k)} rows={[...colls.map((c) => [c.label, nf(c.counts[k])] as [string, ReactNode]), ...(colls.length > 1 ? [["Total", nf(total)] as [string, ReactNode]] : [])]} />)}
              onBlur={tip.hide}>
              <span className="truncate text-muted" title={label(k)}>{label(k)}</span>
              <span aria-hidden className="flex h-3.5 gap-0.5" style={{ width: `${max ? Math.max((total / max) * 100, 0.5) : 0}%` }}>
                {colls.map((c, i) => c.counts[k] > 0 && (
                  <span key={c.key} className={cn("h-full min-w-px", i === colls.length - 1 || colls.slice(i + 1).every((x) => !x.counts[k]) ? "rounded-r-[4px]" : "")} style={{ flex: `${c.counts[k]} 0 0`, background: SERIES[c.key] }} />
                ))}
              </span>
              <span className="text-right font-medium text-ink">{nf(total)}</span>
            </li>
          ))}
          {tip.node}
        </ul>
      }
      table={
        <DataTable caption="Records in the stage 4 files by kind and collection" numeric={colls.map((_, i) => i + 1).concat(colls.length + 1)}
          head={["Record kind", ...colls.map((c) => c.label), "Total"]}
          rows={S4_COUNT_KEYS.map((k) => [label(k), ...colls.map((c) => nf(c.counts[k])), nf(colls.reduce((a, c) => a + c.counts[k], 0))])} />
      } />
  );
}

/* ───────────────────────────── extractor versions and models ───────────────────────────── */

function Versions({ s, scope }: { s: S4Summary; scope: S4Collection | null }) {
  const colls = scope ? [scope] : s.order.map((k) => s.collections[k]);
  const self = colls.reduce((a, c) => a + c.modelSelfReports, 0);
  return (
    <section aria-labelledby="versions" className="card min-w-0 p-4 sm:p-5 xl:col-span-2">
      <h3 id="versions" className="font-display text-lg font-semibold text-ink">Extractor versions and models</h3>
      <p className="mt-0.5 max-w-3xl text-sm text-muted">As recorded inside the stage 4 files (number of files in brackets). The model is the pipeline&apos;s own <span className="font-mono text-[0.8125rem]">created_by</span> stamp{self > 0 && <>; in {nf(self)} files the model had named itself differently and the pipeline corrected it</>}.</p>
      <DataTable className="mt-4" wrap caption="Extractor versions, prompts, models and reasoning effort per collection"
        head={["Collection", "Stage 4 folder / file name", "Extractor version", "Prompt", "Model", "Reasoning effort"]}
        rows={colls.map((c) => [
          c.label,
          c.folder && c.suffix
            ? <span className="whitespace-nowrap font-mono text-[0.8125rem]"><span className="block">{c.folder}/</span><span className="block">{`{${c.part} id}${c.suffix}`}</span></span>
            : "none yet",
          listCounts(c.versions), listCounts(c.prompts), listCounts(c.models), listCounts(c.efforts),
        ])} />
    </section>
  );
}

/* ───────────────────────────── review status ───────────────────────────── */

const VCLASS: { key: string; label: string; verdicts: string[]; color: string }[] = [
  { key: "pass", label: "Pass", verdicts: ["PASS"], color: "var(--success)" },
  { key: "warn", label: "Pass with warnings", verdicts: ["PASS_WITH_WARNINGS"], color: "var(--warn)" },
  { key: "bad", label: "Needs review or failed", verdicts: ["NEEDS_REVIEW", "FAIL"], color: "var(--danger)" },
  { key: "none", label: "No verdict or source not extractable", verdicts: ["NON_EXTRACTABLE_SOURCE", "UNKNOWN"], color: "var(--line-strong)" },
];
const NODE_LABEL: Record<string, string> = {
  AI_EXTRACTED_PENDING_REVIEW: "AI-extracted, pending review", NEEDS_SENIOR_REVIEW: "needing senior review", NEEDS_SOURCE_VERIFICATION: "needing source verification", REJECTED: "rejected", OTHER: "with another status",
};

function Review({ s, scope }: { s: S4Summary; scope: S4Collection | null }) {
  const colls = (scope ? [scope] : s.order.map((k) => s.collections[k])).filter((c) => c.stage4Files > 0);
  if (!colls.length) return null;
  const files = colls.reduce((a, c) => a + sum(c.review.verdicts), 0);
  const req = colls.reduce((a, c) => a + c.review.requiresReview, 0), canon = colls.reduce((a, c) => a + c.review.readyForCanonical, 0), staging = colls.reduce((a, c) => a + c.review.readyForStaging, 0), senior = colls.reduce((a, c) => a + c.review.seniorReview, 0);
  const nodes: Record<string, number> = {};
  for (const c of colls) for (const [k, n] of Object.entries(c.review.nodes)) nodes[k] = (nodes[k] ?? 0) + n;
  return (
    <Figure title="Review status"
      lede={<>The overall verdict each stage 4 file carries. For the verses it comes from an independent validator; for the other collections it is the extraction&apos;s own report.</>}
      legend={<Legend items={VCLASS.map((v) => ({ label: v.label, color: v.color }))} />}
      chart={
        <div className="space-y-4">
          {colls.map((c) => {
            const total = sum(c.review.verdicts);
            const parts = VCLASS.map((v) => ({ ...v, n: v.verdicts.reduce((a, k) => a + (c.review.verdicts[k] ?? 0), 0) }));
            return (
              <div key={c.key}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <span className="font-medium text-ink">{c.label}</span><span className="text-xs text-muted">{nf(total)} files</span>
                </div>
                <div role="img" aria-label={`${c.label}: ${parts.map((p) => `${p.label} ${nf(p.n)}`).join(", ")}`} className="mt-1.5 flex h-3.5 w-full gap-0.5 overflow-hidden rounded-[4px]">
                  {parts.map((p) => p.n > 0 && <span key={p.key} className="h-full" style={{ flex: `${p.n} 0 0`, minWidth: 3, background: p.color }} />)}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
                  {parts.map((p) => <span key={p.key}>{p.label} <span className="font-medium text-ink">{nf(p.n)}</span></span>)}
                </div>
              </div>
            );
          })}
          <ul className="space-y-1 border-t border-line pt-3 text-sm text-muted">
            <li className="flex items-start gap-2"><ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" /><span><span className="font-medium text-ink">{nf(req)} of {nf(files)}</span> files are flagged as requiring review; <span className="font-medium text-ink">{nf(canon)}</span> are marked ready for the canonical graph.</span></li>
            <li className="pl-6">{nf(staging)} are marked ready for staging · {nf(senior)} ask for senior review.</li>
            <li className="pl-6">Records inside the files: {Object.entries(nodes).map(([k, n]) => `${nf(n)} ${NODE_LABEL[k] ?? k}`).join(" · ")}.</li>
            <li className="pl-6">Slices thinner than 3 px are widened so that they stay visible; the numbers are exact.</li>
          </ul>
        </div>
      }
      table={
        <DataTable caption="Stage 4 files by overall verdict and collection" numeric={colls.map((_, i) => i + 1)}
          head={["Verdict", ...colls.map((c) => c.label)]}
          rows={[
            ...s.verdicts.map((v) => [S4_VERDICT_LABEL[v] ?? v, ...colls.map((c) => nf(c.review.verdicts[v] ?? 0))]),
            ["Flagged as requiring review", ...colls.map((c) => nf(c.review.requiresReview))],
            ["Marked ready for staging", ...colls.map((c) => nf(c.review.readyForStaging))],
            ["Marked ready for the canonical graph", ...colls.map((c) => nf(c.review.readyForCanonical))],
            ["Asking for senior review", ...colls.map((c) => nf(c.review.seniorReview))],
            ["Verdict comes from", ...colls.map((c) => c.review.verdictSource ?? "–")],
          ]} />
      }
      footer={<Link to={kgTo.review()} className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">Review health of the extracted knowledge <ArrowRight aria-hidden className="size-4" /></Link>} />
  );
}

/* ───────────────────────────── extraction timeline ───────────────────────────── */

function addDays(d: string, n: number) { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }

function Timeline({ s, scope }: { s: S4Summary; scope: S4Collection | null }) {
  const colls = (scope ? [scope] : s.order.map((k) => s.collections[k])).filter((c) => c.stage4Files > 0);
  const dated = colls.filter((c) => c.dates.kind === "extracted" && c.dates.byDay?.length);
  const tip = useTip();
  const days = useMemo(() => {
    if (!dated.length) return [] as { d: string; v: number[] }[];
    const first = dated.map((c) => c.dates.first!).sort()[0], last = dated.map((c) => c.dates.last!).sort().at(-1)!;
    const maps = dated.map((c) => new Map(c.dates.byDay));
    const out: { d: string; v: number[] }[] = [];
    for (let d = first, guard = 0; d <= last && guard < 800; d = addDays(d, 1), guard++) out.push({ d, v: maps.map((m) => m.get(d) ?? 0) });
    return out;
  }, [dated]);
  if (!colls.length) return null;
  const max = days.reduce((m, x) => Math.max(m, x.v.reduce((a, b) => a + b, 0)), 0);
  const notes = colls.filter((c) => c.dates.kind !== "extracted").map((c) =>
    c.dates.kind === "validated" ? `${c.label}: no extraction time is recorded; the independent validator ran on ${dateWords(c.dates.first)}${c.dates.last !== c.dates.first ? ` – ${dateWords(c.dates.last)}` : ""}.` : `${c.label}: the files do not record when they were extracted.`);
  const tipOf = (x: { d: string; v: number[] }) => <TipRows title={dateWords(x.d)} rows={dated.map((c, i) => [c.label, nf(x.v[i])] as [string, ReactNode])} foot="stage 4 files extracted that day" />;
  return (
    <Figure title="Extraction timeline" className="xl:col-span-2"
      lede={dated.length ? <>Stage 4 files by the day the file says it was extracted ({dateWords(days[0]?.d)} – {dateWords(days.at(-1)?.d)}).</> : "When the stage 4 files were made."}
      legend={dated.length > 1 ? <Legend items={dated.map((c) => ({ label: c.label, color: SERIES[c.key] }))} /> : undefined}
      chart={dated.length ? (
        <div>
          <div className="relative h-40">
            <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {[max, Math.round(max / 2), 0].map((v, i) => <div key={i} className="flex items-center gap-2"><span className="w-9 shrink-0 text-right text-[10px] leading-none text-faint">{nf(v)}</span><span className="h-px flex-1 bg-line" /></div>)}
            </div>
            <div role="img" aria-label={`Stage 4 files extracted per day, ${dateWords(days[0].d)} to ${dateWords(days.at(-1)!.d)}; the busiest day had ${nf(max)} files. The Table view lists every day.`}
              className="absolute inset-y-[5px] left-11 right-0 flex items-end gap-px sm:gap-0.5">
              {days.map((x) => {
                const total = x.v.reduce((a, b) => a + b, 0);
                return (
                  <div key={x.d} className="group flex h-full min-w-0 flex-1 flex-col justify-end" onPointerEnter={(e) => tip.show(e.currentTarget, tipOf(x))} onPointerLeave={tip.hide}>
                    <div className="flex flex-col-reverse gap-px overflow-hidden rounded-t-[3px] group-hover:opacity-80" style={{ height: `${max ? (total / max) * 100 : 0}%` }}>
                      {x.v.map((n, i) => n > 0 && <span key={i} style={{ flex: `${n} 0 0`, background: SERIES[dated[i].key] }} />)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div aria-hidden className="ml-11 mt-1 flex justify-between text-[10px] text-faint"><span>{dateWords(days[0].d)}</span><span>{dateWords(days.at(-1)!.d)}</span></div>
          {tip.node}
        </div>
      ) : <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">No extraction dates are recorded in {scope ? "these files" : "any of the files"}.</p>}
      table={
        <DataTable caption="Stage 4 files extracted per day" numeric={dated.map((_, i) => i + 1)}
          head={["Day", ...dated.map((c) => c.label)]}
          rows={days.filter((x) => x.v.some((n) => n > 0)).map((x) => [dateWords(x.d), ...x.v.map((n) => nf(n))])} />
      }
      footer={notes.length ? <span className="text-sm text-muted">{notes.join(" ")}</span> : undefined} />
  );
}

/* ───────────────────────────── loose ends ───────────────────────────── */

function Fold({ title, count, tone, children, open }: { title: string; count: number; tone?: "ok" | "note"; children: ReactNode; open?: boolean }) {
  return (
    <details open={open} className="card group min-w-0 overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 outline-none hover:bg-raised/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-start gap-2 font-medium text-ink">
          {tone === "ok" ? <CircleCheck aria-hidden className="mt-1 size-4 shrink-0 text-success" /> : <GitCompareArrows aria-hidden className="mt-1 size-4 shrink-0 text-faint" />}<span className="min-w-0 text-pretty">{title}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2 text-sm text-muted"><span className="font-semibold text-ink">{nf(count)}</span><span className="text-xs text-faint group-open:hidden">show</span><span className="hidden text-xs text-faint group-open:inline">hide</span></span>
      </summary>
      <div className="border-t border-line px-4 py-3 text-sm text-muted sm:px-5">{children}</div>
    </details>
  );
}
/** Where the quarantine list was read: the mirror leaves that folder out, so it can come from another copy than the counted files. */
function quarantineOrigin(source: string): string | null {
  if (source === "stage4") return null;
  if (source === "fallback") return "The mirror of stage 4 leaves the quarantine folder out, so this list was read from a separate copy of the source repository; it can be older than the files counted on this page.";
  if (source.startsWith("carried over")) return "The quarantine folder could not be read for this build; this list is carried over from an earlier build.";
  return null;
}
const Mono = ({ children }: { children: ReactNode }) => <span className="break-all font-mono text-[0.8125rem] text-ink">{children}</span>;

function LooseEnds({ s, o, scope }: { s: S4Summary; o: S4Orphans; scope: S4Collection | null }) {
  const inScope = (folder: string) => !scope || s.report.stage4.folders[folder]?.collection === scope.key;
  const orphans = o.orphans.filter((x) => inScope(x.folder)), unexpected = o.unexpected.filter((x) => inScope(x.folder)), unreadable = o.unreadable.filter((x) => inScope(x.folder));
  const quarantined = o.quarantined.files.filter((x) => !scope || x.collection === scope.key), aliases = o.aliases.filter((x) => !scope || x.collection === scope.key);
  const disagreements = o.disagreements.examples.filter((x) => inScope(x.folder));
  const colls = scope ? [scope] : s.order.map((k) => s.collections[k]);
  const empty = colls.reduce((a, c) => a + c.empty, 0), irregular = colls.reduce((a, c) => a + c.structureIssues, 0);
  const kindOf = (c: S4CollectionKey): S4Kind => S4_KIND[c];
  // what upstream itself says its quarantine labels mean ("orphan = …", "wrong = …"), taken from the batch's README
  const upstreamNotes = [...new Set((o.quarantined.notes ?? []).flatMap((n) => n.text.split("\n")).map((l) => l.trim()).filter((l) => /^[a-z_]+\s+=\s+\S/i.test(l)))].slice(0, 6);
  return (
    <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
      <Fold title="Orphans — stage 4 files without a stage 3 source" count={orphans.length} tone={orphans.length ? "note" : "ok"}>
        {orphans.length === 0 ? "None. Every stage 4 file belongs to a stage 3 file (matched by the id the JSON itself states, not only by its name)."
          : <ul className="space-y-1.5">{orphans.map((x) => <li key={x.folder + x.file}><Mono>{x.folder}/{x.file}</Mono> — {x.reason} · {s4Bytes(x.bytes)}</li>)}</ul>}
      </Fold>
      <Fold title="Quarantined upstream" count={quarantined.length}>
        {quarantined.length === 0 ? (o.quarantined.source === "not available" ? "The quarantine folder could not be read for this build, so its content is not known." : "None.") : (
          <>
            <p>Withdrawn extractions kept in <Mono>{o.quarantined.path}</Mono>. They are not counted as stage 4 and not linked from any item.</p>
            {quarantineOrigin(o.quarantined.source) && <p className="mt-1.5">{quarantineOrigin(o.quarantined.source)}</p>}
            {upstreamNotes.length > 0 && <p className="mt-1.5">Upstream note: {upstreamNotes.join("; ")}.</p>}
            <ul className="mt-2 space-y-1">{quarantined.map((x) => <li key={x.batch + x.file}><Mono>{x.file}</Mono> — {x.reason} · {s4Bytes(x.bytes)}</li>)}</ul>
          </>
        )}
      </Fold>
      <Fold title="Unexpected file names" count={unexpected.length} tone={unexpected.length ? "note" : "ok"}>
        {unexpected.length === 0 ? "None. Every file follows its folder's naming pattern."
          : <ul className="space-y-1.5">{unexpected.map((x) => <li key={x.folder + x.file}><Mono>{x.folder}/{x.file}</Mono> — {x.note} · {s4Bytes(x.bytes)}{x.stage3[0] && <> · <Link className="text-accent hover:underline" to={s4To.item(kindOf(s.report.stage4.folders[x.folder]?.collection ?? "lectures"), x.stage3[0])}>open the item</Link></>}</li>)}</ul>}
      </Fold>
      <Fold title="File name and stated id disagree" count={new Set(disagreements.map((x) => x.file)).size} tone={disagreements.length ? "note" : "ok"}>
        {disagreements.length === 0 ? "None. In every stage 4 file the source id written in the JSON agrees with the file name."
          : <ul className="space-y-1.5">{disagreements.map((x, i) => <li key={i}><Mono>{x.file}</Mono> states <Mono>{x.stated}</Mono> where <Mono>{x.expected}</Mono> is expected ({x.type.replace(/-/g, " ")}).</li>)}</ul>}
      </Fold>
      <Fold title="Alias twins — two stage 3 files, one set of stage 4 files" count={aliases.length}>
        {aliases.length === 0 ? "None." : (
          <>
            <p>The same recording exists under two stage 3 ids with identical segments; both are linked to the one set of stage 4 files.</p>
            <ul className="scrollbar-thin mt-2 max-h-72 space-y-1 overflow-y-auto">
              {aliases.map((x) => <li key={x.alias}><Link className="break-all font-mono text-[0.8125rem] text-accent hover:underline" to={s4To.item(kindOf(x.collection), x.alias)}>{x.alias}</Link> shares the {nf(x.parts)} files of <Link className="break-all font-mono text-[0.8125rem] text-accent hover:underline" to={s4To.item(kindOf(x.collection), x.sameAs)}>{x.sameAs}</Link></li>)}
            </ul>
          </>
        )}
      </Fold>
      <Fold title="Empty stage 4 files" count={empty} tone={empty ? "note" : "ok"}>
        <p>Files that exist but hold no concepts and no claims: sources with nothing to extract, very short segments, stubs. They are counted as existing and are marked on their item.</p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {colls.filter((c) => c.empty > 0).map((c) => <Link key={c.key} className="text-accent hover:underline" to={`${s4To.collection(c.key)}?fl=empty`}>{nf(c.empty)} in {SHORT[c.key].toLowerCase()}</Link>)}
        </p>
      </Fold>
      <Fold title="Stage 4 files lacking standard sections" count={irregular + unreadable.length} tone={irregular + unreadable.length ? "note" : "ok"}>
        <p>Files in which one or more of the sections every extraction normally has are absent (often cut short). They exist and are counted; the stage 4 view of the item says how many sections are absent.</p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {colls.filter((c) => c.structureIssues > 0).map((c) => <Link key={c.key} className="text-accent hover:underline" to={`${s4To.collection(c.key)}?fl=irregular`}>{nf(c.structureIssues)} in {SHORT[c.key].toLowerCase()}</Link>)}
        </p>
        {unreadable.length > 0 && <ul className="mt-2 space-y-1">{unreadable.map((x) => <li key={x.folder + x.file}><Mono>{x.folder}/{x.file}</Mono> could not be read: {x.error}</li>)}</ul>}
      </Fold>
    </div>
  );
}

/* ───────────────────────────── page ───────────────────────────── */

export default function PipelinePage() {
  const { collection } = useParams();
  const fixed = isS4Collection(collection) ? collection : null;
  const summary = useStage4Summary();
  const orphans = useStage4Orphans();
  const [sp, set] = useParams2();
  const itemsRef = useRef<HTMLElement>(null);
  const s = summary.data;

  if (collection && !fixed) {
    return (
      <Page>
        <PageHeader crumbs={[{ label: "Pipeline", to: s4To.dashboard() }, { label: collection }]} eyebrow="Pipeline" title="Unknown collection" />
        <Empty icon={<Workflow />} title={collection} action={<Button to={s4To.dashboard()} variant="primary">Open the pipeline dashboard</Button>}>The collections are verses, lectures, letters, prose and songs.</Empty>
      </Page>
    );
  }
  if (summary.isError) {
    return (
      <Page>
        <PageHeader eyebrow="Pipeline" title="Stage 3 → stage 4 coverage" />
        <ErrorState error={summary.error} title="The coverage index could not be loaded." onRetry={() => summary.refetch()} />
        <p className="mt-4 text-sm text-muted">It is generated by <span className="font-mono">python3 scripts/build_coverage.py</span> into <span className="font-mono">public/index/stage4/</span>.</p>
      </Page>
    );
  }
  if (!s) return <Page wide><Loading variant="skeleton" label="Loading the coverage index…" /></Page>;

  const key: S4CollectionKey = fixed ?? (isS4Collection(sp.get("c") ?? undefined) ? (sp.get("c") as S4CollectionKey) : "verses");
  const coll = s.collections[key], scope = fixed ? coll : null;
  const metric: Metric = isMetric(sp.get("m")) ? (sp.get("m") as Metric) : "coverage";
  const by = sp.get("by"), group = sp.get("g");
  const activeBy = (coll.groups.find((g) => g.by === by) ?? coll.groups.find((g) => g.cell) ?? coll.groups[0])?.by ?? null;
  const toItems = () => window.requestAnimationFrame(() => itemsRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
  const selectGroup = (g: string | null, b: string) => { set({ g, by: g || by ? b : null }); if (g) toItems(); };
  const switcher = !fixed && (
    <div className="max-w-full overflow-x-auto">
      <Segmented size="sm" aria-label="Collection" value={key} onChange={(k) => set({ c: k === "verses" ? null : k, g: null, by: null, fl: null, st: null, q: null })}
        options={s.order.map((k) => ({ value: k, label: SHORT[k] }))} />
    </div>
  );

  return (
    <Page wide>
      <PageHeader
        crumbs={scope ? [{ label: "Pipeline", to: s4To.dashboard() }, { label: scope.label }] : undefined}
        eyebrow={scope ? "Pipeline · one collection" : "Pipeline"}
        title={scope ? `${scope.label}: stage 3 → stage 4` : "Stage 3 → stage 4 coverage"}
        lede={scope
          ? (scope.folder
            ? <>Each of the {nf(scope.stage3Files)} stage 3 files beside the knowledge-graph files extracted from it: {nf(scope.complete)} are complete, {nf(scope.none + scope.partial)} are not.</>
            : <>The {nf(scope.stage3Files)} stage 3 files of this collection. None has been extracted into stage 4 yet — no stage 4 folder exists for it.</>)
          : "Every source text of the corpus (stage 3) beside the knowledge-graph file extracted from it (stage 4): which exist, which are missing, and what they contain."}
        actions={<Button to={scope ? s4To.dashboard() : kgTo.review()} size="sm">{scope ? "All collections" : "Knowledge review"}</Button>}
      />
      <KgNotice className="mb-6" />

      <Headline s={s} scope={scope} />
      {scope && scope.notes.length > 0 && <ul className="mt-4 space-y-1 text-sm text-muted">{scope.notes.map((n) => <li key={n} className="flex gap-2"><span aria-hidden className="text-faint">–</span>{n}</li>)}</ul>}

      {!scope && <div className="mt-6"><Collections s={s} /></div>}

      <div className="mt-6">
        <CoverageFigure coll={coll} by={activeBy} metric={metric} selected={group} lead={switcher || undefined}
          onSelect={selectGroup} onBy={(b) => set({ by: b, g: null })} onMetric={(m) => set({ m: m === "coverage" ? null : m })}
          view={sp.get("view") === "table" ? "table" : "chart"} onView={(v) => set({ view: v === "table" ? "table" : null })} />
      </div>

      <section ref={itemsRef} id="items" aria-labelledby="items-title" className="mt-10 scroll-mt-24">
        <SectionTitle id="items-title" eyebrow="Every file" title={`${coll.label}: stage 3 files and their stage 4`}
          lede="Each row is one stage 3 file. The title opens its stage 4 view; the buttons on the right open the stage 3 page and the stage 4 view."
          actions={switcher || undefined} />
        <ItemsTable key={key} coll={coll} by={activeBy} group={group} onClearGroup={() => set({ g: null })} />
      </section>

      <section aria-labelledby="contents-title" className="mt-12">
        <SectionTitle id="contents-title" eyebrow="Summary statistics" title="Inside stage 4" lede={scope ? undefined : "Totals over the four extracted collections."} />
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
          <Contents s={s} scope={scope} />
          <Review s={s} scope={scope} />
          <Timeline s={s} scope={scope} />
          <Versions s={s} scope={scope} />
        </div>
        {scope && !scope.folder && <Empty icon={<Hourglass />} title="Not extracted yet" className="py-10">There is no stage 4 folder for {scope.label.toLowerCase()} in the source repository, so there is nothing to summarise.</Empty>}
      </section>

      <section aria-labelledby="loose-title" className="mt-12">
        <SectionTitle id="loose-title" eyebrow="Loose ends" title="Orphans, quarantine and exceptions" lede="What does not fit the one-file-to-one-file picture, listed in full." />
        {orphans.data ? <LooseEnds s={s} o={orphans.data} scope={scope} /> : orphans.isError ? <ErrorState error={orphans.error} title="The list of exceptions could not be loaded." onRetry={() => orphans.refetch()} /> : <Loading label="Loading the exceptions…" className="py-8" />}
      </section>

      <section aria-labelledby="method-title" className="mt-12">
        <SectionTitle id="method-title" as="h3" title="How a stage 3 file is linked to its stage 4 file" />
        <div className="card p-4 text-sm text-muted sm:p-5">
          <p>File name rule: <span className="break-all font-mono text-[0.8125rem] text-ink">{s.naming.pattern}</span>. The part ids are the ids the stage 3 JSON itself declares; each stage 4 file is opened and the source it names is compared with its file name.</p>
          <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-[8rem_minmax(0,1fr)]">
            {(scope ? [scope.key] : s.order).map((k) => <div key={k} className="contents"><dt className="font-medium text-ink">{s.collections[k].label}</dt><dd>{s.naming.rules[k]}</dd></div>)}
          </dl>
          <p className="mt-3 text-xs text-faint">
            Source repository {s.source.repo} @ {s.source.commit.slice(0, 10)} · {s.source.path} · index generated {dateWords(s.generatedAt.slice(0, 10))} from {nf(s.report.stage3.files)} stage 3 and {nf(s.totals.stage4Files)} stage 4 files.
          </p>
        </div>
      </section>
    </Page>
  );
}
