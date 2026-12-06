import { Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
/** The one AI notice of the site (design ruling R8): every screen that shows stage-4 knowledge carries it, in exactly one of
    two wordings — the full sentence, or the compact "AI-extracted, pending review" — and in this one box style.
    `inline`: the compact wording in the same tinted box, one line high and part of the running text — for a place that
    takes no block, such as the closed bar of the knowledge panel, which is a button (review finding A5b-24). */
export function KgNotice({ className, compact, inline }: { className?: string; compact?: boolean; inline?: boolean }) {
  if (inline) {
    return (
      <span role="note" className={cn("inline-flex items-center gap-1 rounded-full border border-line bg-accent-soft/40 px-2 text-xs leading-4 text-muted", className)}>
        <Sparkles aria-hidden className="size-3 shrink-0 text-accent" />AI-extracted, pending review
      </span>
    );
  }
  return (
    <div role="note" className={cn("flex items-start gap-2 rounded-xl border border-line bg-accent-soft/40 px-3 py-2 text-xs text-muted", className)}>
      <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent" />
      <span>{compact ? "AI-extracted, pending review" : "Study aid: these concepts, claims and summaries were extracted by AI from the source texts and are still pending review by senior devotees. Always read the original text, linked beside every item."}</span>
    </div>
  );
}
