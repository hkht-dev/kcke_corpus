/**
 * /stage4/:kind/:id — "File and status": one text beside the knowledge file(s) made from it. Reached from the marker under
 * every text. Plain words first (the text, its knowledge file, what the file holds, each file with its raw JSON); the file
 * paths are here, and only here, for those who want them.
 */
import { Link, useParams } from "react-router-dom";
import { ArrowRight, BookOpen, Braces, FileText, Sparkles } from "lucide-react";
import { Button, Empty, ErrorState, Loading, Page, PageHeader, Stat, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { to, verseLabel } from "@/lib/refs";
import { kgTo } from "@/lib/kg";
import { KgNotice } from "@/features/kg/KgNotice";
import { bareTitle } from "@/features/reader/proseText";
import { usePageTitle } from "@/features/shell/title";
import {
  S4_COLLECTION, S4_COUNT_KEYS, S4_COUNT_LABELS, S4_MAIN_KEYS, S4_VERDICT_LABEL, isS4Kind, s4Bytes, s4To, useStage4For, useStage4Summary,
  type S4CountKey, type S4Item, type S4Kind, type S4Part,
} from "@/lib/stage4";
import { COLL_SHORT, KIND_LABEL, KIND_PART, KIND_UNIT, STATUS, StatusBadge, dateWords, kgKind, plural, stage3Route, statusSentence } from "./parts";
import { RawJson } from "./RawJson";

const PLAN_LABEL: Record<string, string> = {
  EXTRACT: "to be extracted", LINK_ONLY: "link only, not to be extracted", CONTENT_DUPLICATE: "a duplicate of another song, not to be extracted", NOT_EXTRACTED: "not to be extracted",
};
const PART_STATE_WORDS: Record<S4Part["state"], string> = { present: "extracted", empty: "extracted, but empty", unreadable: "extracted, but unreadable", missing: "not extracted yet" };
/** The record kinds under the site's own names (Views answered, Processes, Key points). */
const MAIN_LABEL: Partial<Record<S4CountKey, string>> = {
  chunks: "Chunks", concepts: "Concepts", claims: "Key points", rels: "Relationships", cites: "Scripture citations", questions: "Questions",
  analogies: "Analogies", refuted: "Views answered", instructions: "Instructions", stories: "Stories & events", chains: "Processes", terms: "Sanskrit terms",
};

/** The text as its own reading page names it: a verse with its range ("SB 5.16.13–14"), a chapter without the number some
 *  files put in front of its title, a front-matter piece by its section ("Foreword"; the index carries it as the title). */
function textTitle(kind: S4Kind, item: S4Item): string {
  if (kind === "v") return `${verseLabel(item.id)}${item.end ? `–${item.end}` : ""}`;
  if (kind === "t") return item.title ? `To ${item.title}` : "Letter";
  if (kind === "b") return (item.title && bareTitle(item.title)) || item.id;
  return item.title ?? item.id;
}
/** The record kinds the study notes show: a text whose files hold none of them would open an empty notes page (A6a-21). */
const NOTES_KEYS: S4CountKey[] = ["chunks", "concepts", "claims", "cites", "questions", "analogies", "refuted", "instructions", "stories", "chains"];
const hasNotes = (item: S4Item) => NOTES_KEYS.some((k) => item.counts[k] > 0);
function noNotes(kind: S4Kind, item: S4Item, unit: string): string {
  if (item.status === "excluded") return `No study notes: none are planned for this ${unit}.`;
  if (kind === "s") return "No study notes: songs have not been extracted yet.";
  if (item.exists) return `No study notes: ${item.present === 1 ? "its knowledge file holds" : "its knowledge files hold"} no concepts, key points or other records to show.`;
  return `No study notes: nothing has been extracted from this ${unit} yet.`;
}
function describe(kind: S4Kind, item: S4Item): string {
  const when = item.date ? ` · ${dateWords(item.date)}` : "";
  if (kind === "v") return "Verse";
  if (kind === "l") return `Talk${when}`;
  if (kind === "t") return `Letter${when}`;
  if (kind === "b") return `Book chapter${item.split ? ` · part ${item.split[0]} of ${item.split[1]}` : ""}`;
  return "Song";
}

function PathLine({ label, path }: { label: string; path: string }) {
  return (
    <div className="min-w-0">
      <div className="label">{label}</div>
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
            {!single && <span className="text-xs font-medium text-muted">{KIND_PART[kind][0]} {part.n}</span>}
            <span className="break-all font-mono text-[0.8125rem] text-ink">{part.id}</span>
            <span className={cn("text-xs font-semibold", S.text)}>{PART_STATE_WORDS[part.state]}</span>
          </div>
          {part.exists && c ? (
            <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">
              {plural(c.concepts, "concept", "concepts")} · {plural(c.claims, "key point", "key points")} · {plural(c.rels, "relationship", "relationships")} · {plural(c.cites, "citation", "citations")} · {plural(c.chunks, "chunk", "chunks")} · {s4Bytes(part.bytes)}
              {part.words > 0 && <> · from {nf(part.words)} words</>}
              {part.verdict && <> · {S4_VERDICT_LABEL[part.verdict] ?? part.verdict}</>}
              {part.date && <> · {dateWords(part.date)}</>}
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">
              {part.repoPath ? <>Its file will be <span className="break-all font-mono text-[0.8125rem]">{part.repoPath}</span>.</> : "No knowledge files have been made for this collection yet."}
              {part.words > 0 && <> The {KIND_PART[kind][0]} has {nf(part.words)} words.</>}
              {part.quarantined && <> An earlier extraction of it was withdrawn upstream.</>}
            </p>
          )}
          {part.exists && part.state === "empty" && <p className="mt-1 text-sm text-warn">The file holds no concepts and no key points{part.verdict === "NON_EXTRACTABLE_SOURCE" ? ": the extractor judged that there was nothing to extract" : ""}.</p>}
          {part.exists && part.lack > 0 && <p className="mt-1 text-sm text-warn">{part.lack} of the usual sections {part.lack === 1 ? "is" : "are"} absent from this file.</p>}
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
  // the tab names the text as its reading page does, with the date of a talk or a letter (440 talks are called "Room Conversation")
  usePageTitle(item ? textTitle(kind, item) : id, item?.date && (kind === "l" || kind === "t") ? dateWords(item.date) : null, "Extraction coverage");
  const collection = S4_COLLECTION[kind];
  const name = COLL_SHORT[collection];
  const crumbs = (last: string) => [{ label: "Extraction coverage", to: s4To.dashboard() }, { label: name, to: s4To.collection(collection) }, { label: last }];

  // an id whose shard does not exist (a mistyped book code, year or month) is simply not a text of the library
  const notFound = isError && /^404\b/.test(String((error as Error | null)?.message ?? ""));
  if (!notFound && (isLoading || item === undefined)) {
    if (isError) {
      return (
        <Page wide>
          <PageHeader crumbs={crumbs(id)} title="Status unavailable" />
          <ErrorState error={error} title="The coverage index for this text could not be loaded." onRetry={() => refetch()} />
          <p className="mt-4 text-sm text-muted">If the id is mistyped there is no such text: <Link className="text-accent hover:underline" to={s4To.collection(collection)}>see every {KIND_UNIT[kind]}</Link>.</p>
        </Page>
      );
    }
    return <Page wide><Loading variant="skeleton" label="Loading the status…" /></Page>;
  }
  if (notFound || !item) {
    return (
      <Page wide>
        <PageHeader crumbs={crumbs(id)} title={`No ${KIND_UNIT[kind]} with this id`} />
        <Empty icon={<FileText />} title={id} action={<Button to={s4To.collection(collection)} variant="primary" className="max-sm:h-11">See every {KIND_UNIT[kind]}</Button>}>
          The coverage index lists every text of the library; this id is not among the {name.toLowerCase()}.
        </Empty>
      </Page>
    );
  }

  const title = textTitle(kind, item);
  const route3 = stage3Route(kind, id, item.book);
  const kg = kgKind(kind);
  const [one, many] = KIND_PART[kind];
  const unit = KIND_UNIT[kind];
  const single = item.expected <= 1;
  const files = item.present === 1 ? "file" : "files";
  const stats = S4_MAIN_KEYS.map((k) => [k, item.counts[k]] as const);
  const more = S4_COUNT_KEYS.filter((k) => !(S4_MAIN_KEYS as string[]).includes(k)).map((k) => [k, item.counts[k]] as const);
  const verdictWords = Object.entries(item.verdicts).map(([v, n]) => `${S4_VERDICT_LABEL[v] ?? v}${item.present > 1 ? ` × ${n}` : ""}`).join(", ");

  return (
    <Page wide>
      <PageHeader crumbs={crumbs(title)} eyebrow={`Knowledge file · ${KIND_LABEL[kind]}`}
        title={<span className="break-words [overflow-wrap:anywhere]">{title}</span>}
        lede={<>{describe(kind, item)} · <span className="font-mono text-base">{id}</span>{id.endsWith(".") ? "" : "."} {statusSentence(kind, item.status, item.present, item.expected)}</>}
        actions={route3 ? <Button to={route3} variant="primary" icon={<BookOpen />} className="max-sm:h-11">Read the {unit}</Button> : undefined} />
      <KgNotice className="mb-6" />

      {/* the text and its knowledge file */}
      <section aria-label={`The ${unit} and its knowledge file`} className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card min-w-0 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="h-card flex items-center gap-2"><BookOpen aria-hidden className="size-4 shrink-0 text-accent" />The {unit}</h2>
          </div>
          <div className="mt-3 space-y-3">
            <PathLine label="Source file" path={`corpus/stage3/${item.stage3}`} />
            <p className="text-sm text-muted">
              {single ? `One ${one}` : plural(item.expected, one, many)}{item.words > 0 && <> · {nf(item.words)} words</>}
              {item.lectureFolder && <> · folder {item.lectureFolder}</>}
              {item.plan && <> · upstream plan: {PLAN_LABEL[item.plan] ?? item.plan.toLowerCase()}</>}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button to={to.source(item.stage3)} icon={<Braces />} size="sm" className="max-sm:h-11">Source file (JSON)</Button>
          </div>
        </div>

        <div className="card min-w-0 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="h-card flex items-center gap-2"><Sparkles aria-hidden className="size-4 shrink-0 text-accent" />Its knowledge {single ? "file" : "files"}</h2>
            <StatusBadge status={item.status} />
          </div>
          <div className="mt-3 space-y-3">
            <PathLine label={!item.folder ? "Folder" : item.present === 1 ? "File" : "Folder"}
              path={!item.folder ? (item.status === "excluded" ? `none: no knowledge file is planned for this ${unit}` : "none yet: no knowledge files have been made for this collection") : item.present === 1 ? item.files[0].repoPath : `data/stage4/${item.folder}/`} />
            {item.exists && item.empty === item.present && <p className="text-sm text-warn">{item.present === 1 ? "The file is" : "All of them are"} empty: no concepts and no key points were extracted.</p>}
            {item.exists && (
              <p className="text-sm text-muted [overflow-wrap:anywhere]">
                {nf(item.present)} {files} · {s4Bytes(item.bytes)}
                {verdictWords && <> · {verdictWords}</>}
                {item.versions.length > 0 && <> · {item.versions.join(", ")}</>}
                {item.models.length > 0 && <> · {item.models.join(", ")}</>}
                {item.firstDate && <> · {kind === "v" ? "validated" : "extracted"} {dateWords(item.firstDate)}{item.lastDate && item.lastDate !== item.firstDate ? ` – ${dateWords(item.lastDate)}` : ""}</>}
              </p>
            )}
            {item.sameAs && (
              <p className="text-sm text-muted">
                This {unit} is the same recording as <Link to={s4To.item(kind, item.sameAs)} className="break-all font-mono text-[0.8125rem] text-accent hover:underline">{item.sameAs}</Link>, kept under a second id: the two share these files.
              </p>
            )}
            {item.duplicateOf && <p className="text-sm text-muted">Upstream marks this song as a duplicate of <Link to={s4To.item("s", item.duplicateOf)} className="break-all font-mono text-[0.8125rem] text-accent hover:underline">{item.duplicateOf}</Link>.</p>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {kg && item.kgId && hasNotes(item)
              ? <Button to={kgTo.unit(kg, item.kgId)} icon={<Sparkles />} size="sm" className="max-sm:h-11">Study notes</Button>
              : <span className="text-sm text-muted">{noNotes(kind, item, unit)}</span>}
          </div>
        </div>
      </section>

      {/* what the file holds */}
      {item.exists && (
        <section aria-labelledby="s4-stats" className="mt-10">
          <h2 id="s4-stats" className="h-section">What the {files} {item.present === 1 ? "holds" : "hold"}</h2>
          <p className="mt-1 text-sm text-muted">How many records of each kind the extraction made from this {unit}.</p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {stats.map(([k, n]) => <Stat key={k} label={MAIN_LABEL[k] ?? summary?.countLabels[k] ?? S4_COUNT_LABELS[k]} value={nf(n)} />)}
          </div>
          <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
            {more.map(([k, n]) => <div key={k} className="inline-flex gap-1.5"><dt>{summary?.countLabels[k] ?? S4_COUNT_LABELS[k]}</dt><dd className="font-medium text-ink">{nf(n)}</dd></div>)}
          </dl>
        </section>
      )}

      {/* each file */}
      <section aria-labelledby="s4-parts" className="mt-10">
        <h2 id="s4-parts" className="h-section">{single ? "The file" : `The files, ${one} by ${one}`}</h2>
        {item.expected > 0 && (
          <p className="mt-1 text-sm text-muted">
            {single
              ? (item.exists ? `One knowledge file is made from this ${unit}.` : `One knowledge file is to be made from this ${unit}; it has not been extracted yet.`)
              : `Each ${one} of the ${unit} has its own knowledge file: ${nf(item.present)} of ${nf(item.expected)} are extracted.`}
            {item.empty > 0 && <> {nf(item.empty)} {item.empty === 1 ? "is" : "are"} empty.</>}
            {item.exists && <> Text of the {unit} quoted inside a file is the extraction program&apos;s copy and can differ from the source in spelling; the {unit} itself is on its reading page.</>}
          </p>
        )}
        {item.expected === 0 ? (
          <div className="card mt-4 p-5 text-sm text-muted">No knowledge file is planned for this {unit}{item.plan ? ` (upstream plan: ${PLAN_LABEL[item.plan] ?? item.plan.toLowerCase()})` : ""}.</div>
        ) : (
          <ol className="card mt-4 min-w-0 overflow-hidden">{item.parts.map((p) => <PartRow key={p.id + p.n} kind={kind} part={p} single={single} />)}</ol>
        )}
      </section>

      {/* files kept beside the item but not counted */}
      {item.files.some((f) => !f.counted) && (
        <section aria-labelledby="s4-extra" className="mt-10">
          <h2 id="s4-extra" className="h-section">Other files for this {unit}</h2>
          <p className="mt-1 text-sm text-muted">Kept in the same folder, but not counted as its extraction.</p>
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

      <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted">
        <span>
          {summary ? <>Source repository {summary.source.repo} @ {summary.source.commit.slice(0, 10)} · coverage index of {dateWords(summary.generatedAt.slice(0, 10))}</> : "Coverage index"}
        </span>
        <Link to={s4To.collection(collection)} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-accent hover:underline sm:min-h-0">Every {unit} <ArrowRight aria-hidden className="size-4" /></Link>
      </footer>
    </Page>
  );
}

export default function Stage4ItemPage() {
  const p = useParams();
  const id = p.id ?? "";
  if (!isS4Kind(p.kind) || !id) {
    return (
      <Page wide>
        <PageHeader crumbs={[{ label: "Extraction coverage", to: s4To.dashboard() }, { label: "Unknown text" }]} title="Unknown text" />
        <Empty icon={<FileText />} title="This address does not name a text" action={<Button to={s4To.dashboard()} variant="primary" className="max-sm:h-11">See extraction coverage</Button>}>
          The address is /stage4/ followed by v, l, t, b or s (verse, talk, letter, book chapter, song) and the id of the text.
        </Empty>
      </Page>
    );
  }
  return <ItemView key={`${p.kind}/${id}`} kind={p.kind} id={id} />;
}
