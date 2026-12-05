import { Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { noteText, type NavNote } from "./nav";

/** The caveat that travels with a menu group (the knowledge layer is AI-extracted and pending review), on one line. */
export function NoteChip({ note, className }: { note: NavNote; className?: string }) {
  return (
    <span role="note" className={cn("inline-flex items-center gap-1.5 rounded-full border border-line bg-accent-soft/40 px-2 py-0.5 text-[0.6875rem] font-medium leading-4 text-muted", className)}>
      <Sparkles aria-hidden className="size-3 shrink-0 text-accent" />{noteText(note)}
    </span>
  );
}
