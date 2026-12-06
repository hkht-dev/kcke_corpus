/** "Embed" action for an item page: opens a dialog with a live preview, options and copyable snippets.
 *  Stable export: EmbedButton({ kind, id, className? }) with kind: verse | letter | talk.
 *  While the library is private (the access gate is on) it renders nothing: a card placed on another website could
 *  show its visitors only a sign-in notice, and the copy-paste code would carry the passage itself outside the lock
 *  (open decision 7, HANDOFF.md §8). An open build keeps the whole feature. /embed says the same (EmbedPage). */
import { Component, lazy, Suspense, useState, type ReactNode } from "react";
import { Code2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { canonVerseId, type EmbedTarget } from "./lib";
import { accessRequired } from "@/features/me/access";

const loadDialog = () => import("./EmbedDialog");
const EmbedDialog = lazy(loadDialog);

export type EmbedButtonKind = "verse" | "letter" | "talk";

/** A talk id may carry its segment ("750203_MW_HONOLULU#S03"); a few older kind names are accepted as aliases. */
function toTarget(kind: string, id: string, seg?: number | null): EmbedTarget | null {
  if (!id) return null;
  if (kind === "verse") return { kind: "verse", id: canonVerseId(id) ?? id };
  if (kind === "letter") return { kind: "letter", id };
  if (kind === "talk" || kind === "lecture" || kind === "lecture-segment" || kind === "conversation" || kind === "qa") {
    const m = id.match(/^(.*?)#S?0*(\d+)$/i);
    return { kind: "talk", id: m ? m[1] : id, seg: seg ?? (m ? parseInt(m[2], 10) : null) };
  }
  return null;
}

/** If the dialog's code cannot be loaded (offline, stale deploy) the page underneath keeps working. */
class Quiet extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function EmbedButton({ kind, id, seg, className }: { kind: EmbedButtonKind | (string & {}); id: string; seg?: number | null; className?: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false); // the dialog chunk is fetched on first use and then kept for its exit animation
  const target = toTarget(kind, id, seg);
  if (!target || accessRequired) return null;
  const warm = () => { void loadDialog().catch(() => {}); };
  return (
    <>
      <button type="button" onClick={() => { setMounted(true); setOpen(true); }} onPointerEnter={warm} onFocus={warm}
        aria-haspopup="dialog" aria-expanded={open} title="Embed on your website or blog"
        className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-sm text-muted transition-colors hover:border-line-strong hover:text-ink max-sm:h-11", className)}>
        <Code2 aria-hidden className="size-4" /><span>Embed</span>
      </button>
      {mounted && (
        <Quiet key={`${target.kind}:${target.id}`} onError={() => { setOpen(false); setMounted(false); }}>
          <Suspense fallback={null}><EmbedDialog open={open} target={target} onClose={() => setOpen(false)} /></Suspense>
        </Quiet>
      )}
    </>
  );
}
