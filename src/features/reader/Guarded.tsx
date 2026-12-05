/* Panels owned by other features, mounted on reader pages. Each one is lazy-loaded and sits behind its own
   error boundary, so a failure (or a missing chunk) over there never takes the reading page down with it. */
import { Component, lazy, Suspense, type ReactNode } from "react";
import type { KgKind } from "@/lib/kg";

class Boundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(prev: { resetKey: string }) { if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false }); }
  componentDidCatch(error: unknown) { console.warn("[reader] optional panel failed to render", error); }
  render() { return this.state.failed ? null : this.props.children; }
}
const guard = (resetKey: string, el: ReactNode) => <Boundary resetKey={resetKey}><Suspense fallback={null}>{el}</Suspense></Boundary>;

const RelatedVersesLazy = lazy(() => import("@/features/network/RelatedVerses").then((m) => ({ default: m.RelatedVerses })));
const KnowledgePanelLazy = lazy(() => import("@/features/kg/panel/KnowledgePanel").then((m) => ({ default: m.KnowledgePanel })));
const EmbedButtonLazy = lazy(() => import("@/features/embed/EmbedButton").then((m) => ({ default: m.EmbedButton })));

/** "Often quoted together" — co-cited verses (network feature). */
export const RelatedVerses = ({ id, className }: { id: string; className?: string }) => guard(`rv:${id}`, <RelatedVersesLazy id={id} className={className} />);
/** The knowledge-graph layer of a verse ("v") or prose chapter ("b") (kg feature). */
export const KnowledgePanel = ({ kind, id, className }: { kind: KgKind; id: string; className?: string }) => guard(`kg:${kind}:${id}`, <KnowledgePanelLazy kind={kind} id={id} className={className} />);
/** "Embed" action (embed feature). */
export const EmbedButton = ({ kind, id, className }: { kind: string; id: string; className?: string }) => guard(`em:${kind}:${id}`, <EmbedButtonLazy kind={kind} id={id} className={className} />);
