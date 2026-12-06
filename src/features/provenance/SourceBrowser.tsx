import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight, Copy, Download, ExternalLink, FileJson, Folder, ShieldCheck } from "lucide-react";
import { corpusUrl, getJSON, indexUrl } from "@/lib/data";
import { to } from "@/lib/refs";
import { Empty, ErrorState, Loading, Page, PageHeader, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { Stage4Pair } from "@/components/Guarded";
import { SearchBox, VirtualList } from "@/features/language/shared";
import { JsonTree } from "./JsonTree";

/* ------------------------------------------------------------------ helpers */

export const fmtBytes = (n: number | null | undefined) => {
  if (n == null) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} kB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
};

/** Where a source file is rendered in the app, or null for files without a page. */
export function renderedRoute(path: string): string | null {
  const p = path.split("/");
  const stem = p[p.length - 1].replace(/\.json$/i, "");
  if (p[0] === "verses" && p.length === 3) return to.verse(stem);
  if (p[0] === "letters" && p.length === 2) return to.letter(stem);
  if (p[0] === "lectures" && p.length === 3) return to.lecture(stem);
  if (p[0] === "other_texts" && p.length === 3) return to.proseChapter(p[1], stem);
  return null;
}

const DIR_LABEL: Record<string, string> = {
  verses: "Verse books — one file per verse (or verse range)", lectures: "Talks (lectures, walks and conversations) — one file per talk", letters: "Letters — one file per letter",
  other_texts: "Prose books — one file per chapter", BG: "Bhagavad-gītā As It Is", SB: "Śrīmad-Bhāgavatam", CC: "Śrī Caitanya-caritāmṛta", ISO: "Śrī Īśopaniṣad", NOI: "The Nectar of Instruction",
  BG_v2: "Bhagavad-gītā classes", SB_v2: "Śrīmad-Bhāgavatam classes", CC_v2: "Caitanya-caritāmṛta classes", CONV_v2: "Conversations, walks, interviews and other talks",
};

interface DirEntry { name: string; count: number | null; size: number | null }
interface FileEntry { name: string; size: number | null }
interface Listing { dirs: DirEntry[]; files: FileEntry[] }
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);

interface TreeRow { totalFiles: number | null; totalBytes: number | null }
/** index/files.json — one row per directory of the mirror: `{dirs: [{path, files, bytes, totalFiles, totalBytes, shard}]}`. */
function treeOf(raw: unknown): Map<string, TreeRow> {
  const m = new Map<string, TreeRow>();
  const dirs = (raw as { dirs?: unknown } | null)?.dirs;
  if (Array.isArray(dirs)) for (const d of dirs) {
    if (!d || typeof d !== "object" || typeof (d as { path?: unknown }).path !== "string") continue;
    const x = d as Record<string, unknown>;
    m.set(x.path as string, { totalFiles: num(x.totalFiles) ?? num(x.files), totalBytes: num(x.totalBytes) ?? num(x.bytes) });
  }
  return m;
}

/** Tolerant reader for the directory shards index/files/{dir with / → __}.json (root: files/_root.json):
 *  `{path, dirs: string[], files: [name, bytes][]}` (also accepts objects / extra tuple fields). */
function normalise(raw: unknown): Listing {
  const o = (raw ?? {}) as { dirs?: unknown; files?: unknown };
  const dirs: DirEntry[] = (Array.isArray(o.dirs) ? o.dirs : []).map((d): DirEntry | null => {
    if (typeof d === "string") return { name: d, count: null, size: null };
    if (Array.isArray(d) && typeof d[0] === "string") return { name: d[0], count: num(d[1]), size: num(d[2]) };
    if (d && typeof d === "object" && typeof (d as { name?: unknown }).name === "string") {
      const x = d as Record<string, unknown>;
      return { name: x.name as string, count: num(x.count) ?? num(x.files) ?? num(x.n), size: num(x.size) ?? num(x.bytes) };
    }
    return null;
  }).filter((d): d is DirEntry => !!d);
  const files: FileEntry[] = (Array.isArray(o.files) ? o.files : []).map((f): FileEntry | null => {
    if (typeof f === "string") return { name: f, size: null };
    if (Array.isArray(f) && typeof f[0] === "string") return { name: f[0], size: num(f[1]) };
    if (f && typeof f === "object" && typeof (f as { name?: unknown }).name === "string") return { name: (f as { name: string }).name, size: num((f as { size?: unknown }).size) };
    return null;
  }).filter((f): f is FileEntry => !!f);
  return { dirs, files };
}

