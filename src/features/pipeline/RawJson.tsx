/**
 * Lazy viewer for one raw stage 4 file: fetched only when opened, shown as a collapsible tree, with copy and download.
 * E-mail addresses in a file are withheld on screen, in Copy and in Download (./redact.ts, audit A8b-02), and so are user
 * names in file paths and the keys the sync lists as private in public/index/privacy.json (A8b-24); the mirror is unchanged.
 */
import { memo, useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight, Copy, Download, EyeOff, FileX } from "lucide-react";
import { Spinner } from "@/components/ui";
import { cn } from "@/lib/cn";
import { getJSON, indexUrl } from "@/lib/data";
import { s4Bytes, type S4File } from "@/lib/stage4";
import { SELECT } from "./parts";
import { s4Redact, type S4Withheld } from "./redact";

const PAGE = 100;   // children shown per step in a big array / object
const LONG = 300;   // longer strings are clipped until asked for

/**
 * Keys whose whole value the viewer withholds, as the sync lists them for stage 4 (public/index/privacy.json, written by
 * scripts/mirror_tool.py; A8b-24). Without the file (an older index) the list is empty: e-mail addresses and user names
 * in paths are withheld by pattern all the same.
 */
interface PrivacyReport { stages?: { stage4?: { hideKeys?: string[] } } }
async function fetchHideKeys(): Promise<string[]> {
  try {
    const r = await getJSON<PrivacyReport>(indexUrl("privacy.json"));
    const k = r?.stages?.stage4?.hideKeys;
    return Array.isArray(k) ? k.filter((x): x is string => typeof x === "string" && x !== "") : [];
  } catch { return []; }
}

/** The file as the viewer hands it out: private data withheld from the tree, the copied text and the download. */
async function fetchRaw(url: string): Promise<{ text: string; value: unknown; withheld: S4Withheld[] }> {
  const [r, hideKeys] = await Promise.all([fetch(url), fetchHideKeys()]);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const text = await r.text();
  // A static host may answer an unknown path with the app's own HTML: anything that is not JSON counts as "not served here".
  try { return s4Redact(text, hideKeys); } catch { throw new Error("not JSON"); }
}

/**
 * Save the text the viewer holds as a file. Download always comes from memory: what was withheld stays withheld (A8b-02),
 * and no second request is made, so it works without the pass cookie (A15-13).
 */
function saveText(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.hidden = true;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const WITHHELD_WORDS: Record<S4Withheld["kind"], [string, string]> = {
  email: ["an e-mail address", "e-mail addresses"],
  user: ["a user name in a file path", "user names in file paths"],
  hidden: ["a value the sync lists as private", "values the sync lists as private"],
};

function WithheldNote({ withheld }: { withheld: S4Withheld[] }) {
  const fields = [...new Set(withheld.map((w) => w.key).filter(Boolean))];
  const parts = (["email", "user", "hidden"] as const).map((k) => {
    const n = withheld.filter((w) => w.kind === k).length;
    return n === 0 ? null : n === 1 ? WITHHELD_WORDS[k][0] : `${n.toLocaleString("en-US")} ${WITHHELD_WORDS[k][1]}`;
  }).filter((x): x is string => !!x);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0] ?? "";
  const what = `${list.charAt(0).toUpperCase()}${list.slice(1)} in this file ${withheld.length === 1 ? "is" : "are"}`;
  return (
    <p role="note" className="mb-2 flex items-start gap-1.5 text-xs text-muted">
      <EyeOff aria-hidden className="mt-px size-3.5 shrink-0 text-faint" />
      <span>
        {what} withheld here, in Copy and in Download
        {fields.length > 0 && <> (field{fields.length === 1 ? "" : "s"} {fields.map((f, i) => <span key={f}>{i > 0 && ", "}<code className="font-mono">{f}</code></span>)})</>}.
      </span>
    </p>
  );
}

function Scalar({ v }: { v: unknown }) {
  const [all, setAll] = useState(false);
  if (v === null) return <span className="italic text-faint">null</span>;
  if (typeof v === "number") return <span className="text-chart-1">{String(v)}</span>;
  if (typeof v === "boolean") return <span className="text-chart-7">{String(v)}</span>;
  if (typeof v !== "string") return <span className="text-muted">{String(v)}</span>;
  const s = JSON.stringify(v);
  if (s.length <= LONG) return <span className="text-chart-3">{s}</span>;
  return (
    <span className="text-chart-3">{all ? s : s.slice(0, LONG)}{!all && <span className="text-faint">…</span>}
      <button type="button" onClick={() => setAll(!all)} className="ml-2 rounded border border-line px-1.5 font-sans text-xs text-muted hover:text-accent">
        {all ? "collapse" : `show all ${s.length.toLocaleString("en-US")} characters`}
      </button>
    </span>
  );
}

