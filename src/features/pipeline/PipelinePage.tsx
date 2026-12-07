/**
 * /pipeline             — Extraction coverage: which texts have their knowledge file (the AI extraction made from them),
 *                          which are waiting, and where the waiting ones are.
 * /pipeline/:collection — the same for one collection, with the list of every text in it (#list).
 * Public words only: a text "has its knowledge file", is "waiting", or none is "planned". The terms of the people who run the
 * extraction (stage 3, stage 4, orphans, quarantine…) live in the closed "Technical details" section, each explained there.
 * Every number is read from public/index/stage4/summary.json (and the collection's rows file for the list).
 * Page state lives in the URL: st, q, fl, sort, by + g (the list) · c, m, mby, view (technical details).
 */
import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CORPUS_BASE, getJSON } from "@/lib/data";
import { CircleCheck, Files, Hourglass, CircleSlash, Workflow } from "lucide-react";
import { Button, Empty, ErrorState, Loading, Page, PageHeader, SectionTitle, Stat, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { kgTo } from "@/lib/kg";
import { to } from "@/lib/refs";
import { useChangelogStage4, utcDay } from "@/features/provenance/figures";
import { KgNotice } from "@/features/kg/KgNotice";
import { isS4Collection, s4Bytes, s4Pct, s4To, useStage4Rows, useStage4Summary, type S4Collection, type S4CollectionKey, type S4Summary } from "@/lib/stage4";
import { COLL_SHORT, COLL_UNIT, CollectionBar, CoverageMeter, SERIES, dateWords, plural, useParams2, waitingOf } from "./parts";
import { CompleteLines, GAP_SET, GapFigure } from "./Gaps";
import { ItemsTable } from "./ItemsTable";
import { Maintainers } from "./Maintainers";

const collsOf = (s: S4Summary, scope: S4Collection | null) => (scope ? [scope] : s.order.map((k) => s.collections[k]));
const total = (colls: S4Collection[], f: (c: S4Collection) => number) => colls.reduce((a, c) => a + f(c), 0);
/** "44 letters · 1,547 songs" */
const perCollection = (colls: S4Collection[], f: (c: S4Collection) => number) =>
  colls.filter((c) => f(c) > 0).map((c) => plural(f(c), ...COLL_UNIT[c.key])).join(" · ");
const hasGap = (c: S4Collection) => waitingOf(c) + c.partial > 0;

/* ───────────────────────────── headline ───────────────────────────── */

const TILE_COLS: Record<number, string> = { 1: "lg:grid-cols-3", 2: "lg:grid-cols-4", 3: "lg:grid-cols-5", 4: "lg:grid-cols-6" };

function Headline({ s, scope }: { s: S4Summary; scope: S4Collection | null }) {
  const colls = collsOf(s, scope);
  const files = total(colls, (c) => c.stage3Files), complete = total(colls, (c) => c.complete), partial = total(colls, (c) => c.partial);
  const excluded = total(colls, (c) => c.excluded), waiting = total(colls, waitingOf);
  const s4Files = total(colls, (c) => c.stage4Files), bytes = total(colls, (c) => c.stage4Bytes);
  const [one, many] = scope ? COLL_UNIT[scope.key] : ["text", "texts"];
  const orphans = total(colls, (c) => c.orphans);
  const perPart = scope
    ? (scope.parts.expected > scope.stage3Files ? `one per ${scope.part === "chunk" ? "part" : scope.part} · ` : "")
    : "one per verse, letter, talk segment and part of a book chapter · ";
  const tiles: ReactNode[] = [
    <Stat key="files" label="Knowledge files" value={nf(s4Files)} icon={<Files />}
      sub={s4Files ? <>{perPart}{orphans ? `${nf(orphans)} belong to no text · ` : "every file belongs to a text · "}{s4Bytes(bytes)} in all</> : "none extracted yet"} />,
    <Stat key="waiting" label="Waiting" value={nf(waiting)} icon={<Hourglass />} tone={waiting ? "warn" : "success"}
      sub={waiting ? (scope ? `${waiting === 1 ? one : many} without their knowledge file yet` : perCollection(colls, waitingOf)) : `every ${one} has its file`} />,
    ...(partial > 0 ? [<Stat key="partial" label="Partly extracted" value={nf(partial)} tone="warn" sub={scope ? `some of their ${scope.partPlural} have a file` : perCollection(colls, (c) => c.partial)} />] : []),
    ...(excluded > 0 ? [<Stat key="excluded" label="Not planned" value={nf(excluded)} icon={<CircleSlash />} sub={`${scope ? many : perCollection(colls, (c) => c.excluded)}: no knowledge file is planned`} />] : []),
  ];
  return (
    <section aria-label="Coverage in numbers" className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2", TILE_COLS[tiles.length])}>
      <div className="card p-5 sm:col-span-2">
        <div className="label">{scope ? `${COLL_SHORT[scope.key]} with their knowledge file` : "Texts with their knowledge file"}</div>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-sans text-5xl font-semibold tracking-tight text-ink">{s4Pct(complete, files)}</span>
          <span className="text-sm text-muted">{nf(complete)} of {plural(files, one, many)}</span>
        </div>
        {scope
          ? <CoverageMeter className="mt-4" complete={complete} partial={partial} waiting={waiting} excluded={excluded} color={SERIES[scope.key]}
            label={`${nf(complete)} of ${plural(files, one, many)} have their knowledge file${waiting ? `; ${nf(waiting)} waiting` : ""}${excluded ? `; ${nf(excluded)} not planned` : ""}`} />
          : <CollectionBar s={s} className="mt-4" />}
      </div>
      {tiles}
    </section>
  );
}

/**
 * One line from the change log of the knowledge files (index/changelog_stage4.json, newest first): when the latest sync
 * ran and what it brought — review idea A6a-35. Nothing when the log is missing or empty.
 */
function LastSync({ className }: { className?: string }) {
  const log = useChangelogStage4();
  const e = log.data?.[0];
  if (!e) return null;
  const day = utcDay(e.syncedAt), t = Date.parse(e.syncedAt);
  const hm = Number.isNaN(t) ? null : new Date(t).toISOString().slice(11, 16);
  const what = [e.added && `${plural(e.added, "file", "files")} added`, e.changed && `${plural(e.changed, "file", "files")} changed`, e.removed && `${plural(e.removed, "file", "files")} removed`].filter(Boolean) as string[];
  return (
    <p className={cn("text-sm text-muted", className)}>
      Latest sync of the knowledge files{day ? <>: {dateWords(day)}{hm ? `, ${hm} UTC` : ""}</> : null} — {what.length ? what.join(", ") : "no file changed"}; {plural(e.total, "file", "files")} in all.{" "}
      <Link to={to.whatsNew()} className="inline-flex min-h-11 items-center text-accent hover:underline sm:min-h-0">What’s new</Link>
    </p>
  );
}

/** The stage 3 record the sync writes (public/corpus/SOURCE.json): when the source was last looked at, and what is mirrored. */
interface SourceRecord { commit?: string; syncedAt?: string; head?: string; headDate?: string }
const SOURCE_URL = `${CORPUS_BASE.replace(/\/stage3\/?$/, "")}/SOURCE.json`;
const utcTime = (iso?: string): string | null => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? null : `${dateWords(new Date(t).toISOString().slice(0, 10))}, ${new Date(t).toISOString().slice(11, 16)} UTC`;
};