function crumbsFor(path: string) {
  const parts = path ? path.split("/") : [];
  return [{ label: "Source files", to: parts.length ? to.source() : undefined }, ...parts.map((p, i) => ({ label: p, to: i < parts.length - 1 ? to.source(parts.slice(0, i + 1).join("/")) : undefined }))];
}

function CopyButton({ text, children, className, label }: { text: string; children: ReactNode; className?: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" aria-label={label} className={className}
      onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1600); } catch { /* clipboard blocked */ } }}>
      {done ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}{done ? "Copied" : children}
    </button>
  );
}
const btn = "btn max-sm:h-11";   // R6 shared button; R12 44 px on phones

/* ------------------------------------------------------------------ directory */

function DirView({ dir }: { dir: string }) {
  const [q, setQ] = useState("");
  const shard = `files/${dir ? dir.replace(/\//g, "__") : "_root"}.json`;
  const list = useQuery({ queryKey: ["files", shard], queryFn: async () => normalise(await getJSON<unknown>(indexUrl(shard))), staleTime: Infinity, retry: 1 });
  const tree = useQuery({ queryKey: ["files", "tree"], queryFn: async () => treeOf(await getJSON<unknown>(indexUrl("files.json"))), staleTime: Infinity, retry: 1 });
  const here = tree.data?.get(dir);
  useEffect(() => { setQ(""); }, [dir]);
  useEffect(() => { document.title = `${dir || "Source files"} — Vāṇī Atlas`; }, [dir]);

  const f = q.trim().toLowerCase().replace(/[\s-]+/g, "_");
  // natural order, so BG_2_01 comes before BG_10_01
  const sorted = useMemo(() => { const c = new Intl.Collator("en", { numeric: true }); return [...(list.data?.files ?? [])].sort((a, b) => c.compare(a.name, b.name)); }, [list.data]);
  const files = useMemo(() => (f ? sorted.filter((x) => x.name.toLowerCase().includes(f)) : sorted), [sorted, f]);
  const dirs = useMemo(() => { const all = list.data?.dirs ?? []; return f ? all.filter((x) => x.name.toLowerCase().includes(f)) : all; }, [list.data, f]);
  const total = useMemo(() => (list.data?.files ?? []).reduce((s, x) => s + (x.size ?? 0), 0), [list.data]);
  const join = (name: string) => (dir ? `${dir}/${name}` : name);

  return (
    <Page>
      <PageHeader crumbs={crumbsFor(dir)} eyebrow="Provenance" title={dir ? dir.split("/").pop() : "Source files"}
        lede={dir ? (DIR_LABEL[dir.split("/").pop()!] ?? undefined)
          : "The untouched stage-3 mirror, exactly as synced. Every page of this site is rendered from these JSON files — browse them, verify their checksums, download the originals."}
        actions={<CopyButton text={`corpus/stage3/${dir}`} className={btn}>Copy path</CopyButton>} />

      {list.isLoading ? <Loading label="Reading directory…" />
        : list.isError ? (
          <div className="space-y-4">
            <ErrorState error={list.error} />
            <p className="text-sm text-muted">The directory listing for this folder is not available. If you know a file’s path you can still open it directly, e.g. <Link className="text-accent underline" to={to.source("letters/LTR_19730109_MR_ROBERT_KEENE_001.json")}>letters/LTR_19730109_MR_ROBERT_KEENE_001.json</Link>.</p>
          </div>
        ) : (
          <>
            {(list.data!.files.length + list.data!.dirs.length > 12) && (
              <div className="mb-4"><SearchBox value={q} onChange={setQ} label="Filter this folder" placeholder={`Filter ${nf(list.data!.files.length || list.data!.dirs.length)} entries by name…`} /></div>
            )}
            {here?.totalFiles != null && list.data!.dirs.length > 0 && (
              <p className="mb-4 text-sm text-muted"><span className="tabular-nums text-ink">{nf(here.totalFiles)}</span> files{here.totalBytes != null ? <> · <span className="tabular-nums">{fmtBytes(here.totalBytes)}</span></> : null} in {dir ? "this folder and its sub-folders" : "the mirror"}.</p>
            )}
            {dirs.length > 0 && (
              <ul className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {dirs.map((d0) => { const info = tree.data?.get(join(d0.name)); const d = { ...d0, count: d0.count ?? info?.totalFiles ?? null, size: d0.size ?? info?.totalBytes ?? null }; return (
                  <li key={d.name}>
                    <Link to={to.source(join(d.name))} className="card group flex h-full items-start gap-3 p-4 transition-colors hover:border-accent/60">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Folder className="size-5" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-sm text-ink group-hover:text-accent">{d.name}/</span>
                        {DIR_LABEL[d.name] && <span className="mt-0.5 block text-xs text-muted">{DIR_LABEL[d.name]}</span>}
                        {(d.count != null || d.size != null) && <span className="mt-1 block text-xs tabular-nums text-faint">{d.count != null ? `${nf(d.count)} files` : ""}{d.count != null && d.size != null ? " · " : ""}{d.size != null ? fmtBytes(d.size) : ""}</span>}
                      </span>
                      <ChevronRight className="mt-1 size-4 shrink-0 text-faint group-hover:text-accent" />
                    </Link>
                  </li>
                ); })}
              </ul>
            )}
            {list.data!.files.length > 0 && (
              <>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted" aria-live="polite">
                  <span><span className="tabular-nums text-ink">{nf(files.length)}</span>{f ? <> of {nf(list.data!.files.length)}</> : null} files</span>
                  {total > 0 && <span className="tabular-nums">{fmtBytes(total)} in this folder</span>}
                </div>
                {files.length === 0 ? <div className="card"><Empty>No file name contains “{q.trim()}”.</Empty></div> : (
                  <VirtualList items={files} label="Files" rowHeight={48} row={(x) => {
                    const p = join(x.name); const page = renderedRoute(p);
                    return (
                      <div className="flex h-full items-center gap-3 border-b border-line/60 px-4 hover:bg-raised/60">
                        <FileJson className="size-4 shrink-0 text-faint" />
                        <Link to={to.source(p)} className="min-w-0 flex-1 truncate font-mono text-sm text-ink hover:text-accent">{x.name}</Link>
                        <span className="hidden shrink-0 text-xs tabular-nums text-faint sm:inline">{fmtBytes(x.size)}</span>
                        {page && <Link to={page} className="btn btn-sm shrink-0">Read</Link>}
                      </div>
                    );
                  }} />
                )}
              </>
            )}
            {list.data!.files.length === 0 && list.data!.dirs.length === 0 && <div className="card"><Empty>This folder is empty.</Empty></div>}
          </>
        )}
    </Page>
  );
}

