/**
 * Embeddable pieces for other features' pages. Each one is self-contained (fetches its own small file, shares it through
 * the query cache) and renders a quiet placeholder — or nothing — while loading or when the coverage index is absent.
 *
 *   <Stage4Card kind="l" id={lectureId} />        the marker under every text: ONE quiet line (loads one small detail shard)
 *   <Stage4Dot kind="v" id={verseId} />           in lists (a small shard per chapter / month / year / book, fetched when the browser is idle)
 *   <Stage4Pair path="verses/BG/BG_2_13.json" />  beside a source file in the source browser
 *   <PipelineTeaser />                            home tile linking to /pipeline
 *
 * This file is part of the small chunk the reading pages load: keep it free of charts and tables.
 */
import { Link } from "react-router-dom";
import { ArrowRight, FileCheck2 } from "lucide-react";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { to } from "@/lib/refs";
import { KgNotice } from "@/features/kg/KgNotice";
import {
  s4Bytes, s4FromPath, s4Pct, s4To, useStage4For, useStage4Status, useStage4Summary,
  type S4Item, type S4Kind, type S4RowStatus, type S4Status,
} from "@/lib/stage4";
import { COLL_UNIT, CollectionBar, KIND_PART, KIND_UNIT, STATUS, StatusBadge, plural, waitingOf } from "./parts";

/* ───────────────────────────── dot ───────────────────────────── */

const DOT: Record<S4Status, string> = {
  complete: "bg-success border-success",
  partial: "border-warn bg-[linear-gradient(90deg,var(--warn)_50%,transparent_50%)]",
  missing: "border-danger bg-transparent",
  pending: "border-dashed border-faint bg-transparent",
  excluded: "border-dotted border-faint bg-transparent",
};
function dotTitle(kind: S4Kind, s: S4RowStatus): string {
  const [, many] = KIND_PART[kind];
  const base = STATUS[s.status].label;
  if (s.status === "excluded" || s.status === "pending" || s.status === "missing") return base;
  return s.expected > 1 ? `${base}: ${nf(s.found)} of ${nf(s.expected)} ${many}` : base;
}

/**
 * A 10 px status mark: filled = the knowledge file exists, half = some of its parts, hollow = not extracted yet, dotted = none planned.
 * Shape carries the state as well as colour, and the words are there for screen readers and on hover.
 * On its own it fetches the small detail shard of its item (shared with its neighbours in a list) once the browser is idle;
 * pass `status` (from useStage4Lookup, one rows file for a whole list) to skip that; pass `link` to make the dot open the file's page.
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
    ? <Link to={s4To.item(kind, id)} title={`${title} — open the file and its status`} className={cn(cls, "rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring")}>{body}</Link>
    : <span title={title} className={cls}>{body}</span>;
}

/* ───────────────────────────── the marker under every text ───────────────────────────── */

const NB = " ";   // keeps each "·" with the words before it when the line wraps

/** A talk, and a chapter in several chunks, have one knowledge file per part: the line then speaks of files, and counts parts. */
const manyFiles = (item: S4Item) => item.expected > 1;
/**
 * What the line adds after "extracted" (ruling 1: "Knowledge file: extracted · 21 concepts · File and status →").
 * One file: the concepts it holds — all of them, as the file has them (the study notes above show a selection).
 * Several files (a talk's segments, a chapter's parts): how many parts; concept counts summed over parts would count a
 * concept again in every part that names it.
 */
function markerDetail(kind: S4Kind, item: S4Item): string | null {
  const [one, many] = KIND_PART[kind];
  if (item.status === "partial") return `${nf(item.present)} of ${nf(item.expected)} ${many}`;
  if (item.status !== "complete") return null;
  if (manyFiles(item)) return plural(item.expected, one, many);
  if (item.empty >= item.present) return "the file is empty";
  return item.counts.concepts > 0 ? plural(item.counts.concepts, "concept", "concepts") : null;
}
const MARKER_WORDS: Record<S4Status, (kind: S4Kind) => string> = {
  complete: () => "extracted",
  partial: () => "partly extracted",
  missing: () => "not extracted yet",
  pending: () => "not extracted yet",
  excluded: (kind) => `not planned for this ${KIND_UNIT[kind]}`,
};

/**
 * The marker every reading page carries (ruling 1): does this text have its knowledge file, and the way to it.
 * One quiet line — a small status mark, plain words, one link to /stage4/:kind/:id. No box, no path.
 * Renders nothing when the coverage index does not know the id or cannot be read.
 */
export function Stage4Card({ kind, id, className }: { kind: S4Kind; id: string; className?: string }) {
  const { data: item, isLoading, isError } = useStage4For(kind, id);
  if (isError || item === null) return null;
  if (isLoading || !item) return <div aria-hidden className={cn("min-h-6", className)} />;
  const s = STATUS[item.status], detail = markerDetail(kind, item);
  const several = item.exists && manyFiles(item);
  return (
    <p data-s4-marker={item.status} className={cn("no-print min-w-0 text-pretty font-sans text-sm leading-6 text-muted", className)}>
      <s.Icon aria-hidden className={cn("mr-1.5 inline-block size-3.5 align-[-0.15em]", s.text)} />
      {several ? "Knowledge files" : "Knowledge file"}: {MARKER_WORDS[item.status](kind)}{detail && <>{NB}· {detail}</>}{NB}·{" "}
      <Link to={s4To.item(kind, id)} className="touch-target whitespace-nowrap rounded-sm font-medium text-accent underline-offset-4 hover:underline focus-visible:underline">
        {item.exists ? (several ? "Files and status" : "File and status") : "Status"}<ArrowRight aria-hidden className="ml-1 inline-block size-3.5 align-[-0.15em]" />
      </Link>
    </p>
  );
}

