/**
 * "Technical details" — the closed section at the foot of the coverage pages. Everything the people who run the extraction
 * need, in their own terms (stage 3, stage 4, orphans, quarantine, alias twins, empty files, unexpected names…), each term
 * explained in one line: the figures of the run, the exceptions listed in full, what the files contain, the verdicts they
 * carry, when they were made, with which extractor, the map of every group, and the naming rule.
 * Nothing is rendered — and the list of exceptions is not fetched — until the section is opened.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, ChevronDown, CircleCheck, GitCompareArrows, ShieldCheck, Wrench } from "lucide-react";
import { ErrorState, Loading, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { kgTo } from "@/lib/kg";
import {
  S4_COUNT_KEYS, S4_COUNT_LABELS, S4_FLAG, S4_FLAG_LABEL, S4_KIND, S4_MAIN_KEYS, S4_VERDICT_LABEL, isS4Collection, s4Bytes, s4To, useStage4Orphans,
  type S4Collection, type S4CollectionKey, type S4CountKey, type S4FlagName, type S4Kind, type S4Orphans, type S4Rows, type S4Summary,
} from "@/lib/stage4";
import { COLL_SHORT, COLL_UNIT, Choice, DataTable, Figure, Legend, SERIES, TipRows, dateWords, plural, useParams2, useTip } from "./parts";
import { CoverageFigure, isMetric, type Metric } from "./CoverageGrid";
import { listHref } from "./Gaps";
import { useChangelogStage4, utcDay } from "@/features/provenance/figures";
import { NeedsALook, type GuardedEntry } from "@/features/provenance/syncGuard";

const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const listCounts = (o: Record<string, number>): ReactNode => {
  const e = Object.entries(o).sort((a, b) => b[1] - a[1]);
  return e.length ? e.map(([k, n]) => <span key={k} className="block">{k} <span className="whitespace-nowrap">({nf(n)})</span></span>) : "–";
};
const Mono = ({ children }: { children: ReactNode }) => <span className="break-all font-mono text-[0.8125rem] text-ink">{children}</span>;
const collsOf = (s: S4Summary, scope: S4Collection | null) => (scope ? [scope] : s.order.map((k) => s.collections[k]));

/* ───────────────────────────── the terms, each in one line, with its figure ───────────────────────────── */

