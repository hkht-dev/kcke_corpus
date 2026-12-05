/* Panels owned by one feature, mounted on another feature's pages. Each one is lazy-loaded and sits behind its own
   error boundary, so a failure (or a missing chunk) over there never takes the host page down with it, and none of
   them is in the host page's bundle. All of them render nothing until they have something to show. */
import { Component, lazy, Suspense, useCallback, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { KgKind } from "@/lib/kg";
import { cn } from "@/lib/cn";

class Boundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(prev: { resetKey: string }) { if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false }); }
  componentDidCatch(error: unknown) { console.warn("[guarded] optional panel failed to render", error); }
  render() { return this.state.failed ? null : this.props.children; }
}
const guard = (resetKey: string, el: ReactNode, fallback: ReactNode = null) => <Boundary resetKey={resetKey}><Suspense fallback={fallback}>{el}</Suspense></Boundary>;

const RelatedVersesLazy = lazy(() => import("@/features/network/RelatedVerses").then((m) => ({ default: m.RelatedVerses })));
const KnowledgePanelLazy = lazy(() => import("@/features/kg/panel/KnowledgePanel").then((m) => ({ default: m.KnowledgePanel })));
const KnowledgeBadgeLazy = lazy(() => import("@/features/kg/panel/KnowledgeBadge").then((m) => ({ default: m.KnowledgeBadge })));
const EmbedButtonLazy = lazy(() => import("@/features/embed/EmbedButton").then((m) => ({ default: m.EmbedButton })));

/** "Often quoted together" — co-cited verses (network feature). */
export const RelatedVerses = ({ id, className }: { id: string; className?: string }) => guard(`rv:${id}`, <RelatedVersesLazy id={id} className={className} />);
/** The knowledge-graph layer of a verse ("v"), talk ("l"), letter ("t") or prose chapter ("b") (kg feature). */
export const KnowledgePanel = ({ kind, id, className }: { kind: KgKind; id: string; className?: string }) => guard(`kg:${kind}:${id}`, <KnowledgePanelLazy kind={kind} id={id} className={className} />);
/**
 * The knowledge panel with its place kept. The panel itself draws nothing until its data has arrived, and then opens as
 * a one-line bar — which pushes everything under it down by its own height. Here the height of that bar is held from
 * the start and given up only once the answer is known: the bar takes the place, or (no knowledge layer for this
 * unit, or an empty one) the slot closes without a trace. `className` (margins, width) goes on the slot.
 */
export function KnowledgeSlot({ kind, id, className }: { kind: KgKind; id: string; className?: string }) {
  const qc = useQueryClient();
  // the panel's own query (src/lib/kg.ts: ["kg", "unit/{kind}/{id}.json"]); watched here, never fetched here
  const status = useSyncExternalStore(
    useCallback((notify: () => void) => qc.getQueryCache().subscribe(notify), [qc]),
    () => qc.getQueryState(["kg", `unit/${kind}/${id}.json`])?.status,
    () => undefined,
  );
  const settled = status === "success" || status === "error";
  return <div data-kg-slot className={cn(className, settled ? "empty:hidden" : "min-h-[4.75rem] sm:min-h-[3.75rem]")}><KnowledgePanel kind={kind} id={id} /></div>;
}
/** Inline "has a knowledge layer" marker for list rows (kg feature). Not a link; fetches only once the row rests near the viewport. */
export const KnowledgeBadge = ({ kind, id, className }: { kind: KgKind; id: string; className?: string }) => guard(`kb:${kind}:${id}`, <KnowledgeBadgeLazy kind={kind} id={id} className={className} />);
/** "Embed" action (embed feature). */
export const EmbedButton = ({ kind, id, className }: { kind: string; id: string; className?: string }) => guard(`em:${kind}:${id}`, <EmbedButtonLazy kind={kind} id={id} className={className} />);

/* ---- stage 3 → stage 4 pipeline (pipeline feature) ----
   That feature is looked up with a glob instead of a plain import, so this file builds whether or not
   src/features/pipeline/index.ts exists: while it does not, the three components below render nothing. */
const pipeline = Object.values(import.meta.glob("/src/features/pipeline/index.ts"))[0] as (() => Promise<unknown>) | undefined;
const Nothing = () => null;
function fromPipeline<P extends object>(name: string): ComponentType<P> | null {
  if (!pipeline) return null;
  return lazy(async () => {
    const m = (await pipeline()) as Record<string, ComponentType<P> | undefined>;
    return { default: m[name] ?? (Nothing as ComponentType<P>) };
  });
}
/** v verse · l talk · t letter · b prose chapter · s song */
export type Stage4Kind = "v" | "l" | "t" | "b" | "s";
const Stage4CardLazy = fromPipeline<{ kind: Stage4Kind; id: string; className?: string }>("Stage4Card");
const Stage4PairLazy = fromPipeline<{ path: string; className?: string }>("Stage4Pair");
const PipelineTeaserLazy = fromPipeline<{ className?: string }>("PipelineTeaser");

/** "Does the stage 4 file of this text exist, and what is in it" card for an item page.
 *  `reserve`: hold the card's place (the size of its own loading state) while its code is still on the way. */
export const Stage4Card = ({ kind, id, className, reserve }: { kind: Stage4Kind; id: string; className?: string; reserve?: boolean }) =>
  (Stage4CardLazy && id ? guard(`s4:${kind}:${id}`, <Stage4CardLazy kind={kind} id={id} className={className} />, reserve ? <div aria-hidden className={cn("card min-h-[9.5rem]", className)} /> : null) : null);
/** The stage 4 file(s) made from one stage 3 mirror file; `path` is relative to the stage 3 root ("verses/BG/BG_2_13.json"). */
export const Stage4Pair = ({ path, className }: { path: string; className?: string }) =>
  (Stage4PairLazy && path ? guard(`s4p:${path}`, <Stage4PairLazy path={path} className={className} />) : null);
/** Stage 3 → stage 4 coverage teaser for the home page. */
export const PipelineTeaser = ({ className }: { className?: string }) =>
  (PipelineTeaserLazy ? guard("s4:teaser", <PipelineTeaserLazy className={className} />) : null);
