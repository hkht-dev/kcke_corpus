import { Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
/** Standing notice for every screen that shows stage-4 knowledge: machine-extracted, pending review. */
export function KgNotice({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <div role="note" className={cn("flex items-start gap-2 rounded-xl border border-line bg-accent-soft/40 px-3 py-2 text-xs text-muted", className)}>
      <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent" />
      <span>{compact ? "Study aid · machine-extracted, pending review." : "Study aid: these concepts, claims and summaries were extracted by AI from the source texts and are still pending review by senior devotees. Always read the original text, linked beside every item."}</span>
    </div>
  );
}