const Node = memo(function Node({ k, v, level, depth, comma }: { k?: string; v: unknown; level: number; depth: number; comma: boolean }) {
  const isArr = Array.isArray(v), isObj = v !== null && typeof v === "object";
  const [open, setOpen] = useState(level < depth);
  const [limit, setLimit] = useState(PAGE);
  const key = k != null ? <><span className="text-ink">{JSON.stringify(k)}</span><span className="text-faint">: </span></> : null;
  if (!isObj) return <div className="whitespace-pre-wrap break-words pl-5">{key}<Scalar v={v} />{comma && <span className="text-faint">,</span>}</div>;
  const keys = isArr ? null : Object.keys(v as object);
  const size = isArr ? (v as unknown[]).length : keys!.length;
  const [l, r] = isArr ? ["[", "]"] : ["{", "}"];
  if (size === 0) return <div className="pl-5">{key}<span className="text-faint">{l}{r}{comma ? "," : ""}</span></div>;
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="group flex w-full items-start rounded text-left outline-none hover:bg-raised/60 focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronRight aria-hidden className={cn("mt-1 size-4 shrink-0 text-faint transition-transform group-hover:text-accent", open && "rotate-90")} />
        <span className="ml-1 min-w-0 break-words">
          {key}<span className="text-faint">{l}</span>
          {!open && <><span className="mx-1.5 rounded bg-raised px-1.5 font-sans text-xs text-muted">{size.toLocaleString("en-US")} {isArr ? (size === 1 ? "item" : "items") : size === 1 ? "key" : "keys"}</span><span className="text-faint">{r}{comma ? "," : ""}</span></>}
        </span>
      </button>
      {open && (
        <>
          <div className="ml-2 border-l border-line pl-3">
            {(isArr ? (v as unknown[]).slice(0, limit) : keys!.slice(0, limit)).map((item, i) => (isArr
              ? <Node key={i} v={item} level={level + 1} depth={depth} comma={i < size - 1} />
              : <Node key={item as string} k={item as string} v={(v as Record<string, unknown>)[item as string]} level={level + 1} depth={depth} comma={i < size - 1} />))}
            {size > limit && (
              <button type="button" onClick={() => setLimit(limit + PAGE * 5)} className="my-1 ml-5 rounded-full border border-line px-3 py-0.5 font-sans text-xs text-muted hover:border-accent/60 hover:text-accent">
                Show more — {(size - limit).toLocaleString("en-US")} of {size.toLocaleString("en-US")} remaining
              </button>
            )}
          </div>
          <div className="pl-5 text-faint">{r}{comma ? "," : ""}</div>
        </>
      )}
    </div>
  );
});

function CopyButton({ text, label, done = "Copied" }: { text: string; label: string; done?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState("ok"); } catch { setState("fail"); }
    window.setTimeout(() => setState("idle"), 1800);
  };
  return (
    <button type="button" onClick={copy} className="btn btn-sm max-sm:h-11">
      {state === "ok" ? <Check aria-hidden className="size-3.5 text-success" /> : <Copy aria-hidden className="size-3.5" />}
      <span aria-live="polite">{state === "ok" ? done : state === "fail" ? "Copy not allowed" : label}</span>
    </button>
  );
}

/**
 * One raw stage 4 file. Closed, it costs nothing; opened, it fetches the file from STAGE4_BASE.
 * When the file is not served here (stage 4 is not part of the build) the repository path is shown instead — never a broken link.
 */
export function RawJson({ file, defaultOpen = false, className }: { file: S4File; defaultOpen?: boolean; className?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  const [depth, setDepth] = useState(1);
  const panel = useId();
  const q = useQuery({ queryKey: ["stage4raw", file.url], queryFn: () => fetchRaw(file.url), enabled: open, staleTime: Infinity, gcTime: 5 * 60_000, retry: 0 });
  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)} className="btn btn-sm max-sm:h-11">
          <ChevronRight aria-hidden className={cn("size-3.5 transition-transform", open && "rotate-90")} /> {open ? "Hide raw JSON" : "View raw JSON"}
        </button>
        {open && q.data && (
          <>
            <CopyButton text={q.data.text} label="Copy JSON" />
            <button type="button" onClick={() => saveText(q.data!.text, file.name)} className="btn btn-sm max-sm:h-11"><Download aria-hidden className="size-3.5" /> Download</button>
            <label className="ml-auto inline-flex items-center gap-1.5 text-xs text-muted">Expand
              <select value={depth} onChange={(e) => setDepth(Number(e.target.value))} className={SELECT}>
                <option value={1}>1 level</option><option value={2}>2 levels</option><option value={3}>3 levels</option>
              </select>
            </label>
          </>
        )}
      </div>
      <div id={panel} hidden={!open} className="mt-2">
        {open && q.isLoading && <div role="status" className="flex items-center gap-2 py-3 text-sm text-muted"><Spinner /> Loading {file.name} ({s4Bytes(file.bytes)})…</div>}
        {open && q.isError && (
          <div role="note" className="flex items-start gap-3 rounded-xl border border-line bg-raised/50 p-3 text-sm text-muted">
            <FileX aria-hidden className="mt-0.5 size-4 shrink-0 text-faint" />
            <div className="min-w-0">
              <p className="text-ink">The raw file is not served from this site.</p>
              <p className="mt-0.5">The knowledge files take several gigabytes and are kept out of the site. This one is in the source repository at:</p>
              <p className="mt-1.5 break-all font-mono text-[0.8125rem] text-ink">{file.repoPath}</p>
              <div className="mt-2"><CopyButton text={file.repoPath} label="Copy path" /></div>
            </div>
          </div>
        )}
        {open && q.data && q.data.withheld.length > 0 && <WithheldNote withheld={q.data.withheld} />}
        {open && q.data && (
          <div className="scrollbar-thin max-h-[34rem] overflow-auto rounded-xl border border-line bg-surface p-3 font-mono text-[13px] leading-6 text-ink">
            <Node key={depth} v={q.data.value} level={0} depth={depth} comma={false} />
          </div>
        )}
      </div>
    </div>
  );
}
