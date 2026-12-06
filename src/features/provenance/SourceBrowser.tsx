import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Check, ChevronRight, Copy, Download, ExternalLink, FileJson, Folder, GitCommitHorizontal, ShieldCheck } from "lucide-react";
import { corpusUrl, getJSON, indexUrl, useManifest } from "@/lib/data";
import { fmtDate, to } from "@/lib/refs";
import { s4Bytes } from "@/lib/stage4";
import { Empty, ErrorState, Loading, Page, PageHeader, TabPanel, Tabs, nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { Stage4Pair } from "@/components/Guarded";
import { SearchBox } from "@/features/language/shared";
import { JsonTree } from "./JsonTree";
import { Fig, utcDay } from "./figures";

/* ------------------------------------------------------------------ helpers */

/** Sizes in decimal units (kB, MB, GB = 1,000ⁿ bytes), as the coverage pages give them (s4Bytes): one size reads the
 *  same everywhere (request A6a-14 from pipeline). */
export const fmtBytes = (n: number | null | undefined) => (n == null ? "—" : s4Bytes(n));

/** Where a source file is rendered in the app, or null for files without a page. */
export function renderedRoute(path: string): string | null {
  const p = path.split("/");
  const stem = p[p.length - 1].replace(/\.json$/i, "");
  if (p[0] === "verses" && p.length === 3) return to.verse(stem);
  if (p[0] === "letters" && p.length === 2) return to.letter(stem);
  if (p[0] === "lectures" && p.length === 3) return to.lecture(stem);
  if (p[0] === "other_texts" && p.length === 3) return to.proseChapter(p[1], stem);
  if (p[0] === "songs" && p.length === 2) return to.song(stem);
  return null;
}

/** A path the source browser may show: below corpus/stage3 and nothing else. A segment "." or "..", an empty segment, a
 *  backslash, a "%" left after decoding, "?", "#", ":" or a control character would let a crafted address fetch a file
 *  outside the mirror — an AI-extracted knowledge file, an index — and show it under "Source file · shown unaltered"
 *  (review finding A6a-19). Such a path is refused before anything is fetched. */
export function isMirrorPath(path: string): boolean {
  if (!path) return true;                                   // the root of the mirror
  if (/[\\%?#:\u0000-\u001f\u007f]/.test(path)) return false;
  return path.split("/").every((s) => s !== "" && s !== "." && s !== "..");
}

const DIR_LABEL: Record<string, string> = {
  verses: "Verse books — one file per verse (or verse range)", lectures: "Talks (lectures, walks and conversations) — one file per talk", letters: "Letters — one file per letter",
  other_texts: "Prose books — one file per chapter", songs: "Songs of the ācāryas — one file per song",
  BG: "Bhagavad-gītā As It Is", SB: "Śrīmad-Bhāgavatam", CC: "Śrī Caitanya-caritāmṛta", ISO: "Śrī Īśopaniṣad", NOI: "The Nectar of Instruction",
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
const useTree = () => useQuery({ queryKey: ["files", "tree"], queryFn: async () => treeOf(await getJSON<unknown>(indexUrl("files.json"))), staleTime: Infinity, retry: 1 });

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
      {done ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}{done ? <span role="status">Copied</span> : children}
    </button>
  );
}
const btn = "btn max-sm:h-11";   // R6 shared button; R12 44 px on phones
/** a lesser action of a toolbar: its icon alone, 44 px square, on a phone (its name stays for screen readers and as a tooltip) */
const iconOnPhone = "max-sm:w-11 max-sm:px-0";

/** Which commit of the source repository the mirror holds (review finding A6a-05). */
function MirrorCommit({ className }: { className?: string }) {
  const m = useManifest().data;
  if (!m?.source?.commit) return null;
  return (
    <p className={cn("flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted", className)}>
      <GitCommitHorizontal aria-hidden className="size-4 shrink-0 text-faint" />
      From <code className="font-mono text-xs text-ink" data-id="">{m.source.repo}</code>, folder <code className="font-mono text-xs text-ink" data-id="">{m.source.path}</code>, at commit{" "}
      <code className="rounded bg-raised px-1.5 py-0.5 font-mono text-xs text-ink" title={m.source.commit} data-fig-text="source.commit" data-value={m.source.commit}>{m.source.commit.slice(0, 7)}</code>
      {m.source.commitDate ? <> of <span data-fig-text="source.commitDate" data-value={utcDay(m.source.commitDate) ?? ""}>{fmtDate(utcDay(m.source.commitDate))}</span></> : null}
      {" "}· <Link to={to.whatsNew()} className="text-accent underline touch-target">sync history</Link>
    </p>
  );
}

/** Whether the screen is a phone (below Tailwind's sm). */
const PHONE = "(max-width: 639.98px)";
function usePhone() {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(PHONE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia(PHONE).matches, () => false);
}

/* ------------------------------------------------------------------ directory */

/** The files of a folder in their own scroll box, drawn as they come into view. The box keeps its scroll position for
 *  this entry of the history, so Back from a file returns to the same place in a list of thousands (finding A6a-30). */
function FileRows({ items, dir }: { items: FileEntry[]; dir: string }) {
  const phone = usePhone();
  const rowHeight = phone ? 64 : 48;          // two lines for a long name on a phone (finding A6a-36)
  const { key } = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const v = useVirtualizer({ count: items.length, getScrollElement: () => ref.current, estimateSize: () => rowHeight, overscan: 12 });
  useEffect(() => { v.measure(); }, [rowHeight, v]);
  const store = `vani-src-scroll:${key}`;
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    if (first.current) {
      first.current = false;
      const y = Number(sessionStorage.getItem(store) ?? 0);
      if (y > 0) { el.scrollTop = y; return; }
    }
    el.scrollTop = 0;                          // a new filter starts at the top of its list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);
  const onScroll = useCallback(() => { const el = ref.current; if (el) { try { sessionStorage.setItem(store, String(Math.round(el.scrollTop))); } catch { /* storage full or blocked */ } } }, [store]);
  const join = (name: string) => (dir ? `${dir}/${name}` : name);
  return (
    <div ref={ref} role="list" aria-label="Files" tabIndex={0} onScroll={onScroll} style={{ height: items.length * rowHeight + 2 }}
      className="card scrollbar-thin max-h-[min(70vh,44rem)] overflow-y-auto overscroll-contain">
      <div style={{ height: v.getTotalSize(), position: "relative" }}>
        {v.getVirtualItems().map((it) => {
          const x = items[it.index]; const p = join(x.name); const page = renderedRoute(p);
          return (
            <div key={it.key} role="listitem" style={{ position: "absolute", top: 0, left: 0, right: 0, height: rowHeight, transform: `translateY(${it.start}px)` }}>
              {/* the whole row opens the file (R12: a 48–64 px target); "Read" lies above it */}
              <div className="relative flex h-full items-center gap-3 border-b border-line/60 px-4 hover:bg-raised/60">
                <FileJson aria-hidden className="size-4 shrink-0 text-faint" />
                <Link to={to.source(p)} title={x.name} data-id=""
                  className="min-w-0 flex-1 font-mono text-sm text-ink after:absolute after:inset-0 after:content-[''] hover:text-accent sm:truncate max-sm:line-clamp-2 max-sm:break-all max-sm:leading-5">
                  {x.name}
                </Link>
                <span className="hidden shrink-0 text-xs tabular-nums text-faint sm:inline" data-id="">{fmtBytes(x.size)}</span>
                {page && <Link to={page} className="btn btn-sm relative z-10 shrink-0" aria-label={`Read ${x.name.replace(/\.json$/i, "")}`}>Read</Link>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DirView({ dir }: { dir: string }) {
  const [sp, setSp] = useSearchParams();
  const q = sp.get("q") ?? "";
  // the filter lives in the address (written with replace), so Back from a file brings the folder back filtered (A6a-30)
  const setQ = useCallback((v: string) => {
    setSp(() => { const next = new URLSearchParams(window.location.search); if (v) next.set("q", v); else next.delete("q"); return next; }, { replace: true, preventScrollReset: true });
  }, [setSp]);
  const shard = `files/${dir ? dir.replace(/\//g, "__") : "_root"}.json`;
  const list = useQuery({ queryKey: ["files", shard], queryFn: async () => normalise(await getJSON<unknown>(indexUrl(shard))), staleTime: Infinity, retry: 1 });
  const tree = useTree();
  const here = tree.data?.get(dir);
  useEffect(() => { document.title = `${dir || "Source files"} — Vāṇī Atlas`; }, [dir]);
  const missing = !!tree.data && !tree.data.has(dir);

  const f = q.trim().toLowerCase().replace(/[\s-]+/g, "_");
  // natural order, so BG_2_01 comes before BG_10_01
  const sorted = useMemo(() => { const c = new Intl.Collator("en", { numeric: true }); return [...(list.data?.files ?? [])].sort((a, b) => c.compare(a.name, b.name)); }, [list.data]);
  const files = useMemo(() => (f ? sorted.filter((x) => x.name.toLowerCase().includes(f)) : sorted), [sorted, f]);
  const dirs = useMemo(() => { const all = list.data?.dirs ?? []; return f ? all.filter((x) => x.name.toLowerCase().includes(f)) : all; }, [list.data, f]);
  const total = useMemo(() => (list.data?.files ?? []).reduce((s, x) => s + (x.size ?? 0), 0), [list.data]);
  const join = (name: string) => (dir ? `${dir}/${name}` : name);

  if (missing) return <NotInMirror path={dir} why="The mirror has no folder of that name." />;
  return (
    <Page>
      <PageHeader crumbs={crumbsFor(dir)} eyebrow="Provenance" title={dir ? <span data-id="">{dir.split("/").pop()}</span> : "Source files"}
        lede={dir ? (DIR_LABEL[dir.split("/").pop()!] ?? undefined)
          : "The untouched stage-3 mirror, exactly as synced. Every page of this site is rendered from these JSON files — browse them, verify their checksums, download the originals."}
        actions={<CopyButton text={`corpus/stage3/${dir}`} className={btn}>Copy path</CopyButton>} />
      {!dir && <MirrorCommit className="-mt-4 mb-6" />}

      {list.isLoading ? <Loading label="Reading directory…" />
        : list.isError ? (
          <div className="space-y-4">
            <ErrorState error={list.error} />
            <p className="text-sm text-muted">The directory listing for this folder is not available. If you know a file’s path you can still open it directly, e.g. <Link className="text-accent underline" to={to.source("letters/LTR_19730109_MR_ROBERT_KEENE_001.json")} data-id="">letters/LTR_19730109_MR_ROBERT_KEENE_001.json</Link>.</p>
          </div>
        ) : (
          <>
            {(list.data!.files.length + list.data!.dirs.length > 12) && (
              <div className="mb-4"><SearchBox value={q} onChange={setQ} label="Filter this folder" placeholder={`Filter ${nf(list.data!.files.length || list.data!.dirs.length)} entries by name…`} /></div>
            )}
            {here?.totalFiles != null && list.data!.dirs.length > 0 && (
              <p className="mb-4 text-sm text-muted"><Fig k={`tree.${dir || "_root"}.files`} v={here.totalFiles} className="text-ink" /> files{here.totalBytes != null ? <> · <span className="tabular-nums" data-id="">{fmtBytes(here.totalBytes)}</span></> : null} in {dir ? "this folder and its sub-folders" : "the mirror"}.</p>
            )}
            {dirs.length > 0 && (
              <ul className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {dirs.map((d0) => { const info = tree.data?.get(join(d0.name)); const d = { ...d0, count: d0.count ?? info?.totalFiles ?? null, size: d0.size ?? info?.totalBytes ?? null }; return (
                  <li key={d.name}>
                    <Link to={to.source(join(d.name))} className="card group flex h-full items-start gap-3 p-4 transition-colors hover:border-accent/60">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><Folder aria-hidden className="size-5" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-sm text-ink group-hover:text-accent" data-id="">{d.name}/</span>
                        {DIR_LABEL[d.name] && <span className="mt-0.5 block text-xs text-muted">{DIR_LABEL[d.name]}</span>}
                        {(d.count != null || d.size != null) && <span className="mt-1 block text-xs text-faint">{d.count != null ? <><Fig k={`tree.${join(d.name)}.files`} v={d.count} /> files</> : ""}{d.count != null && d.size != null ? " · " : ""}{d.size != null ? <span className="tabular-nums" data-id="">{fmtBytes(d.size)}</span> : ""}</span>}
                      </span>
                      <ChevronRight aria-hidden className="mt-1 size-4 shrink-0 text-faint group-hover:text-accent" />
                    </Link>
                  </li>
                ); })}
              </ul>
            )}
            {list.data!.files.length > 0 && (
              <>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted" aria-live="polite">
                  <span><Fig k="dir.shown" v={files.length} className="text-ink" />{f ? <> of <Fig k="dir.files" v={list.data!.files.length} /></> : null} files</span>
                  {total > 0 && <span className="tabular-nums" data-id="">{fmtBytes(total)} in this folder</span>}
                </div>
                {files.length === 0 ? <div className="card"><Empty>No file name contains “{q.trim()}”.</Empty></div> : <FileRows items={files} dir={dir} />}
              </>
            )}
            {list.data!.files.length === 0 && list.data!.dirs.length === 0 && <div className="card"><Empty>This folder is empty.</Empty></div>}
          </>
        )}
    </Page>
  );
}

/* ------------------------------------------------------------------ file */

interface Loaded { bytes: number; raw: ArrayBuffer; text: string; json: unknown; parseError: string | null; sha: string | null }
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
  return { bytes: buf.byteLength, raw: buf, text, json, parseError, sha };
}

/** "Download original": saves the bytes this page received — and hashed — under the file's name. No second request,
 *  so the download needs no pass cookie (a browser that refuses it, a pass that ran out: request A15-13) and is exactly
 *  the file whose SHA-256 is shown. */
function saveBytes(raw: ArrayBuffer, name: string) {
  const href = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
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

/** An address that names nothing in the mirror: say so, offer only what works (finding A6a-15). */
function NotInMirror({ path, why }: { path: string; why?: ReactNode }) {
  const parts = path.split("/");
  // the nearest folder above that is a real path of the mirror
  const parent = isMirrorPath(path) ? parts.slice(0, -1).join("/") : "";
  useEffect(() => { document.title = "Not in the mirror — Vāṇī Atlas"; }, []);
  return (
    <Page>
      <PageHeader crumbs={[{ label: "Source files", to: to.source() }, { label: "Not found" }]} eyebrow="Source files" title="No such file in the mirror" />
      <div className="card p-5 sm:p-6">
        <p className="text-muted">The source browser shows the files of the stage-3 mirror and nothing else. <code className="break-all font-mono text-sm text-ink" data-id="">{path}</code> is not one of them.</p>
        {why && <div className="mt-2 text-sm text-faint">{why}</div>}
        <Link className="btn btn-sm mt-4 max-sm:h-11" to={to.source(parent)}><Folder aria-hidden className="size-4" />Browse {parent || "the source files"}</Link>
      </div>
    </Page>
  );
}

function FileView({ path }: { path: string }) {
  const tree = useTree();
  // a file whose folder the mirror does not have is not looked for at all
  const known = tree.data ? tree.data.has(path.split("/").slice(0, -1).join("/")) : null;
  const file = useQuery({ queryKey: ["rawfile", path], queryFn: () => loadFile(path), enabled: known !== false && !tree.isLoading, staleTime: Infinity, gcTime: 5 * 60_000, retry: false });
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

  if (known === false) return <NotInMirror path={path} why={<>The mirror has no folder <code className="font-mono" data-id="">{parent || "/"}</code>.</>} />;
  if (file.isError) return <NotInMirror path={path} why={String((file.error as Error | null)?.message ?? "").startsWith("404") ? undefined : <ErrorState error={file.error} />} />;

  return (
    <Page>
      <PageHeader crumbs={crumbsFor(path)} eyebrow="Source file · shown unaltered" title={<span className="break-all font-mono text-2xl sm:text-3xl" data-id="">{name}</span>} />

      {/* one row of actions (R12 — finding A6a-38): the rendered page first; on a phone the lesser actions show their
          icon only, and "Containing folder" is left to the breadcrumb */}
      {d && (
        <div className="flex flex-wrap gap-2 max-sm:-mx-4 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-4 max-sm:py-1 max-sm:[scrollbar-width:none] max-sm:*:shrink-0 max-sm:[&::-webkit-scrollbar]:hidden">
          {page && <Link to={page} className="btn btn-primary max-sm:h-11"><ExternalLink aria-hidden className="size-4" />Open rendered page</Link>}
          <a href={url} download={name} onClick={(e) => { if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); saveBytes(d.raw, name); }} className={cn(btn, iconOnPhone)} aria-label="Download original" title="Download original"><Download aria-hidden className="size-4" /><span className="max-sm:sr-only">Download original</span></a>
          <CopyButton text={path} className={cn(btn, iconOnPhone)} label="Copy path"><span className="max-sm:sr-only">Copy path</span></CopyButton>
          <a href={url} target="_blank" rel="noreferrer" className={cn(btn, iconOnPhone)} aria-label="Raw URL (opens in a new tab)" title="Raw URL"><ExternalLink aria-hidden className="size-4" /><span className="max-sm:sr-only">Raw URL</span></a>
          <Link to={to.source(parent)} className={cn(btn, "max-sm:hidden")}><Folder aria-hidden className="size-4" />Containing folder</Link>
        </div>
      )}

      {!d ? <Loading label="Fetching the original file…" />
        : (
          <>
            <dl className="card mt-5 grid grid-cols-1 gap-x-6 gap-y-4 p-5 sm:grid-cols-[auto_auto_minmax(0,1fr)]">
              <div><dt className="label">Size</dt><dd className="mt-1 font-display text-xl tabular-nums" data-fig-text="file.bytes" data-value={d.bytes}>{fmtBytes(d.bytes)}<span className="ml-2 font-sans text-xs text-faint">{nf(d.bytes)} bytes</span></dd></div>
              <div><dt className="label">{Array.isArray(d.json) ? "Items" : "Top-level keys"}</dt><dd className="mt-1 font-display text-xl tabular-nums" data-fig-text="file.keys" data-value={topKeys ?? ""}>{topKeys != null ? nf(topKeys) : "—"}</dd></div>
              <div className="min-w-0">
                <dt className="label flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-success" />SHA-256 · computed in your browser</dt>
                <dd className="mt-1 flex flex-wrap items-center gap-2">
                  {d.sha
                    ? <><code className="break-all font-mono text-xs text-ink sm:text-sm" data-id="">{d.sha}</code><CopyButton text={d.sha} label="Copy SHA-256" className="btn btn-sm max-sm:h-11">Copy</CopyButton></>
                    : <span className="text-sm text-muted">Unavailable — the Web Crypto API needs a secure (https) context.</span>}
                </dd>
                <dd className="mt-1.5 text-xs text-muted">Verify the download yourself: <code className="rounded bg-raised px-1.5 py-0.5 font-mono" data-id="">sha256sum {name}</code></dd>
                {d.sha && <dd><Verify path={path} sha={d.sha} /></dd>}
              </div>
            </dl>
            <MirrorCommit className="mt-3" />

            {/* the stage 4 file(s) made from this stage 3 file (pipeline feature); renders nothing for other paths, or until that feature exists */}
            <Stage4Pair path={path} className="mt-4" />

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
              <Tabs idBase="srcview" aria-label="View" value={view} onChange={setView}
                tabs={[{ id: "tree", label: "Tree" }, { id: "raw", label: "Raw text" }]} />
              {view === "tree" && !d.parseError && (
                <div className="flex gap-2 text-sm">
                  <button type="button" className={btn} onClick={() => { setDepth(Math.min(depth + 1, 6)); setGen(gen + 1); }}>Expand a level</button>
                  <button type="button" className={btn} onClick={() => { setDepth(1); setGen(gen + 1); }}>Collapse</button>
                </div>
              )}
            </div>

            {(["tree", "raw"] as const).map((tab) => (
              <TabPanel key={tab} idBase="srcview" id={tab} active={view === tab} className="card mt-3 p-4 sm:p-5">
                {tab === "tree" && !d.parseError
                  ? <JsonTree key={`${path}:${gen}`} value={d.json} depth={depth} />
                  : (
                    <>
                      {d.parseError && <p className="mb-3 text-sm text-danger">This file is not valid JSON ({d.parseError}); showing the raw text.</p>}
                      <pre tabIndex={0} role="region" aria-label="Raw text of the file" className="scrollbar-thin max-h-[75vh] overflow-auto whitespace-pre-wrap break-words font-mono text-[13px] leading-6 text-ink" data-id="">{rawAll ? d.text : d.text.slice(0, RAW_CLIP)}</pre>
                      {!rawAll && d.text.length > RAW_CLIP && <button type="button" className={cn(btn, "mt-3")} onClick={() => setRawAll(true)}>Show the remaining <span data-fig-text="file.remainingChars" data-value={d.text.length - RAW_CLIP}>{nf(d.text.length - RAW_CLIP)}</span> characters</button>}
                    </>
                  )}
              </TabPanel>
            ))}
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
  if (!isMirrorPath(path)) return <NotInMirror path={path} why="An address with “..”, “.”, an empty part or a character a file name of the mirror never has points outside the mirror; nothing was fetched." />;
  return /\.json$/i.test(path) ? <FileView path={path} /> : <DirView dir={path} />;
}