function Terms({ s, scope }: { s: S4Summary; scope: S4Collection | null }) {
  const colls = collsOf(s, scope);
  const t = (f: (c: S4Collection) => number) => colls.reduce((a, c) => a + f(c), 0);
  const rows: [term: string, meaning: string, figure: string][] = [
    ["Stage 3", "The source texts as they are stored: one JSON file per verse, talk, letter, book chapter or song.", `${nf(t((c) => c.stage3Files))} files`],
    ["Stage 4", "The knowledge files of a stage 3 file, or of each of its parts (AI-extracted, pending review).", `${nf(t((c) => c.stage4Files))} files · ${s4Bytes(t((c) => c.stage4Bytes))}`],
    ["Part", "What one stage 4 file is made from: a verse, a segment of a talk, a letter, a chunk of a book chapter or of a song.", `${nf(t((c) => c.parts.found))} of ${nf(t((c) => c.parts.expected))} found`],
    ["Complete · partial · none", "A stage 3 file with all, some or none of its stage 4 files. The public pages say: has a file · partly extracted · waiting.", `${nf(t((c) => c.complete))} · ${nf(t((c) => c.partial))} · ${nf(t((c) => c.none))}`],
    ["Excluded", "A stage 3 file marked upstream as not to be extracted; it counts under “none”. The public pages say: not planned.", nf(t((c) => c.excluded))],
    ["Orphan", "A stage 4 file that belongs to no stage 3 file.", nf(t((c) => c.orphans))],
    ["Quarantined", "An extraction withdrawn upstream and set aside in a quarantine folder. Not counted, not linked from any text.", nf(t((c) => c.quarantined))],
    ["Alias twin", "A second stage 3 file for the same recording, with identical segments; it shares the stage 4 files of the first.", nf(t((c) => c.aliases))],
    ["Empty file", "A stage 4 file that exists but holds no concepts and no claims. It counts as existing.", nf(t((c) => c.empty))],
    ["Unexpected name", "A stage 4 file whose name does not follow the naming rule of its folder.", nf(t((c) => c.unexpected))],
    ["Lacking sections", "A stage 4 file in which one or more of the standard sections are absent (often cut short). It counts as existing.", nf(t((c) => c.structureIssues))],
  ];
  return (
    <section aria-labelledby="m-terms">
      <h3 id="m-terms" className="h-card">The terms used here, and their figures</h3>
      <dl className="mt-3 divide-y divide-line rounded-xl border border-line text-sm">
        {rows.map(([term, meaning, figure]) => (
          <div key={term} className="grid grid-cols-1 gap-x-4 gap-y-0.5 px-3 py-2.5 sm:grid-cols-[11rem_minmax(0,1fr)_auto] sm:items-baseline sm:px-4">
            <dt className="font-medium text-ink">{term}</dt>
            <dd className="text-muted">{meaning}</dd>
            <dd className="font-medium tabular-nums text-ink sm:text-right">{figure}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ───────────────────────────── files and folders ───────────────────────────── */

function Folders({ s, scope }: { s: S4Summary; scope: S4Collection | null }) {
  const colls = collsOf(s, scope);
  return (
    <section aria-labelledby="m-folders">
      <h3 id="m-folders" className="h-card">Files and folders</h3>
      <p className="mt-1 max-w-3xl text-sm text-muted">One stage 4 file is expected for every part of a stage 3 file. Folders are relative to <Mono>data/stage4/</Mono> in the source repository.</p>
      <DataTable className="mt-3" wrap caption="Stage 3 files, parts and stage 4 files per collection" numeric={[1, 2, 3, 4, 5]}
        head={["Collection", "Stage 3 files", "Parts expected", "Parts found", "Stage 4 files", "Size", "Stage 4 folder", "File name"]}
        rows={colls.map((c) => [
          <Link key="l" to={s4To.collection(c.key)} className="text-accent underline-offset-4 hover:underline">{c.label}</Link>,
          nf(c.stage3Files), nf(c.parts.expected), nf(c.parts.found), nf(c.stage4Files), c.stage4Files ? s4Bytes(c.stage4Bytes) : "–",
          c.folder ? <span className="font-mono text-[0.8125rem]">{c.folder}/</span> : "none yet",
          c.suffix ? <span className="font-mono text-[0.8125rem]">{`{${c.part} id}${c.suffix}`}</span> : "–",
        ])} />
      {scope && scope.notes.length > 0 && <ul className="mt-3 space-y-1 text-sm text-muted">{scope.notes.map((n) => <li key={n} className="flex gap-2"><span aria-hidden className="text-faint">–</span>{n}</li>)}</ul>}
    </section>
  );
}

/* ───────────────────────────── what the files contain ───────────────────────────── */

function Contents({ s, scope }: { s: S4Summary; scope: S4Collection | null }) {
  const colls = collsOf(s, scope).filter((c) => c.stage4Files > 0);
  const tip = useTip();
  const rows = useMemo(() => S4_MAIN_KEYS.map((k) => ({ k, total: colls.reduce((a, c) => a + c.counts[k], 0) })).sort((a, b) => b.total - a.total), [colls]);
  const max = rows[0]?.total ?? 0;
  const label = (k: S4CountKey) => s.countLabels[k] ?? S4_COUNT_LABELS[k];
  if (!colls.length) return null;
  const tipOf = (k: S4CountKey, total: number) => <TipRows title={label(k)} rows={[...colls.map((c) => [COLL_SHORT[c.key], nf(c.counts[k])] as [string, ReactNode]), ...(colls.length > 1 ? [["Total", nf(total)] as [string, ReactNode]] : [])]} />;
  return (
    <Figure title="What the stage 4 files contain"
      lede={<>Records in the {nf(colls.reduce((a, c) => a + c.stage4Files, 0))} raw files, by kind{colls.length > 1 ? " and collection" : ""}; bar length is the number of records. These are counts of records (AI-extracted, pending review), not of approved knowledge.</>}
      legend={colls.length > 1 ? <Legend items={colls.map((c) => ({ label: COLL_SHORT[c.key], color: SERIES[c.key] }))} /> : undefined}
      chart={
        <ul className="space-y-1.5">
          {rows.map(({ k, total }) => (
            <li key={k} tabIndex={0} className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_4.5rem] items-center gap-3 rounded-md text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_5.5rem]"
              onPointerEnter={(e) => tip.show(e.currentTarget, tipOf(k, total))} onPointerLeave={tip.hide} onFocus={(e) => tip.show(e.currentTarget, tipOf(k, total))} onBlur={tip.hide}>
              <span className="truncate text-muted" title={label(k)}>{label(k)}</span>
              <span aria-hidden className="flex h-3.5 gap-0.5" style={{ width: `${max ? Math.max((total / max) * 100, 0.5) : 0}%` }}>
                {colls.map((c, i) => c.counts[k] > 0 && (
                  <span key={c.key} className={cn("h-full min-w-px", i === colls.length - 1 || colls.slice(i + 1).every((x) => !x.counts[k]) ? "rounded-r-[4px]" : "")} style={{ flex: `${c.counts[k]} 0 0`, background: SERIES[c.key] }} />
                ))}
              </span>
              <span className="text-right font-medium tabular-nums text-ink">{nf(total)}</span>
            </li>
          ))}
          {tip.node}
        </ul>
      }
      table={
        <DataTable caption="Records in the stage 4 files by kind and collection" numeric={colls.map((_, i) => i + 1).concat(colls.length + 1)}
          head={["Record kind", ...colls.map((c) => COLL_SHORT[c.key]), "Total"]}
          rows={S4_COUNT_KEYS.map((k) => [label(k), ...colls.map((c) => nf(c.counts[k])), nf(colls.reduce((a, c) => a + c.counts[k], 0))])} />
      } />
  );
}

/* ───────────────────────────── extractor versions and models ───────────────────────────── */

/** When a collection's files were made: the extraction (or validation) dates they carry, first to last. */
function madeWhen(c: S4Collection): string {
  const d = c.dates;
  if (!c.stage4Files) return "–";
  if (!d.first) return "not recorded";
  const span = d.last && d.last !== d.first ? `${dateWords(d.first)} – ${dateWords(d.last)}` : dateWords(d.first);
  return d.kind === "validated" ? `${span} (validated)` : span;
}

function Versions({ s, scope }: { s: S4Summary; scope: S4Collection | null }) {
  const colls = collsOf(s, scope);
  const self = colls.reduce((a, c) => a + c.modelSelfReports, 0);
  return (
    <section aria-labelledby="m-versions" className="card min-w-0 p-4 sm:p-6 xl:col-span-2">
      <h3 id="m-versions" className="h-card">Extractor versions and models</h3>
      <p className="mt-1 max-w-3xl text-sm text-muted">As recorded inside the stage 4 files (number of files in brackets). The model is the pipeline&apos;s own <span className="font-mono text-[0.8125rem]">created_by</span> stamp{self > 0 && <>; in {nf(self)} files the model had named itself differently and the pipeline corrected it</>}.</p>
      <p className="mt-1 max-w-3xl text-sm text-muted">The version string is the one the extraction wrote into each file: it does not identify the prompt — files made with different prompts carry the same string, and only the talk files name their prompt. When the files were made tells the runs apart.</p>
      <DataTable className="mt-4" wrap caption="Version strings, prompts, models, reasoning effort and dates of the stage 4 files per collection"
        head={["Collection", "Version string written by the extraction", "Prompt named in the file", "Model", "Reasoning effort", "Made"]}
        rows={colls.map((c) => [COLL_SHORT[c.key], listCounts(c.versions), Object.keys(c.prompts).length ? listCounts(c.prompts) : c.stage4Files ? "not recorded" : "–", listCounts(c.models), listCounts(c.efforts), madeWhen(c)])} />
    </section>
  );
}

/* ───────────────────────────── verdicts carried by the files ───────────────────────────── */

const VCLASS: { key: string; label: string; verdicts: string[]; color: string }[] = [
  { key: "pass", label: "Pass", verdicts: ["PASS"], color: "var(--success)" },
  { key: "warn", label: "Pass with warnings", verdicts: ["PASS_WITH_WARNINGS"], color: "var(--warn)" },
  { key: "bad", label: "Needs review or failed", verdicts: ["NEEDS_REVIEW", "FAIL"], color: "var(--danger)" },
  { key: "none", label: "No verdict or source not extractable", verdicts: ["NON_EXTRACTABLE_SOURCE", "UNKNOWN"], color: "var(--line-strong)" },
];
const NODE_LABEL: Record<string, string> = {
  AI_EXTRACTED_PENDING_REVIEW: "AI-extracted, pending review", NEEDS_SENIOR_REVIEW: "needing senior review", NEEDS_SOURCE_VERIFICATION: "needing source verification", REJECTED: "rejected", OTHER: "with another status",
};

function Verdicts({ s, scope }: { s: S4Summary; scope: S4Collection | null }) {
  const colls = collsOf(s, scope).filter((c) => c.stage4Files > 0);
  if (!colls.length) return null;
  const files = colls.reduce((a, c) => a + sum(c.review.verdicts), 0);
  const req = colls.reduce((a, c) => a + c.review.requiresReview, 0), canon = colls.reduce((a, c) => a + c.review.readyForCanonical, 0), staging = colls.reduce((a, c) => a + c.review.readyForStaging, 0), senior = colls.reduce((a, c) => a + c.review.seniorReview, 0);
  const nodes: Record<string, number> = {};
  for (const c of colls) for (const [k, n] of Object.entries(c.review.nodes)) nodes[k] = (nodes[k] ?? 0) + n;
  return (
    <Figure title="Verdicts carried by the stage 4 files"
      lede={<>The overall verdict each file carries; each bar is all files of one collection. For the verses it comes from an independent validator; for the other collections it is the extraction&apos;s own report.</>}
      legend={<Legend items={VCLASS.map((v) => ({ label: v.label, color: v.color }))} />}
      chart={
        <div className="space-y-4">
          {colls.map((c) => {
            const total = sum(c.review.verdicts);
            const parts = VCLASS.map((v) => ({ ...v, n: v.verdicts.reduce((a, k) => a + (c.review.verdicts[k] ?? 0), 0) }));
            return (
              <div key={c.key}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <span className="font-medium text-ink">{COLL_SHORT[c.key]}</span><span className="text-xs text-muted">{nf(total)} files</span>
                </div>
                <div role="img" aria-label={`${COLL_SHORT[c.key]}: ${parts.map((p) => `${p.label} ${nf(p.n)}`).join(", ")}`} className="mt-1.5 flex h-3.5 w-full gap-0.5 overflow-hidden rounded-[4px]">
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
          head={["Verdict", ...colls.map((c) => COLL_SHORT[c.key])]}
          rows={[
            ...s.verdicts.map((v) => [S4_VERDICT_LABEL[v] ?? v, ...colls.map((c) => nf(c.review.verdicts[v] ?? 0))]),
            ["Flagged as requiring review", ...colls.map((c) => nf(c.review.requiresReview))],
            ["Marked ready for staging", ...colls.map((c) => nf(c.review.readyForStaging))],
            ["Marked ready for the canonical graph", ...colls.map((c) => nf(c.review.readyForCanonical))],
            ["Asking for senior review", ...colls.map((c) => nf(c.review.seniorReview))],
            ["Verdict comes from", ...colls.map((c) => c.review.verdictSource ?? "–")],
          ]} />
      }
      footer={<Link to={kgTo.review()} className="inline-flex items-center gap-1 font-medium text-accent hover:underline">Review status of the extracted knowledge <ArrowRight aria-hidden className="size-4" /></Link>} />
  );
}

/* ───────────────────────────── when the files were extracted ───────────────────────────── */

function addDays(d: string, n: number) { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }

function Timeline({ s, scope }: { s: S4Summary; scope: S4Collection | null }) {
  const colls = collsOf(s, scope).filter((c) => c.stage4Files > 0);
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
    c.dates.kind === "validated" ? `${COLL_SHORT[c.key]}: no extraction time is recorded; the independent validator ran on ${dateWords(c.dates.first)}${c.dates.last !== c.dates.first ? ` – ${dateWords(c.dates.last)}` : ""}.` : `${COLL_SHORT[c.key]}: the files do not record when they were extracted.`);
  const tipOf = (x: { d: string; v: number[] }) => <TipRows title={dateWords(x.d)} rows={dated.map((c, i) => [COLL_SHORT[c.key], nf(x.v[i])] as [string, ReactNode])} foot="stage 4 files extracted that day" />;
  return (
    <Figure title="When the stage 4 files were extracted" className="xl:col-span-2"
      lede={dated.length ? <>Files per day, by the day the file says it was extracted ({dateWords(days[0]?.d)} – {dateWords(days.at(-1)?.d)}).</> : "The day each file says it was extracted."}
      legend={dated.length > 1 ? <Legend items={dated.map((c) => ({ label: COLL_SHORT[c.key], color: SERIES[c.key] }))} /> : undefined}
      chart={dated.length ? (
        <div>
          <div className="relative h-40">
            <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {[max, Math.round(max / 2), 0].map((v, i) => <div key={i} className="flex items-center gap-2"><span className="w-10 shrink-0 text-right text-[11px] leading-none text-faint">{nf(v)}</span><span className="h-px flex-1 bg-line" /></div>)}
            </div>
            <div role="img" aria-label={`Stage 4 files extracted per day, ${dateWords(days[0].d)} to ${dateWords(days.at(-1)!.d)}; the busiest day had ${nf(max)} files. The Table view lists every day.`}
              className="absolute inset-y-[5px] left-12 right-0 flex items-end gap-px sm:gap-0.5">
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
          <div aria-hidden className="ml-12 mt-1 flex justify-between text-[11px] text-faint"><span>{dateWords(days[0].d)}</span><span>{dateWords(days.at(-1)!.d)}</span></div>
          {tip.node}
        </div>
      ) : <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">No extraction dates are recorded in {scope ? "these files" : "any of the files"}.</p>}
      table={
        <DataTable caption="Stage 4 files extracted per day" numeric={dated.map((_, i) => i + 1)}
          head={["Day", ...dated.map((c) => COLL_SHORT[c.key])]}
          rows={days.filter((x) => x.v.some((n) => n > 0)).map((x) => [dateWords(x.d), ...x.v.map((n) => nf(n))])} />
      }
      footer={notes.length ? notes.join(" ") : undefined} />
  );
}

/* ───────────────────────────── the exceptions, listed in full ───────────────────────────── */

function Fold({ title, term, count, tone, children }: { title: string; term: string; count: number; tone?: "ok" | "note"; children: ReactNode }) {
  return (
    <details className="group min-w-0 overflow-hidden rounded-xl border border-line">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 outline-none hover:bg-[var(--hover)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-4 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-start gap-2 text-sm font-medium text-ink">
          {tone === "ok" ? <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success" /> : <GitCompareArrows aria-hidden className="mt-0.5 size-4 shrink-0 text-faint" />}
          <span className="min-w-0 text-pretty">{title} <span className="label ml-1 whitespace-nowrap">{term}</span></span>
        </span>
        <span className="flex shrink-0 items-center gap-2 text-sm text-muted"><span className="font-semibold tabular-nums text-ink">{nf(count)}</span><ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" /></span>
      </summary>
      <div className="border-t border-line px-3 py-3 text-sm text-muted sm:px-4">{children}</div>
    </details>
  );
}
/** Where the quarantine list comes from: the mirror leaves that folder out, so the list is the sync's record of it, or one
 *  read earlier and carried over from build to build (older indexes: "fallback", "carried over …"). */
function quarantineOrigin(q: S4Orphans["quarantined"]): string | null {
  const at = q.commit ? ` at commit ${q.commit.slice(0, 10)}` : "";
  if (q.source === "record") return `The mirror leaves the quarantine folder out; the sync records the names, sizes and reasons of its files${at}.`;
  if (q.carried || q.source === "fallback" || q.source.startsWith("carried over")) return `The mirror leaves the quarantine folder out; this list was read from the source repository${at} and is carried over from build to build until the sync records the folder itself. It can be older than the files counted on this page.`;
  return null;
}

/** "64 files in 63 talks": the link opens the list of texts that carry the flag; files and texts differ where a stray copy
 *  lies beside a counted file or alias twins share one file (A6a-20). Older indexes without `flagged` name the files only. */
function FlagLink({ c, flag, files }: { c: S4Collection; flag: S4FlagName; files: number }) {
  const texts = c.flagged?.[flag];
  const [one, many] = COLL_UNIT[c.key];
  return (
    <Link className="text-accent hover:underline" to={`${s4To.collection(c.key)}?fl=${flag}#list`}>
      {texts == null ? `${plural(files, "file", "files")} in ${COLL_SHORT[c.key].toLowerCase()}` : `${plural(files, "file", "files")} in ${plural(texts, one, many)}`}
    </Link>
  );
}

function Exceptions({ s, o, scope }: { s: S4Summary; o: S4Orphans; scope: S4Collection | null }) {
  const inScope = (folder: string) => !scope || s.report.stage4.folders[folder]?.collection === scope.key;
  const orphans = o.orphans.filter((x) => inScope(x.folder)), unexpected = o.unexpected.filter((x) => inScope(x.folder)), unreadable = o.unreadable.filter((x) => inScope(x.folder));
  const quarantined = o.quarantined.files.filter((x) => !scope || x.collection === scope.key), aliases = o.aliases.filter((x) => !scope || x.collection === scope.key);
  const disagreements = o.disagreements.examples.filter((x) => inScope(x.folder));
  const colls = collsOf(s, scope);
  const empty = colls.reduce((a, c) => a + c.empty, 0), irregular = colls.reduce((a, c) => a + c.structureIssues, 0);
  const kindOf = (c: S4CollectionKey): S4Kind => S4_KIND[c];
  // what upstream itself says its quarantine labels mean ("orphan = …", "wrong = …"), taken from the batch's README
  const upstreamNotes = [...new Set((o.quarantined.notes ?? []).flatMap((n) => n.text.split("\n")).map((l) => l.trim()).filter((l) => /^[a-z_]+\s+=\s+\S/i.test(l)))].slice(0, 6);
  return (
    <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
      <Fold title="Stage 4 files that belong to no stage 3 file" term="orphans" count={orphans.length} tone={orphans.length ? "note" : "ok"}>
        {orphans.length === 0 ? "None. Every stage 4 file belongs to a stage 3 file (matched by the id the JSON itself states, not only by its name)."
          : <ul className="space-y-1.5">{orphans.map((x) => <li key={x.folder + x.file}><Mono>{x.folder}/{x.file}</Mono> — {x.reason} · {s4Bytes(x.bytes)}</li>)}</ul>}
      </Fold>
      <Fold title="Extractions withdrawn upstream and set aside" term="quarantined" count={quarantined.length}>
        {quarantined.length === 0 ? (o.quarantined.source === "not available" ? "The quarantine folder could not be read for this build, so its content is not known." : "None.") : (
          <>
            <p>Withdrawn extractions kept in <Mono>{o.quarantined.path}</Mono>. They are not counted as stage 4 and not linked from any text.</p>
            {quarantineOrigin(o.quarantined) && <p className="mt-1.5">{quarantineOrigin(o.quarantined)}</p>}
            {upstreamNotes.length > 0 && <p className="mt-1.5">Upstream note: {upstreamNotes.join("; ")}.</p>}
            <ul className="mt-2 space-y-1">{quarantined.map((x) => <li key={x.batch + x.file}><Mono>{x.file}</Mono> — {x.reason} · {s4Bytes(x.bytes)}</li>)}</ul>
          </>
        )}
      </Fold>
      <Fold title="Stage 4 files whose names do not follow the naming rule" term="unexpected names" count={unexpected.length} tone={unexpected.length ? "note" : "ok"}>
        {unexpected.length === 0 ? "None. Every file follows its folder's naming pattern."
          : <ul className="space-y-1.5">{unexpected.map((x) => <li key={x.folder + x.file}><Mono>{x.folder}/{x.file}</Mono> — {x.note} · {s4Bytes(x.bytes)}{x.stage3[0] && <> · <Link className="text-accent hover:underline" to={s4To.item(kindOf(s.report.stage4.folders[x.folder]?.collection ?? "lectures"), x.stage3[0])}>open the text&apos;s file page</Link></>}</li>)}</ul>}
      </Fold>
      <Fold title="Stage 4 files whose name and stated source id disagree" term="id disagreements" count={new Set(disagreements.map((x) => x.file)).size} tone={disagreements.length ? "note" : "ok"}>
        {disagreements.length === 0 ? "None. In every stage 4 file the source id written in the JSON agrees with the file name."
          : <ul className="space-y-1.5">{disagreements.map((x, i) => <li key={i}><Mono>{x.file}</Mono> states <Mono>{x.stated}</Mono> where <Mono>{x.expected}</Mono> is expected ({x.type.replace(/-/g, " ")}).</li>)}</ul>}
      </Fold>
      <Fold title="Two stage 3 files for one recording, sharing one set of stage 4 files" term="alias twins" count={aliases.length}>
        {aliases.length === 0 ? "None." : (
          <>
            <p>The same recording exists under two stage 3 ids with identical segments; both are linked to the one set of stage 4 files.</p>
            <ul className="scrollbar-thin mt-2 max-h-72 space-y-1 overflow-y-auto">
              {aliases.map((x) => <li key={x.alias}><Link className="break-all font-mono text-[0.8125rem] text-accent hover:underline" to={s4To.item(kindOf(x.collection), x.alias)}>{x.alias}</Link> shares the {nf(x.parts)} files of <Link className="break-all font-mono text-[0.8125rem] text-accent hover:underline" to={s4To.item(kindOf(x.collection), x.sameAs)}>{x.sameAs}</Link></li>)}
            </ul>
          </>
        )}
      </Fold>
      <Fold title="Stage 4 files that hold no concepts and no claims" term="empty files" count={empty} tone={empty ? "note" : "ok"}>
        <p>Files that exist but are empty: sources with nothing to extract, very short segments, stubs. They are counted as existing and are marked on their text.</p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {colls.filter((c) => c.empty > 0).map((c) => <FlagLink key={c.key} c={c} flag="empty" files={c.empty} />)}
        </p>
      </Fold>
      <Fold title="Stage 4 files in which standard sections are absent" term="lacking sections" count={irregular + unreadable.length} tone={irregular + unreadable.length ? "note" : "ok"}>
        <p>Files in which one or more of the sections every extraction normally has are absent (often cut short). They exist and are counted; the file page of the text says how many sections are absent.</p>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {colls.filter((c) => c.structureIssues > 0).map((c) => <FlagLink key={c.key} c={c} flag="irregular" files={c.structureIssues} />)}
        </p>
        {unreadable.length > 0 && <ul className="mt-2 space-y-1">{unreadable.map((x) => <li key={x.folder + x.file}><Mono>{x.folder}/{x.file}</Mono> could not be read: {x.error}</li>)}</ul>}
      </Fold>
    </div>
  );
}

/* ───────────────────────────── flags on the texts of one collection ───────────────────────────── */

function Flags({ scope, rows }: { scope: S4Collection; rows: S4Rows }) {
  const counts = useMemo(() => {
    const names = Object.keys(S4_FLAG) as S4FlagName[], n = Object.fromEntries(names.map((f) => [f, 0])) as Record<S4FlagName, number>;
    for (const fl of rows.cols.fl) if (fl) for (const f of names) if (fl & S4_FLAG[f]) n[f] += 1;
    return names.filter((f) => n[f] > 0).map((f) => [f, n[f]] as const);
  }, [rows]);
  if (!counts.length) return null;
  return (
    <section aria-labelledby="m-flags">
      <h3 id="m-flags" className="h-card">Flags on the stage 3 files of this collection</h3>
      <p className="mt-1 text-sm text-muted">Each link narrows the list above to the files that carry the flag.</p>
      <ul className="mt-3 divide-y divide-line rounded-xl border border-line text-sm">
        {counts.map(([f, n]) => (
          <li key={f} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-3 py-2 sm:px-4">
            <span className="min-w-0 text-muted"><span className="font-mono text-[0.8125rem] text-ink">{f}</span> — {S4_FLAG_LABEL[f]}</span>
            <Link to={`${s4To.collection(scope.key)}?fl=${f}#list`} className="whitespace-nowrap font-medium text-accent hover:underline">{nf(n)} — list them</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What the latest sync of the knowledge files did that a sync is not expected to do (index/changelog_stage4.json, newest
 *  first, written by scripts/changelog.py), as What's new shows it — review idea A6a-34. Nothing when the log is missing
 *  or that sync raised nothing. */
function SyncExceptions() {
  const log = useChangelogStage4();
  const latest = (log.data as GuardedEntry[] | null | undefined)?.[0];
  if (!latest?.unexpected?.length) return null;
  const day = utcDay(latest.syncedAt);
  return (
    <div className="mt-4 text-sm text-muted">
      <p>The latest sync of the knowledge files{day ? ` (${dateWords(day)}, source commit ` : " (source commit "}<Mono>{latest.commit.slice(0, 10)}</Mono>) reported:</p>
      <NeedsALook items={latest.unexpected} className="mt-2" />
    </div>
  );
}

/* ───────────────────────────── the section ───────────────────────────── */

function Body({ s, scope, rows }: { s: S4Summary; scope: S4Collection | null; rows?: S4Rows }) {
  const orphans = useStage4Orphans();
  const [sp, set] = useParams2();
  const navigate = useNavigate();
  const key: S4CollectionKey = scope?.key ?? (isS4Collection(sp.get("c") ?? undefined) ? (sp.get("c") as S4CollectionKey) : "verses");
  const coll = s.collections[key];
  const metric: Metric = isMetric(sp.get("m")) ? (sp.get("m") as Metric) : "coverage";
  const by = scope ? sp.get("mby") : sp.get("by");
  const activeBy = (coll.groups.find((g) => g.by === by) ?? coll.groups.find((g) => g.cell) ?? coll.groups[0])?.by ?? null;
  const switcher = !scope && (
    <Choice size="sm" aria-label="Collection of the map" value={key} onChange={(k) => set({ c: k === "verses" ? null : k, by: null })} options={s.order.map((k) => ({ value: k, label: COLL_SHORT[k] }))} />
  );
  return (
    <div className="space-y-8 border-t border-line p-4 sm:p-6">
      <Terms s={s} scope={scope} />
      <section aria-labelledby="m-exceptions">
        <h3 id="m-exceptions" className="h-card">What does not fit the one-file-to-one-file picture, listed in full</h3>
        <div className="mt-3">
          {orphans.data ? <Exceptions s={s} o={orphans.data} scope={scope} /> : orphans.isError ? <ErrorState error={orphans.error} title="The list of exceptions is not available." onRetry={() => orphans.refetch()} /> : <Loading label="Loading the exceptions…" className="py-8" />}
        </div>
        <SyncExceptions />
      </section>
      {scope && rows && <Flags scope={scope} rows={rows} />}
      <Folders s={s} scope={scope} />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <Contents s={s} scope={scope} />
        <Verdicts s={s} scope={scope} />
        <Timeline s={s} scope={scope} />
        <Versions s={s} scope={scope} />
      </div>
      <CoverageFigure coll={coll} by={activeBy} metric={metric} selected={null} lead={switcher || undefined}
        onSelect={(g, b) => { if (g) navigate(listHref(key, b, g, false)); }} onBy={(b) => set(scope ? { mby: b } : { by: b })} onMetric={(m) => set({ m: m === "coverage" ? null : m })}
        view={sp.get("view") === "table" ? "table" : "chart"} onView={(v) => set({ view: v === "table" ? "table" : null })} />
      <section aria-labelledby="m-rule">
        <h3 id="m-rule" className="h-card">How a stage 3 file is linked to its stage 4 file</h3>
        <div className="mt-3 text-sm text-muted">
          <p>File name rule: <Mono>{s.naming.pattern}</Mono>. The part ids are the ids the stage 3 JSON itself declares; each stage 4 file is opened and the source it names is compared with its file name.</p>
          <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-[8rem_minmax(0,1fr)]">
            {(scope ? [scope.key] : s.order).map((k) => <div key={k} className="contents"><dt className="font-medium text-ink">{COLL_SHORT[k]}</dt><dd>{s.naming.rules[k]}</dd></div>)}
          </dl>
          <p className="mt-3 text-xs text-faint">
            Source repository {s.source.repo} @ {s.source.commit.slice(0, 10)} · {s.source.path} · index generated {dateWords(s.generatedAt.slice(0, 10))} from {nf(s.report.stage3.files)} stage 3 and {nf(s.totals.stage4Files)} stage 4 files by <span className="font-mono">scripts/build_coverage.py</span>.
          </p>
          {!!s.source.notMirrored?.length && (
            <div className="mt-2 text-xs text-faint">
              <p>Left out of the mirrors (the source holds these folders; the sync records them and copies none of their files):</p>
              <ul className="mt-1 space-y-0.5">
                {s.source.notMirrored.map((x) => (
                  <li key={x.stage + x.folder}>
                    {x.stage === "stage3" ? "Stage 3" : "Stage 4"} <Mono>{x.folder}</Mono> — {plural(x.files, "file", "files")}{x.bytes != null && <> · {s4Bytes(x.bytes)}</>}{x.commit && <> · at {x.commit.slice(0, 10)}</>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

/** The closed section. It opens by itself for the address `#maintainers` and for older links that carry the map's state (c, m, view). */
export function Maintainers({ s, scope, rows, className }: { s: S4Summary; scope: S4Collection | null; rows?: S4Rows; className?: string }) {
  const loc = useLocation();
  const [sp] = useParams2();
  const wanted = loc.hash === "#maintainers" || sp.has("m") || sp.has("view") || (!scope && sp.has("c"));
  const [open, setOpen] = useState(wanted);
  useEffect(() => { if (wanted) setOpen(true); }, [wanted]);
  return (
    <section id="maintainers" aria-labelledby="maintainers-title" className={cn("scroll-mt-24", className)}>
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="card group/m min-w-0 overflow-hidden">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 outline-none hover:bg-[var(--hover)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6 [&::-webkit-details-marker]:hidden">
          <Wrench aria-hidden className="size-4 shrink-0 text-faint" />
          <span className="min-w-0 flex-1">
            <span id="maintainers-title" className="h-card block">Technical details</span>
            <span className="mt-0.5 block text-pretty text-sm text-muted">Files and folders, extractor versions, verdicts and the exceptions of the run, in the terms of the people who run the extraction, each term explained.</span>
          </span>
          <span className="shrink-0 text-xs text-faint group-open/m:hidden">Show</span><span className="hidden shrink-0 text-xs text-faint group-open/m:inline">Hide</span>
          <ChevronDown aria-hidden className="size-5 shrink-0 text-muted transition-transform group-open/m:rotate-180" />
        </summary>
        {open && <Body s={s} scope={scope} rows={rows} />}
      </details>
    </section>
  );
}