/** One sentence: when the source was last looked at, its head then, and the commit the texts are mirrored from (A6b-15). */
function SourceLook({ className }: { className?: string }) {
  const q = useQuery({ queryKey: ["corpus-source"], queryFn: async () => { try { return await getJSON<SourceRecord>(SOURCE_URL); } catch { return null; } }, staleTime: Infinity, retry: 0 });
  const r = q.data;
  const at = utcTime(r?.syncedAt);
  if (!r || !at || !r.commit) return null;
  const headDate = utcTime(r.headDate);
  return (
    <p className={cn("text-sm text-muted", className)}>
      Source looked at {at}{r.head ? <>: head <span className="font-mono">{r.head.slice(0, 9)}</span>{headDate ? ` (${headDate})` : ""}</> : null}; the texts are mirrored from <span className="font-mono">{r.commit.slice(0, 9)}</span>.
    </p>
  );
}

/* ───────────────────────────── scrolling to #list / #maintainers once the page has drawn ───────────────────────────── */

/** The router scrolls to a hash only if its element is already there; on a fresh visit the page draws later. */
function useHashScroll(ready: boolean) {
  const loc = useLocation();
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !loc.hash || done.current === loc.key) return;
    const el = document.getElementById(decodeURIComponent(loc.hash.slice(1)));
    if (!el) return;
    done.current = loc.key;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.requestAnimationFrame(() => el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" }));
  }, [ready, loc.key, loc.hash]);
}

/* ───────────────────────────── page ───────────────────────────── */