/* ───────────────────────────── pair (source browser) ───────────────────────────── */

/** For a source file of the mirror: the knowledge file(s) made from it, whether they exist, and the way to them. Renders nothing for other paths. */
export function Stage4Pair({ path, className }: { path: string; className?: string }) {
  const ref = s4FromPath(path);
  const { data: item, isLoading, isError } = useStage4For(ref?.kind, ref?.id);
  if (!ref || isError || item === null) return null;
  if (isLoading || !item) return <div aria-hidden className={cn("card h-[5.5rem] p-4", className)}><span className="skeleton block h-3.5 w-2/3" /><span className="skeleton mt-3 block h-3.5 w-1/2" /></div>;
  const first = item.files.find((f) => f.counted);
  const [, many] = KIND_PART[ref.kind];
  return (
    <section aria-label="This source file and the knowledge file made from it" className={cn("card min-w-0 p-4 text-sm", className)}>
      <dl className="grid grid-cols-1 items-baseline gap-x-3 gap-y-1 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-y-1.5">
        <dt className="label">Source file</dt>
        <dd className="min-w-0"><Link to={to.source(item.stage3)} className="touch-target break-all font-mono text-[0.8125rem] text-ink underline-offset-4 hover:text-accent hover:underline">{item.stage3}</Link></dd>
        <dt className="label max-sm:mt-2">Knowledge file</dt>
        <dd className="min-w-0">
          {first
            ? <span className="break-all font-mono text-[0.8125rem] text-ink">{first.repoPath}</span>
            : <span className="text-muted">{item.status === "excluded" ? `none is planned for this ${KIND_UNIT[ref.kind]}` : "not extracted yet"}</span>}
          {item.present > 1 && <span className="text-muted"> + {nf(item.present - 1)} more ({nf(item.present)} of {nf(item.expected)} {many})</span>}
        </dd>
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={item.status} />
        {item.exists && <span className="text-xs text-muted">{s4Bytes(item.bytes)}</span>}
        {item.exists && <KgNotice compact className="!px-2.5 !py-1" />}
        <Link to={s4To.item(ref.kind, ref.id)} className="ml-auto inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent hover:underline sm:min-h-0">{item.exists ? "File and status" : "Status"} <ArrowRight aria-hidden className="size-4" /></Link>
      </div>
    </section>
  );
}

/* ───────────────────────────── home teaser ───────────────────────────── */

const listWords = (parts: string[]) => (parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`);

/** Home tile: how much of the corpus the study notes cover — one calm line with the real figure, and the way to the coverage pages. */
export function PipelineTeaser({ className }: { className?: string }) {
  const { data: s, isError } = useStage4Summary();
  if (isError) return null;
  const colls = s ? s.order.map((k) => s.collections[k]) : [];
  const waiting = colls.filter((c) => waitingOf(c) > 0).sort((a, b) => waitingOf(b) - waitingOf(a)).map((c) => plural(waitingOf(c), ...COLL_UNIT[c.key]));
  const skipped = colls.filter((c) => c.excluded > 0).map((c) => plural(c.excluded, ...COLL_UNIT[c.key]));
  return (
    <section aria-label="Extraction coverage" className={cn("card flex min-w-0 flex-col p-5 sm:p-6", className)}>
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent"><FileCheck2 aria-hidden className="size-3.5" /> Extraction coverage</div>
      {!s ? (
        <div aria-hidden className="mt-3 space-y-3"><span className="skeleton block h-7 w-4/5" /><span className="skeleton block h-4 w-full" /><span className="skeleton block h-4 w-2/3" /><span className="skeleton mt-5 block h-3 w-full" /></div>
      ) : (
        <>
          <h2 className="mt-1 text-balance font-display text-2xl font-semibold text-ink">Study notes cover {s4Pct(s.totals.complete, s.totals.stage3Files)} of the source texts</h2>
          <p className="mt-2 text-pretty text-sm leading-relaxed text-muted">
            <span className="tabular-nums text-ink">{nf(s.totals.complete)}</span> of the <span className="tabular-nums text-ink">{nf(s.totals.stage3Files)}</span> texts have their knowledge file, from which the study notes are drawn.
            {waiting.length > 0 ? <> Still waiting: {listWords(waiting)}.</> : <> None is waiting.</>}
            {skipped.length > 0 && <> No file is planned for {listWords(skipped)}.</>}
          </p>
          <CollectionBar s={s} className="mt-5" />
          <div className="mt-auto pt-5 text-sm">
            <Link to={s4To.dashboard()} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-accent hover:underline sm:min-h-0">See what is covered, text by text <ArrowRight aria-hidden className="size-4" /></Link>
          </div>
        </>
      )}
    </section>
  );
}