/* ------------------------------------------------------------------ file */

interface Loaded { bytes: number; text: string; json: unknown; parseError: string | null; sha: string | null }
async function loadFile(path: string): Promise<Loaded> {
  const r = await fetch(corpusUrl(path));
  if (!r.ok) throw new Error(`${r.status} ${path}`);
  // a dev server / SPA host answers unknown paths with index.html — that is "not found", not a source file
  if ((r.headers.get("content-type") ?? "").includes("text/html")) throw new Error(`404 ${path}`);
  const buf = await r.arrayBuffer();
  const text = new TextDecoder("utf-8").decode(buf);
  let json: unknown = undefined; let parseError: string | null = null;
  try { json = JSON.parse(text); } catch (e) { parseError = (e as Error).message; }
  let sha: string | null = null;
  if (globalThis.crypto?.subtle) {
    // hashed over the exact bytes received — identical to `sha256sum` of the downloaded file
    const d = await crypto.subtle.digest("SHA-256", buf);
    sha = Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return { bytes: buf.byteLength, text, json, parseError, sha };
}

const RAW_CLIP = 200_000;

/** index/SHA256SUMS.txt — "<sha256>  <path relative to corpus/stage3>" per line, published with every index build. */
async function loadSums(): Promise<Map<string, string>> {
  const r = await fetch(indexUrl("SHA256SUMS.txt"));
  if (!r.ok) throw new Error(`${r.status} SHA256SUMS.txt`);
  const t = await r.text();
  if (t.trimStart().startsWith("<")) throw new Error("404 SHA256SUMS.txt");
  const m = new Map<string, string>();
  for (const line of t.split("\n")) if (line.length > 66 && line[64] === " ") m.set(line.slice(66).trim(), line.slice(0, 64));
  return m;
}

/** Compares the checksum computed in the browser with the published list (fetched only when asked for: it is ~3 MB). */
function Verify({ path, sha }: { path: string; sha: string }) {
  const [on, setOn] = useState(false);
  const sums = useQuery({ queryKey: ["sha256sums"], queryFn: loadSums, enabled: on, staleTime: Infinity, gcTime: 10 * 60_000, retry: false });
  useEffect(() => { setOn(false); }, [path]);
  if (!on) return <button type="button" onClick={() => setOn(true)} className="btn btn-sm mt-2 max-w-full whitespace-normal text-left max-sm:h-auto max-sm:min-h-11"><ShieldCheck className="size-3.5 shrink-0" />Check against the published checksum list</button>;
  if (sums.isLoading) return <p className="mt-2 text-xs text-muted" role="status">Fetching the published checksum list…</p>;
  if (sums.isError || !sums.data) return <p className="mt-2 text-xs text-muted" role="status">The published checksum list could not be loaded.</p>;
  const expected = sums.data.get(path);
  if (!expected) return <p className="mt-2 text-xs text-muted" role="status">This path is not listed in SHA256SUMS.txt.</p>;
  return expected === sha
    ? <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-success/12 px-3 py-1 text-xs font-medium text-success" role="status"><Check className="size-3.5" />Matches the checksum published in SHA256SUMS.txt</p>
    : <p className="mt-2 text-xs text-danger" role="status">Differs from the published checksum — expected <code className="break-all font-mono">{expected}</code>. The mirror may have been synced after the list was built.</p>;
}

function FileView({ path }: { path: string }) {
  const file = useQuery({ queryKey: ["rawfile", path], queryFn: () => loadFile(path), staleTime: Infinity, gcTime: 5 * 60_000, retry: false });
  const [view, setView] = useState<"tree" | "raw">("tree");
  const [depth, setDepth] = useState(1);
  const [gen, setGen] = useState(0);
  const [rawAll, setRawAll] = useState(false);
  const name = path.split("/").pop()!;
  const parent = path.split("/").slice(0, -1).join("/");
  const page = renderedRoute(path);
  const url = corpusUrl(path);
  useEffect(() => { document.title = `${name} — source — Vāṇī Atlas`; setView("tree"); setDepth(1); setRawAll(false); }, [name]);
  const d = file.data;
  const topKeys = d && d.json && typeof d.json === "object" ? (Array.isArray(d.json) ? d.json.length : Object.keys(d.json).length) : null;

  return (
    <Page>
      <PageHeader crumbs={crumbsFor(path)} eyebrow="Source file · shown unaltered" title={<span className="break-all font-mono text-2xl sm:text-3xl">{name}</span>}
        actions={page ? <Link to={page} className="btn btn-primary"><ExternalLink className="size-4" />Open rendered page</Link> : undefined} />

      {/* on a phone the four actions are one row that scrolls sideways (design rule R12: a toolbar takes one row) */}
      <div className="flex flex-wrap gap-2 max-sm:-mx-4 max-sm:-my-1 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-4 max-sm:py-1 max-sm:[scrollbar-width:none] max-sm:*:shrink-0 max-sm:[&::-webkit-scrollbar]:hidden">
        <a href={url} download={name} className={btn}><Download className="size-4" />Download original</a>
        <CopyButton text={path} className={btn}>Copy path</CopyButton>
        <a href={url} target="_blank" rel="noreferrer" className={btn}><ExternalLink className="size-4" />Raw URL</a>
        <Link to={to.source(parent)} className={btn}><Folder className="size-4" />Containing folder</Link>
      </div>

      {file.isLoading ? <Loading label="Fetching the original file…" />
        : file.isError || !d ? <div className="mt-6"><ErrorState error={file.error} /><p className="mt-3 text-sm text-muted">No such file in the mirror. <Link className="text-accent underline" to={to.source(parent)}>Browse {parent || "the source files"}</Link>.</p></div>
        : (
          <>
            <dl className="card mt-5 grid grid-cols-1 gap-x-6 gap-y-4 p-5 sm:grid-cols-[auto_auto_minmax(0,1fr)]">
              <div><dt className="label">Size</dt><dd className="mt-1 font-display text-xl tabular-nums">{fmtBytes(d.bytes)}<span className="ml-2 font-sans text-xs text-faint">{nf(d.bytes)} bytes</span></dd></div>
              <div><dt className="label">{Array.isArray(d.json) ? "Items" : "Top-level keys"}</dt><dd className="mt-1 font-display text-xl tabular-nums">{topKeys != null ? nf(topKeys) : "—"}</dd></div>
              <div className="min-w-0">
                <dt className="label flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-success" />SHA-256 · computed in your browser</dt>
                <dd className="mt-1 flex flex-wrap items-center gap-2">
                  {d.sha
                    ? <><code className="break-all font-mono text-xs text-ink sm:text-sm">{d.sha}</code><CopyButton text={d.sha} label="Copy SHA-256" className="btn btn-sm max-sm:h-11">Copy</CopyButton></>
                    : <span className="text-sm text-muted">Unavailable — the Web Crypto API needs a secure (https) context.</span>}
                </dd>
                <dd className="mt-1.5 text-xs text-muted">Verify the download yourself: <code className="rounded bg-raised px-1.5 py-0.5 font-mono">sha256sum {name}</code></dd>
                {d.sha && <dd><Verify path={path} sha={d.sha} /></dd>}
              </div>
            </dl>

            {/* the stage 4 file(s) made from this stage 3 file (pipeline feature); renders nothing for other paths, or until that feature exists */}
            <Stage4Pair path={path} className="mt-4" />

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
              <div role="tablist" aria-label="View" className="flex rounded-full border border-line bg-surface p-1 text-sm">
                {(["tree", "raw"] as const).map((v) => (
                  <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)} className="tab px-4 py-1.5 max-sm:min-h-11">{v === "tree" ? "Tree" : "Raw text"}</button>
                ))}
              </div>
              {view === "tree" && !d.parseError && (
                <div className="flex gap-2 text-sm">
                  <button type="button" className={btn} onClick={() => { setDepth(Math.min(depth + 1, 6)); setGen(gen + 1); }}>Expand a level</button>
                  <button type="button" className={btn} onClick={() => { setDepth(1); setGen(gen + 1); }}>Collapse</button>
                </div>
              )}
            </div>

            <div className="card mt-3 p-4 sm:p-5">
              {view === "tree" && !d.parseError
                ? <JsonTree key={`${path}:${gen}`} value={d.json} depth={depth} />
                : (
                  <>
                    {d.parseError && <p className="mb-3 text-sm text-danger">This file is not valid JSON ({d.parseError}); showing the raw text.</p>}
                    <pre className="scrollbar-thin max-h-[75vh] overflow-auto whitespace-pre-wrap break-words font-mono text-[13px] leading-6 text-ink">{rawAll ? d.text : d.text.slice(0, RAW_CLIP)}</pre>
                    {!rawAll && d.text.length > RAW_CLIP && <button type="button" className={cn(btn, "mt-3")} onClick={() => setRawAll(true)}>Show the remaining {nf(d.text.length - RAW_CLIP)} characters</button>}
                  </>
                )}
            </div>
          </>
        )}
    </Page>
  );
}

/* ------------------------------------------------------------------ route */

/** The mirror path after /source/. Read from the address itself: the site's routes are matched below the gate's catch-all
 *  route, where the router's "*" parameter is the whole address ("source/verses/…"), not the part after /source/. */
const pathOf = (pathname: string) => {
  const rest = pathname.replace(/^\/source(?:\/|$)/, "");
  let path = rest; try { path = decodeURIComponent(rest); } catch { /* keep it as typed */ }
  return path.replace(/^\/+|\/+$/g, "");
};

export default function SourceBrowser() {
  const path = pathOf(useLocation().pathname);
  return /\.json$/i.test(path) ? <FileView path={path} /> : <DirView dir={path} />;
}
