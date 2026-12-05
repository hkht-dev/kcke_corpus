/** A live embed inside the site: a real iframe of the /embed/… route that sizes itself from the embed's height messages. */
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { DEFAULT_OPTS, HEIGHT_MSG, OPTS_MSG, embedSrc, optsQuery, targetKey, type EmbedOpts, type EmbedTarget } from "./lib";

export function EmbedPreview({ target, opts = DEFAULT_OPTS, title, lazy, className, onHeight }: {
  target: EmbedTarget; opts?: EmbedOpts; title: string; lazy?: boolean; className?: string; onHeight?: (h: number) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const key = targetKey(target);
  const [size, setSize] = useState<{ key: string; h: number } | null>(null);
  const height = size && size.key === key ? size.h : null;
  // The frame loads once per target; later option changes are pushed into it, so toggling never reloads or flickers.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const src = useMemo(() => embedSrc(target, opts, { fit: 1 }), [key]);
  const query = optsQuery(opts, target.kind, {}, true);
  const latest = useRef({ query, key, onHeight });
  latest.current = { query, key, onHeight };

  useEffect(() => {
    const on = (e: MessageEvent) => {
      const w = frame.current?.contentWindow;
      if (!w || e.source !== w || e.origin !== window.location.origin) return;
      const d = e.data as { type?: string; height?: unknown } | null;
      if (!d || d.type !== HEIGHT_MSG || typeof d.height !== "number") return;
      setSize({ key: latest.current.key, h: d.height });
      latest.current.onHeight?.(d.height);
      w.postMessage({ type: OPTS_MSG, query: latest.current.query }, window.location.origin); // the frame may have missed an earlier push
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);
  useEffect(() => {
    frame.current?.contentWindow?.postMessage({ type: OPTS_MSG, query }, window.location.origin);
  }, [query]);

  return (
    <div className={cn("relative transition-[height] duration-300 ease-out", className)} style={{ height: height ?? 220 }}>
      {height == null && (
        <div aria-hidden className="absolute inset-x-1.5 bottom-3 top-1.5 rounded-2xl border border-line bg-surface p-6">
          <div className="skeleton h-2.5 w-28 rounded-full bg-raised" />
          <div className="skeleton mt-3 h-5 w-2/5 rounded-full bg-raised" />
          <div className="mt-6 space-y-2.5">{[94, 86, 70].map((w) => <div key={w} className="skeleton h-3 rounded-full bg-raised" style={{ width: `${w}%` }} />)}</div>
        </div>
      )}
      <iframe key={key} ref={frame} src={src} title={title} loading={lazy ? "lazy" : undefined}
        className={cn("absolute inset-0 block size-full border-0 transition-opacity duration-300", height == null ? "opacity-0" : "opacity-100")}
        style={{ colorScheme: "light" }} />
    </div>
  );
}
