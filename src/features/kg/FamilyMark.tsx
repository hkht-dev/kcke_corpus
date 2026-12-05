import { cn } from "@/lib/cn";
import { markPath, type ConceptFamily } from "./panel/kgview";
/** The mark of a concept family — its hue AND its shape (see the encoding in panel/kgview.ts) — for legends, chips
    and tooltips. Decorative: the family is always named in text beside it. */
export function FamilyMark({ fam, size = 10, className }: { fam: Pick<ConceptFamily, "shape" | "css">; size?: number; className?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="-8 -8 16 16" className={cn("shrink-0", className)}>
      <path d={markPath(fam.shape, 5.2)} fill={fam.css} transform={fam.shape === "triangle" ? "translate(0 1.9)" : undefined} />
    </svg>
  );
}
