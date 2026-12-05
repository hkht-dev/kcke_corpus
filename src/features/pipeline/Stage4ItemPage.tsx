/** /stage4/:kind/:id — one stage 3 file beside the stage 4 file(s) made from it: paths, existence, per-part detail, statistics, raw JSON. */
import { Link, useParams } from "react-router-dom";
import { ArrowRight, BookOpen, Braces, FileText, Network, Workflow } from "lucide-react";
import { Button, Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { to } from "@/lib/refs";
import { kgTo } from "@/lib/kg";
import { KgNotice } from "@/features/kg/KgNotice";
import {
  S4_COLLECTION, S4_COUNT_KEYS, S4_COUNT_LABELS, S4_MAIN_KEYS, S4_VERDICT_LABEL, isS4Kind, s4Bytes, s4To, useStage4For, useStage4Summary,
  type S4Item, type S4Kind, type S4Part,
} from "@/lib/stage4";
import { KIND_LABEL, KIND_PART, STATUS, StatusBadge, dateWords, itemTitle, kgKind, stage3Route, statusSentence } from "./parts";
import { RawJson } from "./RawJson";

const PLAN_LABEL: Record<string, string> = {
  EXTRACT: "to be extracted", LINK_ONLY: "link only (not to be extracted)", CONTENT_DUPLICATE: "duplicate of another song (not to be extracted)", NOT_EXTRACTED: "not to be extracted",
};
const PART_STATE_WORDS: Record<S4Part["state"], string> = { present: "exists", empty: "exists, but empty", unreadable: "exists, but unreadable", missing: "missing" };

function describe(kind: S4Kind, item: S4Item): string {
  const when = item.date ? ` · ${dateWords(item.date)}` : "";
  if (kind === "v") return `Verse file ${item.id}`;
  if (kind === "l") return `${item.title ?? "Talk"}${when}`;
  if (kind === "t") return `Letter to ${item.title ?? "an unnamed recipient"}${when}`;
  if (kind === "b") return `${item.title ?? "Chapter"}${item.split ? ` — part ${item.split[0]} of ${item.split[1]}` : ""}`;
  return item.title ?? "Song";
}

function PathLine({ label, path }: { label: string; path: string }) {
  return (
    <div className="min-w-0">
      <div className="text-xs font-semibold uppercase tracking-wide text-faint">{label}</div>
      <div className="mt-0.5 break-all font-mono text-[0.8125rem] leading-5 text-ink">{path}</div>
    </div>
  );
}

function PartRow({ kind, part, single }: { kind: S4Kind; part: S4Part; single: boolean }) {
  const st = part.exists ? (part.state === "present" ? "complete" : "partial") : part.folder ? "missing" : "pending";
  const S = STATUS[st];
  const c = part.counts;
  return (
    <li className="min-w-0 border-t border-line px-4 py-3 first:border-t-0 sm:px-5">
      <div className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-1">
        <span className={cn("mt-0.5 inline-flex shrink-0", S.text)}><S.Icon aria-hidden className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            {!single && <span className="text-xs font-medium text-faint">{KIND_PART[kind][0]} {part.n}</span>}
            <span className="break-all font-mono text-[0.8125rem] text-ink">{part.id}</span>
            <span className={cn("text-xs font-semibold", S.text)}>{PART_STATE_WORDS[part.state]}</span>
          </div>
          {part.exists && c ? (
            <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">
              {nf(c.concepts)} concepts · {nf(c.claims)} claims · {nf(c.rels)} relationships · {nf(c.cites)} citations · {nf(c.chunks)} chunks · {s4Bytes(part.bytes)}
              {part.words > 0 && <> · from {nf(part.words)} words</>}
              {part.verdict && <> · {S4_VERDICT_LABEL[part.verdict] ?? part.verdict}</>}
              {part.date && <> · {dateWords(part.date)}</>}
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">
              {part.repoPath ? <>No stage 4 file. It would be <span className="break-all font-mono text-[0.8125rem]">{part.repoPath}</span>.</> : "No stage 4 folder exists for this collection yet."}
              {part.words > 0 && <> The stage 3 {KIND_PART[kind][0]} has {nf(part.words)} words.</>}
              {part.quarantined && <> An earlier extraction of it was withdrawn and sits in the upstream quarantine.</>}
            </p>
          )}
          {part.exists && part.state === "empty" && <p className="mt-1 text-xs text-warn">The file holds no concepts and no claims{part.verdict === "NON_EXTRACTABLE_SOURCE" ? ": the extractor judged the source not extractable" : ""}.</p>}
          {part.exists && part.lack > 0 && <p className="mt-1 text-xs text-warn">{part.lack} of the standard sections {part.lack === 1 ? "is" : "are"} absent from this file.</p>}
          {part.exists && part.file && part.folder && part.repoPath && part.url && (
            <div className="mt-2">
              <div className="mb-1.5 break-all font-mono text-xs text-faint">{part.repoPath}</div>
              <RawJson file={{ part: part.id, n: part.n, name: part.file, folder: part.folder, repoPath: part.repoPath, url: part.url, bytes: part.bytes, counted: true }} />
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function ItemView({ kind, id }: { kind: S4Kind; id: string }) {
  const { data: item, isLoading, isError, error, refetch } = useStage4For(kind, id);
  const summary = useStage4Summary().data;
  const collection = S4_COLLECTION[kind];
  const coll = summary?.collections[collection];
  const crumbs = [{ label: "Pipeline", to: s4To.dashboard() }, { label: coll?.label ?? collection, to: s4To.collection(collection) }, { label: id }];

  if (isLoading || item === undefined) {
    if (isError) {
      return (
        <Page>
          <PageHeader crumbs={crumbs} eyebrow="Stage 3 ↔ stage 4" title="Stage 4 status unavailable" />
          <ErrorState error={error} title="The coverage index for this item could not be loaded." onRetry={() => refetch()} />
          <p className="mt-4 text-sm text-muted">If the id is mistyped there is no such file: <Link className="text-accent hover:underline" to={s4To.collection(collection)}>browse {coll?.label ?? collection}</Link>.</p>
        </Page>
      );
    }
    return <Page><Loading variant="skeleton" label="Loading the stage 4 status…" /></Page>;
  }
  if (item === null) {
    return (
      <Page>
        <PageHeader crumbs={crumbs} eyebrow="Stage 3 ↔ stage 4" title="No stage 3 file with this id" />
        <Empty icon={<FileText />} title={id} action={<Button to={s4To.collection(collection)} variant="primary">Browse {coll?.label ?? collection}</Button>}>
          The coverage index lists every stage 3 file; this id is not among the {KIND_LABEL[kind].toLowerCase()} files.
        </Empty>
      </Page>
    );
  }

  const title = itemTitle(kind, id, null);
  const route3 = stage3Route(kind, id, item.book);
  const kg = kgKind(kind);
  const [one, many] = KIND_PART[kind];
  const single = item.expected <= 1;
  const stats = S4_MAIN_KEYS.map((k) => [k, item.counts[k]] as const);
  const more = S4_COUNT_KEYS.filter((k) => !(S4_MAIN_KEYS as string[]).includes(k)).map((k) => [k, item.counts[k]] as const);
  const verdictWords = Object.entries(item.verdicts).map(([v, n]) => `${S4_VERDICT_LABEL[v] ?? v}${item.present > 1 ? ` × ${n}` : ""}`).join(", ");

  return (
    <Page>
      <PageHeader
        crumbs={crumbs}
        eyebrow={`Stage 3 ↔ stage 4 · ${KIND_LABEL[kind]}`}
        title={<><span className="mb-1 block font-sans text-sm font-medium tracking-normal text-muted sm:text-base">Stage 4 files of{" "}</span><span className="break-words [overflow-wrap:anywhere]">{title}</span></>}
        lede={describe(kind, item)}
      />
      <KgNotice className="mb-6" />

      {/* the pair */}
      <section aria-label="The stage 3 file and its stage 4 counterpart" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card min-w-0 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><BookOpen aria-hidden className="size-4 shrink-0 text-accent" /> Stage 3 · source text</h2>
            <StatusBadge status="complete">File exists</StatusBadge>
          </div>
          <div className="mt-3 space-y-3">
            <PathLine label="Mirror path" path={`public/corpus/stage3/${item.stage3}`} />
            <p className="text-sm text-muted">
              {single ? `One ${one}` : `${nf(item.expected)} ${many}`}{item.words > 0 && <> · {nf(item.words)} words</>}
              {item.lectureFolder && <> · folder {item.lectureFolder}</>}
              {item.plan && <> · upstream plan: {PLAN_LABEL[item.plan] ?? item.plan.toLowerCase()}</>}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {route3 && <Button to={route3} variant="primary" icon={<BookOpen />}>Open the stage 3 page</Button>}
            <Button to={to.source(item.stage3)} icon={<Braces />}>View source JSON</Button>
          </div>
        </div>

        <div className="card min-w-0 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><Workflow aria-hidden className="size-4 shrink-0 text-accent" /> Stage 4 · knowledge-graph extraction</h2>
            <StatusBadge status={item.status} />
          </div>
          <div className="mt-3 space-y-3">
            <PathLine label={item.present === 1 ? "Repository path" : "Repository folder"}
              path={!item.folder ? "none — no stage 4 folder for songs yet" : item.present === 1 ? item.files[0].repoPath : `data/stage4/${item.folder}/`} />
            <p className="text-sm text-ink">{statusSentence(kind, item.status, item.present, item.expected)}</p>
            {item.exists && item.empty === item.present && <p className="text-sm text-warn">{item.present === 1 ? "The file is" : "All of them are"} empty: no concepts and no claims were extracted.</p>}
            {item.exists && (
              <p className="text-sm text-muted [overflow-wrap:anywhere]">
                {nf(item.present)} {item.present === 1 ? "file" : "files"} · {s4Bytes(item.bytes)}
                {verdictWords && <> · {verdictWords}</>}
                {item.versions.length > 0 && <> · {item.versions.join(", ")}</>}
                {item.models.length > 0 && <> · {item.models.join(", ")}</>}
                {item.firstDate && <> · {kind === "v" ? "validated" : "extracted"} {dateWords(item.firstDate)}{item.lastDate && item.lastDate !== item.firstDate ? ` – ${dateWords(item.lastDate)}` : ""}</>}
              </p>
            )}
            {item.sameAs && (
              <p className="text-sm text-muted">
                This stage 3 file is an alias twin of <Link to={s4To.item(kind, item.sameAs)} className="break-all font-mono text-[0.8125rem] text-accent hover:underline">{item.sameAs}</Link> (the same recording under a second id): the two share these stage 4 files.
              </p>
            )}
            {item.duplicateOf && <p className="text-sm text-muted">Upstream marks this song as a duplicate of <Link to={s4To.item("s", item.duplicateOf)} className="break-all font-mono text-[0.8125rem] text-accent hover:underline">{item.duplicateOf}</Link>.</p>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {kg && item.kgId
              ? <Button to={kgTo.unit(kg, item.kgId)} variant="primary" icon={<Network />}>Open knowledge view</Button>
              : <span className="text-sm text-faint">{kind === "s" ? "No knowledge view: songs are not extracted yet." : "No knowledge view: nothing has been extracted from this file."}</span>}
          </div>
        </div>
      </section>

      {/* summary statistics */}
      {item.exists && (
        <section aria-labelledby="s4-stats" className="mt-8">
          <h2 id="s4-stats" className="font-display text-2xl font-semibold text-ink">What the stage 4 {item.present === 1 ? "file contains" : "files contain"}</h2>
          <p className="mt-1 text-sm text-muted">Counts of the records in the raw {item.present === 1 ? "file" : `${nf(item.present)} files`} — machine-extracted and pending review; they are not quotations.</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {stats.map(([k, n]) => (
              <div key={k} className="card px-4 py-3">
                <dt className="text-xs text-muted">{summary?.countLabels[k] ?? S4_COUNT_LABELS[k]}</dt>
                <dd className="mt-0.5 font-sans text-2xl font-semibold tracking-tight text-ink">{nf(n)}</dd>
              </div>
            ))}
          </dl>
          <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
            {more.map(([k, n]) => <div key={k} className="inline-flex gap-1.5"><dt>{summary?.countLabels[k] ?? S4_COUNT_LABELS[k]}</dt><dd className="font-medium text-ink">{nf(n)}</dd></div>)}
          </dl>
        </section>
      )}

      {/* parts */}
      <section aria-labelledby="s4-parts" className="mt-8">
        <h2 id="s4-parts" className="font-display text-2xl font-semibold text-ink">{single ? "The stage 4 file" : `Stage 4 files, ${one} by ${one}`}</h2>
        <p className="mt-1 text-sm text-muted">
          {single
            ? "One stage 4 file is expected for this stage 3 file."
            : `Each ${one} of the stage 3 file is extracted into its own stage 4 file: ${nf(item.present)} of ${nf(item.expected)} exist.`}
          {item.empty > 0 && <> {nf(item.empty)} {item.empty === 1 ? "is" : "are"} empty.</>}
        </p>
        {item.expected === 0 ? (
          <div className="card mt-4 p-5 text-sm text-muted">The stage 3 file has no {many} to extract{item.plan ? ` (upstream plan: ${PLAN_LABEL[item.plan] ?? item.plan.toLowerCase()})` : ""}, so no stage 4 file is expected.</div>
        ) : (
          <ol className="card mt-4 min-w-0 overflow-hidden">{item.parts.map((p) => <PartRow key={p.id + p.n} kind={kind} part={p} single={single} />)}</ol>
        )}
      </section>

      {/* files tied to the item but not counted */}
      {item.files.some((f) => !f.counted) && (
        <section aria-labelledby="s4-extra" className="mt-8">
          <h2 id="s4-extra" className="font-display text-2xl font-semibold text-ink">Other stage 4 files for this item</h2>
          <p className="mt-1 text-sm text-muted">Kept in the same folder but not counted as the extraction.</p>
          <ul className="card mt-4 min-w-0 overflow-hidden">
            {item.files.filter((f) => !f.counted).map((f) => (
              <li key={f.name} className="border-t border-line px-4 py-3 first:border-t-0 sm:px-5">
                <div className="break-all font-mono text-[0.8125rem] text-ink">{f.repoPath}</div>
                <p className="mt-1 text-sm text-muted">{f.note} · {s4Bytes(f.bytes)}</p>
                <RawJson file={f} className="mt-2" />
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-faint">
        <span>
          {summary ? <>Source repository {summary.source.repo} @ {summary.source.commit.slice(0, 10)} · coverage index of {dateWords(summary.generatedAt.slice(0, 10))}</> : "Coverage index"}
        </span>
        <Link to={s4To.collection(collection)} className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">All {coll?.label ?? collection} <ArrowRight aria-hidden className="size-4" /></Link>
      </footer>
    </Page>
  );
}

export default function Stage4ItemPage() {
  const p = useParams();
  const id = p.id ?? "";
  if (!isS4Kind(p.kind) || !id) {
    return (
      <Page>
        <PageHeader eyebrow="Stage 3 ↔ stage 4" title="Unknown item" />
        <Empty icon={<FileText />} title="This address does not name a stage 3 file" action={<Button to={s4To.dashboard()} variant="primary">Open the pipeline dashboard</Button>}>
          Use /stage4/v, l, t, b or s followed by the id of a verse, lecture, letter, book chapter or song.
        </Empty>
      </Page>
    );
  }
  return <ItemView key={`${p.kind}/${id}`} kind={p.kind} id={id} />;
}