export default function PipelinePage() {
  const { collection } = useParams();
  const fixed = isS4Collection(collection) ? collection : null;
  const summary = useStage4Summary();
  const [sp, set] = useParams2();
  const s = summary.data;
  const key: S4CollectionKey = fixed ?? "verses";
  // the list's rows also tell the songs that are not planned from those that wait (drawn in the gap figure)
  const needRows = !!s && (fixed ? true : s.order.some((k) => s.collections[k].excluded > 0 && hasGap(s.collections[k])));
  const rowsKey: S4CollectionKey | undefined = fixed ?? (s ? s.order.find((k) => s.collections[k].excluded > 0 && hasGap(s.collections[k])) : undefined);
  const rows = useStage4Rows(needRows ? rowsKey : undefined);
  useHashScroll(!!s && (!needRows || !!rows.data || rows.isError));

  if (collection && !fixed) {
    return (
      <Page wide>
        <PageHeader crumbs={[{ label: "Extraction coverage", to: s4To.dashboard() }, { label: collection }]} title="Unknown collection" />
        <Empty icon={<Workflow />} title={collection} action={<Button to={s4To.dashboard()} variant="primary" className="max-sm:h-11">See every collection</Button>}>
          The collections are verses, lectures (talks), letters, prose (books) and songs.
        </Empty>
      </Page>
    );
  }
  if (summary.isError) {
    return (
      <Page wide>
        <PageHeader title="Extraction coverage" />
        <ErrorState error={summary.error} title="The coverage index could not be loaded." onRetry={() => summary.refetch()} />
      </Page>
    );
  }
  if (!s) return <Page wide><Loading variant="skeleton" label="Loading the coverage index…" /></Page>;

  const coll = s.collections[key], scope = fixed ? coll : null;
  const colls = collsOf(s, null);

  if (!scope) {
    const gaps = colls.filter(hasGap), complete = colls.filter((c) => !hasGap(c));
    const files = total(colls, (c) => c.stage3Files), done = total(colls, (c) => c.complete), waiting = total(colls, waitingOf);
    return (
      <Page wide>
        <PageHeader eyebrow="Knowledge layer" title="Extraction coverage"
          lede={<>Every text of the library is to have its knowledge file: its concepts, key points and questions (AI-extracted, pending review). {nf(done)} of the {nf(files)} texts have theirs{waiting ? <>; {nf(waiting)} are waiting</> : null}.</>}
          actions={<Button to={kgTo.review()} size="sm" className="max-sm:h-11">Review status</Button>} />
        <KgNotice className="mb-6" />
        <Headline s={s} scope={null} />
        <LastSync className="mt-4" />
        <SourceLook className="mt-1" />

        <section aria-labelledby="by-collection" className="mt-12">
          <SectionTitle id="by-collection" title="By collection"
            lede={gaps.length ? "The collections that are complete, then where the texts still waiting are. Every mark leads to the list of its texts." : "Every collection is complete."} />
          <CompleteLines colls={complete} />
          {gaps.length > 0 && (
            <div className="mt-6 grid grid-cols-1 gap-6">
              {gaps.map((c) => <GapFigure key={c.key} coll={c} rows={c.key === rowsKey ? rows.data : undefined} />)}
            </div>
          )}
        </section>

        <Maintainers s={s} scope={null} className="mt-12" />
      </Page>
    );
  }

  const [one, many] = COLL_UNIT[scope.key];
  const waiting = waitingOf(scope);
  const by = sp.get("by"), group = sp.get("g");
  const activeBy = (scope.groups.find((g) => g.by === by) ?? scope.groups.find((g) => g.by === GAP_SET[scope.key]) ?? scope.groups[0])?.by ?? null;
  return (
    <Page wide>
      <PageHeader crumbs={[{ label: "Extraction coverage", to: s4To.dashboard() }, { label: COLL_SHORT[scope.key] }]} eyebrow="Extraction coverage" title={COLL_SHORT[scope.key]}
        lede={scope.complete === 0
          ? <>None of the {plural(scope.stage3Files, one, many)} has its knowledge file yet{scope.excluded ? <>: {nf(waiting)} are waiting, and for {nf(scope.excluded)} none is planned</> : null}.</>
          : <>{nf(scope.complete)} of the {plural(scope.stage3Files, one, many)} have their knowledge file{waiting ? <>; {nf(waiting)} {waiting === 1 ? "is" : "are"} waiting</> : null}{scope.partial ? <>; {nf(scope.partial)} partly</> : null}{scope.excluded ? <>; for {nf(scope.excluded)} none is planned</> : null}.</>}
        actions={<Button to={s4To.dashboard()} size="sm" className="max-sm:h-11">All collections</Button>} />
      <KgNotice className="mb-6" />
      <Headline s={s} scope={scope} />

      {hasGap(scope)
        ? <GapFigure coll={scope} rows={rows.data} selected={activeBy === GAP_SET[scope.key] ? group : null} as="h2" className="mt-12" />
        : (
          <p className="card mt-6 flex items-center gap-3 p-4 text-sm text-muted">
            <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
            <span>All {plural(scope.stage3Files, one, many)} have their knowledge file{scope.parts.expected > scope.stage3Files ? <> ({plural(scope.parts.found, scope.part, scope.partPlural)}, one file each)</> : null}.</span>
          </p>
        )}

      <section id="list" aria-labelledby="list-title" className="mt-12 scroll-mt-24">
        <SectionTitle id="list-title" title={`Every ${one}`}
          lede={`Each row is one ${one}: its title opens its knowledge file and status, “Read” opens the ${one} itself.`} />
        <ItemsTable key={scope.key} coll={scope} by={activeBy} group={group} onClearGroup={() => set({ g: null })} />
      </section>

      <Maintainers s={s} scope={scope} rows={rows.data} className="mt-12" />
    </Page>
  );
}
