import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { GitCommitHorizontal, Minus, Pencil, Plus } from "lucide-react";
import { useChangelog, useManifest } from "@/lib/data";
import { fmtDate, to } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, Stat, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { SyncEntry } from "@/lib/types";
import { renderedRoute } from "./SourceBrowser";

const TOP = ["verses", "lectures", "letters", "other_texts"];
/** Sample paths may carry a repo prefix; keep the part relative to corpus/stage3. */
export function relPath(p: string): string {
  const parts = p.replace(/^\.?\/+/, "").split("/");
  const i = parts.findIndex((x) => TOP.includes(x));
  return (i >= 0 ? parts.slice(i) : parts).join("/");
}
const day = (iso: string | undefined | null) => (iso ? iso.slice(0, 10) : null);
const time = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC"; };

const KINDS = [
  { k: "added", label: "Added", Icon: Plus, text: "text-lectures", bg: "bg-lectures/12" },
  { k: "changed", label: "Changed", Icon: Pencil, text: "text-verses", bg: "bg-verses/12" },
  { k: "removed", label: "Removed", Icon: Minus, text: "text-letters", bg: "bg-letters/12" },
] as const;

function Samples({ entry, kind }: { entry: SyncEntry; kind: (typeof KINDS)[number] }) {
  const [all, setAll] = useState(false);
  const list = entry.samples?.[kind.k] ?? [];
  const total = entry[kind.k];
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, 6);
  return (
    <div className="mt-4">
      <div className={cn("text-xs font-semibold uppercase tracking-wider", kind.text)}>{kind.label} — {total > list.length ? `sample of ${nf(list.length)} from ${nf(total)}` : nf(total)}</div>
      <ul className="mt-2 space-y-1">
        {shown.map((p) => {
          const rel = relPath(p); const page = kind.k === "removed" ? null : renderedRoute(rel);
          return (
            <li key={p} className="flex flex-wrap items-baseline gap-x-3 font-mono text-xs sm:text-sm">
              {kind.k === "removed" ? <span className="break-all text-muted line-through decoration-letters/50">{rel}</span>
                : <Link to={to.source(rel)} className="break-all text-ink hover:text-accent">{rel}</Link>}
              {page && <Link to={page} className="font-sans text-xs text-muted underline decoration-dotted hover:text-accent">read</Link>}
            </li>
          );
        })}
      </ul>
      {list.length > 6 && <button type="button" onClick={() => setAll(!all)} className="mt-2 text-xs text-accent hover:underline">{all ? "Show fewer" : `Show all ${list.length} samples`}</button>}
    </div>
  );
}

export default function WhatsNew() {
  const log = useChangelog();
  const manifest = useManifest().data;
  useEffect(() => { document.title = "What’s new — Vāṇī Atlas"; }, []);
  const entries = log.data ?? [];
  const latest = entries[0];
  // changelog.json is written by the sync job, not by the index build — before the first recorded sync it does not exist
  const noLog = log.isError && /^404|JSON|Unexpected token/.test(String((log.error as Error | null)?.message ?? ""));
  const commit = latest?.commit || manifest?.source.commit || "";
  const commitDate = latest?.commitDate || manifest?.source.commitDate || "";

  return (
    <Page>
      <PageHeader eyebrow="Provenance" title="What’s new"
        lede="Every time the site is synced with the source repository, the files that were added, changed or removed are recorded here. Nothing is edited by hand: the mirror is copied as-is and the indexes are regenerated from it." />

      {(latest || manifest) && (
        <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Last synced" value={<span className="text-2xl">{fmtDate(day(latest?.syncedAt ?? manifest?.generatedAt))}</span>} sub={latest ? time(latest.syncedAt) : undefined} />
          <Stat label="Source commit" value={<code className="font-mono text-2xl">{commit ? commit.slice(0, 7) : "—"}</code>} sub={commitDate ? `committed ${fmtDate(day(commitDate))}` : "not recorded for this build"} />
          <Stat label="Files in the mirror" value={latest || manifest ? nf(latest?.total ?? manifest?.counts.files) : "—"} sub={<Link to={to.source()} className="hover:text-accent">Browse the source files →</Link>} />
          <Stat label="Syncs recorded" value={nf(entries.length)} sub={manifest ? <span className="break-all">{manifest.source.repo}</span> : undefined} />
        </div>
      )}

      {log.isLoading ? <Loading label="Loading sync history…" />
        : log.isError && !noLog ? <ErrorState error={log.error} />
        : entries.length === 0 ? (
          <div className="card"><Empty>
            No sync has been recorded yet.{manifest ? <> The indexes were last generated on {fmtDate(day(manifest.generatedAt))} from <span className="tabular-nums">{nf(manifest.counts.files)}</span> source files.</> : null}
            {" "}<Link to={to.source()} className="text-accent underline">Browse the source files</Link>.
          </Empty></div>
        )
        : (
          <ol className="relative ml-3 border-l border-line">
            {entries.map((e, i) => {
              const quiet = e.added + e.changed + e.removed === 0;
              return (
                <li key={`${e.syncedAt}-${e.commit}`} className="relative pb-8 pl-6 sm:pl-8">
                  <span aria-hidden className={cn("absolute -left-[9px] top-1.5 grid size-[18px] place-items-center rounded-full border-2 border-bg", i === 0 ? "bg-accent" : "bg-line")} />
                  <article className="card p-5 sm:p-6">
                    <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <h2 className="font-display text-xl font-semibold">{fmtDate(day(e.syncedAt))}{i === 0 && <span className="ml-3 rounded-full bg-accent-soft px-2.5 py-0.5 align-middle font-sans text-xs font-medium text-accent">Latest</span>}</h2>
                      <span className="text-xs tabular-nums text-faint">{time(e.syncedAt)}</span>
                    </header>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted">
                      <GitCommitHorizontal className="size-4 text-faint" />{e.commit ? <>commit <code className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs text-ink">{e.commit.slice(0, 7)}</code></> : "commit not recorded"}
                      {e.commitDate ? <span>of {fmtDate(day(e.commitDate))}</span> : null}<span className="text-faint">·</span><span className="tabular-nums">{nf(e.total)} files after sync</span>
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {KINDS.map((k) => (
                        <span key={k.k} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium tabular-nums", e[k.k] ? cn(k.bg, k.text) : "bg-raised text-faint")}>
                          <k.Icon className="size-3.5" />{nf(e[k.k])} {k.label.toLowerCase()}
                        </span>
                      ))}
                    </div>
                    {quiet ? <p className="mt-3 text-sm text-muted">No file differed from the previous sync.</p> : KINDS.map((k) => <Samples key={k.k} entry={e} kind={k} />)}
                  </article>
                </li>
              );
            })}
          </ol>
        )}
    </Page>
  );
}
