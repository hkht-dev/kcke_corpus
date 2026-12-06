import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { CircleAlert, GitCommitHorizontal, Minus, Pencil, Plus } from "lucide-react";
import { useChangelog, useManifest } from "@/lib/data";
import { fmtDate, to } from "@/lib/refs";
import { S4_KIND, S4_ORDER, s4Folder, s4Suffix, s4To, useStage4Summary, type S4Kind } from "@/lib/stage4";
import { KgNotice } from "@/features/kg/KgNotice";
import { Empty, ErrorState, Loading, Page, PageHeader, Stat, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { SyncEntry } from "@/lib/types";
import { renderedRoute } from "./SourceBrowser";
import { Fig, useBuildState, useChangelogStage4, useKgSource } from "./figures";

const TOP = ["verses", "lectures", "letters", "other_texts", "songs"];
/** Sample paths may carry a repo prefix; keep the part relative to corpus/stage3. */
export function relPath(p: string): string {
  const parts = p.replace(/^\.?\/+/, "").split("/");
  const i = parts.findIndex((x) => TOP.includes(x));
  return (i >= 0 ? parts.slice(i) : parts).join("/");
}
const day = (iso: string | undefined | null) => (iso ? iso.slice(0, 10) : null);
const time = (iso: string | undefined | null) => { if (!iso) return ""; const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC"; };
const ms = (iso: string | undefined | null) => { const t = iso ? Date.parse(iso) : NaN; return Number.isNaN(t) ? null : t; };

/** What a sync of either mirror records (index/changelog.json, index/changelog_stage4.json — scripts/changelog.py).
 *  `byFolder` and `unexpected` are written from the sync of 6 December 2026 on; older entries have only the counts and
 *  the first 20 paths of each kind. */
interface Unexpected { kind: string; n: number; say: string; stop?: boolean; samples?: string[] }
type Entry = SyncEntry & { byFolder?: Record<string, { added?: number; changed?: number; removed?: number }>; unexpected?: Unexpected[] };
type Mirror = "texts" | "knowledge";
interface Row { e: Entry; mirror: Mirror }

const KINDS = [
  { k: "added", label: "Added", Icon: Plus, text: "text-success", bg: "bg-success/12" },
  { k: "changed", label: "Changed", Icon: Pencil, text: "text-warn", bg: "bg-warn/12" },
  { k: "removed", label: "Removed", Icon: Minus, text: "text-danger", bg: "bg-danger/12" },
] as const;

/** A collection's files in the reader's words. */
const TEXT_FOLDER: Record<string, [string, string]> = {
  verses: ["verse file", "verse files"], lectures: ["talk", "talks"], letters: ["letter", "letters"], other_texts: ["book file", "book files"], songs: ["song", "songs"],
};
const KG_FOLDER: Record<string, { kind: S4Kind; suffix: string; words: [string, string] }> = {};
const KG_WORDS: Record<S4Kind, [string, string]> = { v: ["verse", "verses"], l: ["talk segment", "talk segments"], t: ["letter", "letters"], b: ["book passage", "book passages"], s: ["song", "songs"] };
for (const c of S4_ORDER) { const f = s4Folder(c), sfx = s4Suffix(c); if (f && sfx) KG_FOLDER[f] = { kind: S4_KIND[c], suffix: sfx, words: KG_WORDS[S4_KIND[c]] }; }

/** The text a knowledge file belongs to: kg_extracted_v10_letters/LTR_…_001_kg_v10_claude.json → letter LTR_…_001. */
function kgSample(p: string): { kind: S4Kind; id: string; seg: number | null; folder: string } | null {
  const parts = p.replace(/^\.?\/+/, "").replace(/^(?:data\/)?stage4\//, "").split("/");
  if (parts.length !== 2) return null;
  const [folder, file] = parts; const f = KG_FOLDER[folder];
  if (!f || !file.endsWith(f.suffix)) return null;
  const part = file.slice(0, -f.suffix.length);
  if (f.kind === "l") { const m = /^(.*)_S(\d+)$/.exec(part); return m ? { kind: "l", id: m[1], seg: Number(m[2]), folder } : { kind: "l", id: part, seg: null, folder }; }
  if (f.kind === "b" || f.kind === "s") return { kind: f.kind, id: part.replace(/_IC_\d+$/, ""), seg: null, folder };
  return { kind: f.kind, id: part, seg: null, folder };
}
function readingPage(s: { kind: S4Kind; id: string; seg: number | null }): string | null {
  if (s.kind === "v") return to.verse(s.id);
  if (s.kind === "t") return to.letter(s.id);
  if (s.kind === "l") return to.lecture(s.id, s.seg);
  if (s.kind === "s") return to.song(s.id);
  return null;                       // a prose passage: its knowledge-file page links the chapter
}

const topOf = (mirror: Mirror, p: string) => (mirror === "texts" ? relPath(p).split("/")[0] : p.replace(/^(?:data\/)?stage4\//, "").split("/")[0]);
const wordsOf = (mirror: Mirror, folder: string, n: number): string | null => {
  if (mirror === "texts") { const w = TEXT_FOLDER[folder]; return w ? w[n === 1 ? 0 : 1] : null; }
  const f = KG_FOLDER[folder]; if (!f) return null;
  return n === 1 ? `knowledge file of a ${f.words[0]}` : `knowledge files of ${f.words[1]}`;
};

/** One plain sentence per kind of change: exact per collection when the entry counts them (byFolder), otherwise what the
 *  listed paths show — never more than the record says. */
function Summary({ e, mirror }: { e: Entry; mirror: Mirror }) {
  const lines: ReactNode[] = [];
  for (const k of KINDS) {
    const n = e[k.k]; if (!n) continue;
    const verb = k.k;
    if (e.byFolder) {
      const parts = Object.entries(e.byFolder).map(([f, c]) => [f, c[k.k] ?? 0] as const).filter(([, c]) => c > 0);
      lines.push(<li key={k.k}>{parts.map(([f, c], i) => <span key={f}>{i > 0 ? "; " : ""}<Fig k={`entry.${k.k}.${f}`} v={c} className="text-ink" /> {wordsOf(mirror, f, c) ?? <code className="font-mono text-xs" data-id="">{f}</code>} {verb}</span>)}.</li>);
      continue;
    }
    const list = e.samples?.[k.k] ?? [];
    const folders = [...new Set(list.map((p) => topOf(mirror, p)))];
    const one = folders.length === 1 ? wordsOf(mirror, folders[0], 2) : null;
    lines.push(
      <li key={k.k}>
        <Fig k={`entry.${k.k}`} v={n} className="text-ink" /> {mirror === "texts" ? (n === 1 ? "source file" : "source files") : (n === 1 ? "knowledge file" : "knowledge files")} {verb}
        {list.length > 0 && one ? (list.length >= n ? <> — {n === 1 ? "it is" : "all are"} {one}</> : <> — the <Fig k={`entry.${k.k}.listed`} v={list.length} /> listed below are all {one}</>) : null}.
      </li>,
    );
  }
  return <ul className="mt-3 space-y-1 text-sm text-muted">{lines}</ul>;
}

function Samples({ e, mirror, kind }: { e: Entry; mirror: Mirror; kind: (typeof KINDS)[number] }) {
  const [all, setAll] = useState(false);
  const list = e.samples?.[kind.k] ?? [];
  const total = e[kind.k];
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, 6);
  return (
    <div className="mt-4">
      <div className={cn("label", kind.text)}>{kind.label} — {total > list.length ? <>first <Fig k="samples.listed" v={list.length} /> of <Fig k={`entry.${kind.k}`} v={total} /></> : <Fig k={`entry.${kind.k}`} v={total} />}</div>
      <ul className="mt-1">
        {shown.map((p) => {
          if (mirror === "knowledge") {
            const s = kgSample(p); const page = s && kind.k !== "removed" ? readingPage(s) : null;
            const name = p.replace(/^(?:data\/)?stage4\//, "");
            return (
              <li key={p} className="flex flex-wrap items-center gap-x-3 font-mono text-xs sm:text-sm max-sm:min-h-11">
                {s && kind.k !== "removed" ? <Link to={s4To.item(s.kind, s.id)} className="break-all text-ink hover:text-accent" title="Its knowledge file and status" data-id="">{name}</Link>
                  : <span className={cn("break-all", kind.k === "removed" ? "text-muted line-through decoration-letters/50" : "text-ink")} data-id="">{name}</span>}
                {page && <Link to={page} className="font-sans text-xs text-muted underline decoration-dotted hover:text-accent touch-target">read the text</Link>}
              </li>
            );
          }
          const rel = relPath(p); const page = kind.k === "removed" ? null : renderedRoute(rel);
          return (
            <li key={p} className="flex flex-wrap items-center gap-x-3 font-mono text-xs sm:text-sm max-sm:min-h-11">
              {kind.k === "removed" ? <span className="break-all text-muted line-through decoration-letters/50" data-id="">{rel}</span>
                : <Link to={to.source(rel)} className="break-all text-ink hover:text-accent" data-id="">{rel}</Link>}
              {page && <Link to={page} className="font-sans text-xs text-muted underline decoration-dotted hover:text-accent touch-target">read</Link>}
            </li>
          );
        })}
      </ul>
      {list.length > 6 && <button type="button" onClick={() => setAll(!all)} className="mt-2 text-xs text-accent hover:underline touch-target">{all ? "Show fewer" : <>Show all <Fig k="samples.listed" v={list.length} /> listed</>}</button>}
    </div>
  );
}

/** What a sync did that a sync is not expected to do (scripts/changelog.py classify(): texts removed, a verse changed, a
 *  file outside the known folders or with a name the folder does not use) — review idea A6a-34. */
function NeedsALook({ items }: { items: Unexpected[] }) {
  return (
    <div role="note" className="mt-4 rounded-xl border border-warn/40 bg-warn/10 p-3 text-sm">
      <div className="flex items-center gap-2 font-medium text-ink"><CircleAlert aria-hidden className="size-4 text-warn" />Needs a look</div>
      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted">
        {items.map((u, i) => (
          <li key={i}>{u.say}{u.samples?.length ? <> — e.g. <code className="break-all font-mono text-xs text-ink" data-id="">{u.samples[0]}</code></> : null}{u.stop ? <span className="font-medium text-danger"> A release waits until this is acknowledged.</span> : null}</li>
        ))}
      </ul>
    </div>
  );
}

const SEEN_KEY = "vani-whats-new-seen";
/** The newest sync this reader has already seen on this device (kept like the reading history: on the device only). */
function useSeen(latest: string | null) {
  const [before] = useState<number | null>(() => { try { const v = localStorage.getItem(SEEN_KEY); return v ? ms(v) : null; } catch { return null; } });
  useEffect(() => { if (latest) { try { localStorage.setItem(SEEN_KEY, latest); } catch { /* storage blocked */ } } }, [latest]);
  return before;
}

/* ------------------------------------------------------------------ generated data: is each layer current? */

interface Layer { key: string; name: string; reads: ("texts" | "knowledge" | string)[]; to?: string }
/** The generators of scripts/build_all.py, in their order, with what each reads (its docstring). */
const LAYERS: Layer[] = [
  { key: "index", name: "Indexes — contents, references, places, people, calendar", reads: ["texts"] },
  { key: "songs", name: "Songs index", reads: ["texts"], to: to.songs() },
  { key: "graph", name: "Connections and the people network", reads: ["index"] },
  { key: "coverage", name: "Extraction coverage", reads: ["texts", "knowledge"], to: s4To.dashboard() },
  { key: "kg", name: "Knowledge digest", reads: ["knowledge", "texts", "index"], to: "/knowledge" },
  { key: "search", name: "Full-text search", reads: ["texts"], to: to.search() },
  { key: "sem", name: "Search by meaning", reads: ["texts", "index", "kg"], to: "/meaning" },
];

function DataHealth({ texts, knowledge }: { texts: Entry | undefined; knowledge: Entry | undefined }) {
  const state = useBuildState().data;
  const manifest = useManifest().data;
  const kgSrc = useKgSource().data;
  const cover = useStage4Summary().data;
  if (!state) return null;
  const synced: Record<string, number | null> = { texts: ms(texts?.syncedAt), knowledge: ms(knowledge?.syncedAt) };
  // the exact commit a layer was built from, where the layer records it
  const builtFrom: Record<string, [Mirror, string | undefined]> = {
    index: ["texts", manifest?.source.commit], kg: ["knowledge", kgSrc?.commit ?? undefined], coverage: ["knowledge", cover?.source.commit],
  };
  const latestCommit: Record<Mirror, string | undefined> = { texts: texts?.commit, knowledge: knowledge?.commit };
  const rows = LAYERS.filter((l) => state[l.key]).map((l) => {
    const s = state[l.key]; const at = ms(s.at);
    const late = l.reads.filter((r) => { const t = synced[r] ?? ms(state[r]?.at); return at != null && t != null && t > at; });
    const from = builtFrom[l.key];
    const wrongCommit = from && from[1] && latestCommit[from[0]] && from[1] !== latestCommit[from[0]];
    const ok = late.length === 0 && !wrongCommit;
    return { l, s, ok, late, from };
  });
  return (
    <section className="mt-12" aria-labelledby="health">
      <h2 id="health" className="h-section">Generated data</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">Everything the pages read is built from the two mirrors by the scripts of the repository. A layer is current when it was built after the last sync of what it reads{texts || knowledge ? "" : " (no sync is recorded yet)"}.</p>
      <ul className="card mt-4 divide-y divide-line">
        {rows.map(({ l, s, ok, late, from }) => (
          <li key={l.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm sm:px-5">
            <span className="min-w-0">
              {l.to ? <Link to={l.to} className="font-medium text-ink hover:text-accent touch-target">{l.name}</Link> : <span className="font-medium text-ink">{l.name}</span>}
              <span className="block text-xs text-faint">
                {s.marked ? "recorded as current without a rebuild" : "built"} <span data-fig-text={`build.${l.key}.at`} data-value={s.at}>{fmtDate(day(s.at))}, {time(s.at)}</span>
                {from?.[1] ? <> · from {from[0] === "texts" ? "texts" : "knowledge files"} at commit <code className="font-mono" data-fig-text={`build.${l.key}.commit`} data-value={from[1]}>{from[1].slice(0, 7)}</code></> : null}
              </span>
            </span>
            <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium", ok ? "bg-success/12 text-success" : "bg-warn/12 text-warn")}>
              {ok ? "Current" : `Older than the last sync of the ${late.map((r) => (r === "texts" ? "texts" : r === "knowledge" ? "knowledge files" : LAYERS.find((x) => x.key === r)?.name.split(" —")[0].toLowerCase() ?? r)).join(" and ") || "mirror it reads"}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function WhatsNew() {
  const log = useChangelog();
  const log4 = useChangelogStage4();
  const manifest = useManifest().data;
  useEffect(() => { document.title = "What’s new — Vāṇī Atlas"; }, []);
  // changelog.json is written by the sync job, not by the index build — before the first recorded sync it does not exist
  const noLog = log.isError && /^404|JSON|Unexpected token/.test(String((log.error as Error | null)?.message ?? ""));
  const texts = useMemo<Entry[]>(() => (log.data ?? []) as Entry[], [log.data]);
  const knowledge = useMemo<Entry[]>(() => (log4.data ?? []) as Entry[], [log4.data]);
  // one record of both mirrors, newest first (review findings A6a-03, A6a-31)
  const rows = useMemo<Row[]>(() => [...texts.map((e) => ({ e, mirror: "texts" as const })), ...knowledge.map((e) => ({ e, mirror: "knowledge" as const }))]
    .sort((a, b) => (ms(b.e.syncedAt) ?? 0) - (ms(a.e.syncedAt) ?? 0)), [texts, knowledge]);
  const lastText = texts[0], lastKg = knowledge[0];
  const latest = rows[0]?.e.syncedAt ?? null;
  const seen = useSeen(log.isLoading || log4.isLoading ? null : latest);
  const commit = lastText?.commit || manifest?.source.commit || "";

  return (
    <Page>
      <PageHeader eyebrow="Provenance" title="What’s new"
        lede={<span className="block max-w-2xl">Every time the site is synced with the source repository, the files that were added, changed or removed are recorded here — the texts and the AI-extracted knowledge files alike. Nothing is edited by hand: each mirror is copied as it is and everything else is rebuilt from it.</span>} />

      {(lastText || lastKg || manifest) && (
        <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Texts synced" value={<span className="text-2xl" data-fig-text="texts.syncedAt" data-value={lastText?.syncedAt ?? manifest?.generatedAt}>{fmtDate(day(lastText?.syncedAt ?? manifest?.generatedAt))}</span>}
            sub={<>{lastText ? `${time(lastText.syncedAt)} · ` : ""}{commit ? <>commit <code className="font-mono" data-fig-text="texts.commit" data-value={commit}>{commit.slice(0, 7)}</code></> : "commit not recorded"}</>} />
          <Stat label="Knowledge files synced" value={lastKg ? <span className="text-2xl" data-fig-text="knowledge.syncedAt" data-value={lastKg.syncedAt}>{fmtDate(day(lastKg.syncedAt))}</span> : <span className="text-2xl">—</span>}
            sub={lastKg ? <>{time(lastKg.syncedAt)} · commit <code className="font-mono" data-fig-text="knowledge.commit" data-value={lastKg.commit}>{lastKg.commit.slice(0, 7)}</code></> : log4.isLoading ? "…" : "no sync recorded"} />
          <Stat label="Source files" value={<Fig k="texts.total" v={lastText?.total ?? manifest?.counts.files} />} sub={<Link to={to.source()} className="hover:text-accent touch-target">Browse the source files →</Link>} />
          <Stat label="Knowledge files" value={<Fig k="knowledge.total" v={lastKg?.total} />} sub={<Link to={s4To.dashboard()} className="hover:text-accent touch-target">Extraction coverage →</Link>} />
        </div>
      )}

      {log.isLoading || log4.isLoading ? <Loading label="Loading sync history…" />
        : log.isError && !noLog ? <ErrorState error={log.error} />
        : rows.length === 0 ? (
          <div className="card"><Empty>
            No sync has been recorded yet.{manifest ? <> The indexes were last generated on {fmtDate(day(manifest.generatedAt))} from <Fig k="counts.files" v={manifest.counts.files} /> source files.</> : null}
            {" "}<Link to={to.source()} className="text-accent underline">Browse the source files</Link>.
          </Empty></div>
        )
        : (
          <>
            <h2 className="h-section mb-4">Syncs <span className="font-sans text-base font-normal text-muted">· <Fig k="syncs" v={rows.length} /> recorded</span></h2>
            <ol className="relative ml-3 border-l border-line">
              {rows.map(({ e, mirror }, i) => {
                const quiet = e.added + e.changed + e.removed === 0;
                const fresh = seen != null && (ms(e.syncedAt) ?? 0) > seen;
                return (
                  <li key={`${mirror}-${e.syncedAt}-${e.commit}`} className="relative pb-8 pl-6 sm:pl-8">
                    <span aria-hidden className={cn("absolute -left-[9px] top-1.5 grid size-[18px] place-items-center rounded-full border-2 border-bg", i === 0 ? "bg-accent" : "bg-line")} />
                    <article className="card p-5 sm:p-6">
                      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <h3 className="h-card">
                          <span data-fig-text="entry.syncedAt" data-value={e.syncedAt}>{fmtDate(day(e.syncedAt))}</span>
                          {i === 0 && <span className="ml-3 rounded-full bg-accent-soft px-2.5 py-0.5 align-middle font-sans text-xs font-medium text-accent">Latest</span>}
                          {fresh && <span className="ml-2 rounded-full bg-success/12 px-2.5 py-0.5 align-middle font-sans text-xs font-medium text-success">New since your last visit</span>}
                        </h3>
                        <span className="text-xs tabular-nums text-faint" data-id="">{time(e.syncedAt)}</span>
                      </header>
                      <p className={cn("mt-1 text-xs font-semibold uppercase tracking-wide", mirror === "texts" ? "text-muted" : "text-accent")}>{mirror === "texts" ? "Source texts" : "Knowledge files"}</p>
                      {mirror === "knowledge" && <KgNotice compact className="mt-2 w-fit" />}
                      <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-muted">
                        <GitCommitHorizontal aria-hidden className="size-4 text-faint" />{e.commit ? <>commit <code className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs text-ink" data-fig-text="entry.commit" data-value={e.commit}>{e.commit.slice(0, 7)}</code></> : "commit not recorded"}
                        {e.commitDate ? <span>of <span data-fig-text="entry.commitDate" data-value={day(e.commitDate) ?? ""}>{fmtDate(day(e.commitDate))}</span></span> : null}<span className="text-faint">·</span><span><Fig k="entry.total" v={e.total} /> {mirror === "texts" ? "source" : "knowledge"} files after the sync</span>
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {KINDS.map((k) => (
                          <span key={k.k} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium tabular-nums", e[k.k] ? cn(k.bg, k.text) : "bg-raised text-faint")}>
                            <k.Icon aria-hidden className="size-3.5" /><Fig k={`entry.${k.k}`} v={e[k.k]} /> {k.label.toLowerCase()}
                          </span>
                        ))}
                      </div>
                      {quiet ? <p className="mt-3 text-sm text-muted">No file differed from the previous sync.</p> : <Summary e={e} mirror={mirror} />}
                      {e.unexpected?.length ? <NeedsALook items={e.unexpected} /> : null}
                      {!quiet && KINDS.map((k) => <Samples key={k.k} e={e} mirror={mirror} kind={k} />)}
                    </article>
                  </li>
                );
              })}
            </ol>
          </>
        )}

      <DataHealth texts={lastText} knowledge={lastKg} />
    </Page>
  );
}
