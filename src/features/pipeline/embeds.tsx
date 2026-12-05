/**
 * Embeddable stage 3 ↔ stage 4 pieces for other features' pages. Each one is self-contained (fetches its own small file,
 * shares it through the query cache) and renders a quiet placeholder — or nothing — while loading or when the index is absent.
 *
 *   <Stage4Card kind="l" id={lectureId} />        on an item page (loads one small detail shard)
 *   <Stage4Dot kind="v" id={verseId} />           in lists (a small shard per chapter / month / year / book, fetched when the browser is idle)
 *   <Stage4Pair path="verses/BG/BG_2_13.json" />  beside a stage 3 source file
 *   <PipelineTeaser />                            home tile linking to /pipeline
 */
import { Link } from "react-router-dom";
import { ArrowRight, Braces, Network, Workflow } from "lucide-react";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { to } from "@/lib/refs";
import { kgTo } from "@/lib/kg";
import {
  s4Bytes, s4FromPath, s4Pct, s4To, useStage4For, useStage4Status, useStage4Summary,
  type S4Item, type S4Kind, type S4RowStatus, type S4Status,
} from "@/lib/stage4";
import { COLL_SHORT, CoverageMeter, KIND_PART, STATUS, StatusBadge, kgKind, statusSentence } from "./parts";

const NOTICE = "AI-extracted, pending review";   // reads right both as a label and inside a sentence

/* ───────────────────────────── dot ───────────────────────────── */

const DOT: Record<S4Status, string> = {
  complete: "bg-success border-success",
  partial: "border-warn bg-[linear-gradient(90deg,var(--warn)_50%,transparent_50%)]",
  missing: "border-danger bg-transparent",
  pending: "border-dashed border-faint bg-transparent",
  excluded: "border-dotted border-faint bg-transparent",
};
function dotTitle(kind: S4Kind, s: S4RowStatus): string {
  const [one, many] = KIND_PART[kind];
  const base = STATUS[s.status].label;
  if (s.status === "excluded" || s.status === "pending") return base;
  return s.expected > 1 ? `${base}: ${s.found} of ${s.expected} ${s.expected === 1 ? one : many}` : base;
}

/**
 * A 10 px status mark: filled = the stage 4 file(s) exist, half = some of them, hollow = missing, dashed = not extracted yet.
 * Shape carries the state as well as colour, and the words are there for screen readers and on hover.
 * On its own it fetches the small detail shard of its item (shared with its neighbours in a list) once the browser is idle;
 * pass `status` (from useStage4Lookup, one rows file for a whole list) to skip that; pass `link` to make the dot open the stage 4 view.
 */
export function Stage4Dot({ kind, id, status, link, showLabel, className }: { kind: S4Kind; id: string; status?: S4RowStatus | null; link?: boolean; showLabel?: boolean; className?: string }) {
  const own = useStage4Status(kind, id, status === undefined);
  const s = status === undefined ? own : status;
  if (!s) return <span aria-hidden className={cn("inline-block size-2.5 shrink-0 rounded-full border border-transparent", className)} />;
  const title = dotTitle(kind, s);
  const body = (
    <>
      <span aria-hidden className={cn("inline-block size-2.5 shrink-0 rounded-full border", DOT[s.status])} />
      {showLabel ? <span className="text-xs text-muted">{STATUS[s.status].short}</span> : <span className="sr-only">{title}</span>}
    </>
  );
  const cls = cn("inline-flex shrink-0 items-center gap-1.5 align-middle", className);
  return link
    ? <Link to={s4To.item(kind, id)} title={`${title} — open the stage 4 view`} className={cn(cls, "rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring")}>{body}</Link>
    : <span title={title} className={cls}>{body}</span>;
}

/* ───────────────────────────── card ───────────────────────────── */

function filesLine(item: S4Item): string {
  if (!item.folder) return "No stage 4 folder exists for this collection yet";
  const first = item.files.find((f) => f.counted);
  if (!first) return `Expected at data/stage4/${item.folder}/${item.parts[0]?.file ?? ""}`;
  return item.present === 1 ? first.repoPath : `${first.repoPath} + ${nf(item.present - 1)} more`;
}

