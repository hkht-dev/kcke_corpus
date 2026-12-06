import { memo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

const PAGE = 100;      // children rendered per "page" of a big array/object
const LONG = 320;      // strings longer than this are clipped until expanded

function Scalar({ v }: { v: unknown }) {
  const [all, setAll] = useState(false);
  if (v === null) return <span className="italic text-faint">null</span>;
  if (typeof v === "number") return <span className="text-chart-7">{String(v)}</span>;
  if (typeof v === "boolean") return <span className="text-chart-5">{String(v)}</span>;
  if (typeof v === "string") {
    const s = JSON.stringify(v);
    if (s.length <= LONG || all) {
      return (
        <span className="text-chart-6">{s}
          {s.length > LONG && <button type="button" onClick={() => setAll(false)} className="ml-2 rounded border border-line px-1.5 font-sans text-[11px] text-muted hover:text-accent max-sm:my-0.5 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-3 max-sm:text-xs">collapse</button>}
        </span>
      );
    }
    return (
      <span className="text-chart-6">{s.slice(0, LONG)}<span className="text-faint">…</span>
        <button type="button" onClick={() => setAll(true)} className="ml-2 rounded border border-line px-1.5 font-sans text-[11px] text-muted hover:text-accent max-sm:my-0.5 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-3 max-sm:text-xs">
          show all {s.length.toLocaleString("en-US")} chars
        </button>
      </span>
    );
  }
  return <span className="text-muted">{String(v)}</span>;
}

const Node = memo(function Node({ k, v, level, depth, comma }: { k?: string; v: unknown; level: number; depth: number; comma: boolean }) {
  const isArr = Array.isArray(v);
  const isObj = v !== null && typeof v === "object";
  const [open, setOpen] = useState(level < depth);
  const [limit, setLimit] = useState(PAGE);
  const key = k != null ? <><span className="text-chart-1">{JSON.stringify(k)}</span><span className="text-faint">: </span></> : null;

  if (!isObj) return <div className="whitespace-pre-wrap break-words pl-5">{key}<Scalar v={v} />{comma && <span className="text-faint">,</span>}</div>;

  const keys = isArr ? null : Object.keys(v as object);
  const size = isArr ? (v as unknown[]).length : keys!.length;
  const [l, r] = isArr ? ["[", "]"] : ["{", "}"];
  if (size === 0) return <div className="pl-5">{key}<span className="text-faint">{l}{r}{comma ? "," : ""}</span></div>;

  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="group flex w-full items-start rounded text-left hover:bg-raised/60 max-sm:min-h-11 max-sm:py-2.5">
        <ChevronRight className={cn("mt-1 size-4 shrink-0 text-faint transition-transform group-hover:text-accent", open && "rotate-90")} />
        <span className="ml-1 min-w-0 break-words">
          {key}<span className="text-faint">{l}</span>
          {!open && <><span className="mx-1.5 rounded bg-raised px-1.5 font-sans text-[11px] text-muted max-sm:text-xs">{size.toLocaleString("en-US")} {isArr ? (size === 1 ? "item" : "items") : (size === 1 ? "key" : "keys")}</span><span className="text-faint">{r}{comma ? "," : ""}</span></>}
        </span>
      </button>
      {open && (
        <>
          <div className="ml-2 border-l border-line pl-3">
            {(isArr ? (v as unknown[]).slice(0, limit) : keys!.slice(0, limit)).map((item, i) => (
              isArr
                ? <Node key={i} v={item} level={level + 1} depth={depth} comma={i < size - 1} />
                : <Node key={item as string} k={item as string} v={(v as Record<string, unknown>)[item as string]} level={level + 1} depth={depth} comma={i < size - 1} />
            ))}
            {size > limit && (
              <button type="button" onClick={() => setLimit(limit + PAGE * 5)} className="my-1 ml-5 rounded-full border border-line px-3 py-0.5 font-sans text-xs text-muted hover:border-accent/60 hover:text-accent max-sm:min-h-11">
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

/**
 * Lightweight collapsible JSON viewer. Nothing below a collapsed node is rendered, big arrays/objects are paged and
 * long strings are clipped, so even the ~1 MB lecture files open instantly. Change `depth` (with a new `key`) to re-expand.
 * On phones every row and button is itself 44 px high (R12): .touch-target cannot be used here, the tree scrolls
 * sideways and would cut its area off.
 */
export function JsonTree({ value, depth = 1, className }: { value: unknown; depth?: number; className?: string }) {
  return (
    <div className={cn("overflow-x-auto font-mono text-[13px] leading-6 text-ink", className)} data-id="">
      <Node v={value} level={0} depth={depth} comma={false} />
    </div>
  );
}
