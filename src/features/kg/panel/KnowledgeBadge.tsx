/* A tiny inline marker for list rows: "this item has a knowledge layer" — sparkle + number of key points.
   Lazy: the unit digest is fetched only after the row has stayed near the viewport for a moment (so fast
   scrolling through a virtualised list fetches nothing). Renders nothing when the item has no knowledge layer.
   Deliberately not a link — rows are usually links themselves. */
import { useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useKgUnit, type KgKind } from "@/lib/kg";
import { cn } from "@/lib/cn";
import { useNear } from "./kgview";

export function KnowledgeBadge({ kind, id, className }: { kind: KgKind; id: string; className?: string }) {
  return <Badge key={`${kind}/${id}`} kind={kind} id={id} className={className} />;
}

function Badge({ kind, id, className }: { kind: KgKind; id: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  // already fetched (or known to be missing) in this session → no need to wait for the observer
  const state = useQueryClient().getQueryState(["kg", `unit/${kind}/${id}.json`]);
  const missing = state?.status === "error";       // found missing earlier: do not ask again
  const near = useNear(ref, "120px", 220);
  const go = !missing && (state !== undefined || near);
  const q = useKgUnit(go ? kind : undefined, go ? id : undefined);

  if (missing || q.isError) return null;
  if (!q.data) return <span ref={ref} aria-hidden className="inline-block size-px align-middle" />;

  const parts = Array.isArray(q.data.parts) ? q.data.parts : [];
  const points = parts.reduce((n, p) => n + (Array.isArray(p?.claims) ? p.claims.length : 0), 0);
  const any = points > 0 || parts.some((p) => (p?.concepts?.length ?? 0) + (p?.summary?.length ?? 0) + (p?.questions?.length ?? 0) > 0);
  if (!any) return null;
  const label = points > 0 ? `Knowledge layer: ${points} key point${points === 1 ? "" : "s"} (AI-extracted, pending review)` : "Knowledge layer available (AI-extracted, pending review)";
  return (
    <span title={label} className={cn("inline-flex shrink-0 items-center gap-0.5 align-middle text-[11px] font-medium leading-none tabular-nums text-accent", className)}>
      <Sparkles aria-hidden className="size-3" />
      {points > 0 && <span aria-hidden>{points}</span>}
      <span className="sr-only">{label}</span>
    </span>
  );
}