/** Compact "does the stage 4 file exist, and what is in it" card for a stage 3 item page. */
export function Stage4Card({ kind, id, className }: { kind: S4Kind; id: string; className?: string }) {
  const { data: item, isLoading, isError } = useStage4For(kind, id);
  if (isError || item === null) return null;
  if (isLoading || !item) {
    return (
      <div aria-hidden className={cn("card min-h-[9.5rem] p-4", className)}>
        <span className="skeleton block h-3 w-40" /><span className="skeleton mt-4 block h-4 w-3/4" /><span className="skeleton mt-2.5 block h-3.5 w-1/2" /><span className="skeleton mt-5 block h-8 w-56 rounded-full" />
      </div>
    );
  }
  const kg = kgKind(kind);
  return (
    <section aria-label="Stage 4 extraction of this text" className={cn("card min-w-0 p-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-faint"><Workflow aria-hidden className="size-3.5 text-accent" /> Stage 4 · knowledge-graph file</div>
        <StatusBadge status={item.status} />
      </div>
      <p className="mt-2.5 text-sm text-ink">{statusSentence(kind, item.status, item.present, item.expected)}{item.sameAs && <> Shared with <span className="break-all font-mono text-[0.8125rem]">{item.sameAs}</span> (same recording).</>}</p>
      {item.status === "partial" && <p className="mt-1 break-all text-sm text-warn">Missing: {item.missingParts.slice(0, 4).join(", ")}{item.missingParts.length > 4 ? ` and ${nf(item.missingParts.length - 4)} more` : ""}</p>}
      {item.exists && (
        <p className="mt-1 text-sm text-muted">
          {nf(item.counts.concepts)} concepts · {nf(item.counts.claims)} claims · {nf(item.counts.rels)} relationships · {s4Bytes(item.bytes)}
        </p>
      )}
      <p className="mt-1.5 truncate font-mono text-xs text-faint" title={filesLine(item)}>{filesLine(item)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Link to={s4To.item(kind, id)} className="btn btn-sm"><Braces aria-hidden className="size-3.5" /> {item.exists ? (item.present > 1 ? "Stage 4 files" : "Stage 4 file") : "Stage 4 status"}</Link>
        {kg && item.kgId && <Link to={kgTo.unit(kg, item.kgId)} className="btn btn-sm"><Network aria-hidden className="size-3.5" /> Knowledge view</Link>}
        {item.exists && <span className="text-xs text-faint">{NOTICE}</span>}
      </div>
    </section>
  );
}

/* ───────────────────────────── pair ───────────────────────────── */

/** For a stage 3 mirror path: the stage 4 file(s) made from it, whether they exist, and the way to them. Renders nothing for other paths. */
export function Stage4Pair({ path, className }: { path: string; className?: string }) {
  const ref = s4FromPath(path);
  const { data: item, isLoading, isError } = useStage4For(ref?.kind, ref?.id);
  if (!ref || isError || item === null) return null;
  if (isLoading || !item) return <div aria-hidden className={cn("card h-[5.5rem] p-4", className)}><span className="skeleton block h-3.5 w-2/3" /><span className="skeleton mt-3 block h-3.5 w-1/2" /></div>;
  const first = item.files.find((f) => f.counted);
  const [, many] = KIND_PART[ref.kind];
  return (
    <section aria-label="Stage 3 file and its stage 4 file" className={cn("card min-w-0 p-4 text-sm", className)}>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5">
        <dt className="text-xs font-semibold uppercase tracking-wide text-faint">Stage 3</dt>
        <dd className="min-w-0"><Link to={to.source(item.stage3)} className="break-all font-mono text-[0.8125rem] text-ink underline-offset-4 hover:text-accent hover:underline">{item.stage3}</Link></dd>
        <dt className="text-xs font-semibold uppercase tracking-wide text-faint">Stage 4</dt>
        <dd className="min-w-0">
          {item.folder
            ? <span className="break-all font-mono text-[0.8125rem] text-ink">{first ? first.repoPath : `data/stage4/${item.folder}/${item.parts[0]?.file ?? ""}`}</span>
            : <span className="text-muted">no stage 4 folder for this collection yet</span>}
          {item.present > 1 && <span className="text-muted"> + {nf(item.present - 1)} more ({nf(item.present)} of {nf(item.expected)} {many})</span>}
        </dd>
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={item.status} />
        {item.exists && <span className="text-xs text-muted">{s4Bytes(item.bytes)} · {NOTICE}</span>}
        <Link to={s4To.item(ref.kind, ref.id)} className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">{item.exists ? "Open stage 4" : "Stage 4 status"} <ArrowRight aria-hidden className="size-4" /></Link>
      </div>
    </section>
  );
}

/* ───────────────────────────── home teaser ───────────────────────────── */

/** Home tile: how much of the corpus has its stage 4 extraction, per collection, with the way into the dashboard. */
export function PipelineTeaser({ className }: { className?: string }) {
  const { data: s, isError } = useStage4Summary();
  if (isError) return null;
  return (
    <section aria-labelledby="pipeline-teaser-title" className={cn("card min-w-0 p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent"><Workflow aria-hidden className="size-3.5" /> Pipeline</div>
          <h2 id="pipeline-teaser-title" className="mt-1 font-display text-2xl font-semibold text-ink">Stage 3 → stage 4 coverage</h2>
        </div>
        <Link to={s4To.dashboard()} className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">Open the dashboard <ArrowRight aria-hidden className="size-4" /></Link>
      </div>
      {!s ? (
        <div aria-hidden className="mt-5 space-y-3"><span className="skeleton block h-9 w-44" />{[0, 1, 2, 3, 4].map((i) => <span key={i} className="skeleton block h-4 w-full" />)}</div>
      ) : (
        <>
          <p className="mt-4 text-sm text-muted">
            <span className="mr-2 font-sans text-4xl font-semibold tracking-tight text-ink">{s4Pct(s.totals.complete, s.totals.stage3Files)}</span>
            of {nf(s.totals.stage3Files)} source files have their knowledge-graph extraction — {nf(s.totals.stage4Files)} stage 4 files, {s4Bytes(s.totals.stage4Bytes)}.
          </p>
          <ul className="mt-4 space-y-2.5">
            {s.order.map((key) => {
              const c = s.collections[key];
              const pending = !c.folder;
              return (
                <li key={key}>
                  <Link to={s4To.collection(key)} title={c.label} className="group grid grid-cols-[4.25rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="font-medium text-ink group-hover:text-accent">{COLL_SHORT[key]}</span>
                    <CoverageMeter complete={c.complete} partial={c.partial} none={c.none} pending={pending} label={`${c.label}: ${nf(c.complete)} of ${nf(c.stage3Files)} files have stage 4`} />
                    <span className="text-right text-xs text-muted">{pending ? STATUS.pending.label.toLowerCase() : s4Pct(c.complete, c.stage3Files)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-faint">Stage 4 is {NOTICE}. {s.totals.orphans === 0 ? "No stage 4 file is without its stage 3 source." : `${nf(s.totals.orphans)} stage 4 files have no stage 3 source.`}</p>
        </>
      )}
    </section>
  );
}
