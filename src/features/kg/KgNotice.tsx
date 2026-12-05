import { Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
/** The one AI notice of the site (design ruling R8): every screen that shows stage-4 knowledge carries it, in exactly one of
    two wordings — the full sentence, or the compact "AI-extracted, pending review" — and in this one box style. */
export function KgNotice({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <div role="note" className={cn("flex items-start gap-2 rounded-xl border border-line bg-accent-soft/40 px-3 py-2 text-xs text-muted", className)}>
      <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent" />
      <span>{compact ? "AI-extracted, pending review" : "Study aid: these concepts, claims and summaries were extracted by AI from the source texts and are still pending review by senior devotees. Always read the original text, linked beside every item."}</span>
    </div>
  );
}
