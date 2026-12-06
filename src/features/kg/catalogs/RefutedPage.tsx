import { Scale } from "lucide-react";
import { Inline } from "@/components/RichText";
import { ExplorerShell, useExplorer } from "./Explorer";
import { CardFoot, CardShell, CardTitle, Eyebrow, VirtualGrid, soft, useCatalogCtx } from "./parts";
import type { Row } from "./lib";

/** A debate card: the view on the left, the reply on the right, the scale between them. Both sides are AI summaries.
    No collection colours here (rose is letters, teal is talks): the view sits on the raised ground, the reply carries the accent rule. */
export function DebateCard({ row }: { row: Row }) {
  const { it } = row;
  const { domain } = useCatalogCtx();
  const extra = (it.extra ?? []).map((e) => String(e ?? "").trim()).filter(Boolean);
  const holders = extra.filter((e) => e.length <= 90);
  const notes = extra.filter((e) => e.length > 90);
  return (
    <CardShell className="overflow-hidden !p-0">
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_auto_minmax(0,6fr)]">
        {/* the two halves are groups, not page regions: a list of cards must not add two landmarks per card (review finding A9b-22) */}
        <div role="group" className="bg-raised/60 p-4 sm:p-6" aria-label="The view">
          <Eyebrow>The view<span className="font-normal normal-case tracking-normal text-faint">· {domain(row.shard)}</span></Eyebrow>
          {/* a view is a sentence: the reading serif (design rule R9) */}
          <CardTitle sentence className="mt-2 text-pretty">{soft(it.title)}</CardTitle>
          {holders.length > 0 && <p className="mt-3 text-sm text-muted [overflow-wrap:anywhere]"><span className="label">Held by </span>{holders.join(" · ")}</p>}
          {notes.map((n, i) => <p key={i} className="mt-2 font-serif text-base leading-relaxed text-muted"><Inline text={n} /></p>)}
        </div>
        <div className="relative grid h-px place-items-center bg-line md:h-auto md:w-px" aria-hidden>
          <span className="absolute grid size-9 place-items-center rounded-full border border-line bg-surface text-muted shadow-e1"><Scale className="size-4" /></span>
        </div>
        <div role="group" className="p-4 pt-7 sm:p-6 sm:pt-8 md:pl-9 md:pt-6" aria-label="The reply">
          <Eyebrow>The reply</Eyebrow>
          {it.text
            ? <p className="mt-2 border-l-2 border-accent pl-3.5 font-serif text-[1.0625rem] leading-relaxed text-ink"><Inline text={it.text} /></p>
            : <p className="mt-2 text-sm text-muted">No summary of the reply was extracted — read the passage itself.</p>}
          <p className="mt-2 text-xs text-faint">A summary of how the passage answers this view, not its wording.</p>
        </div>
      </div>
      <div className="border-t border-line p-4 sm:px-6"><CardFoot row={row} className="!mt-0" cta="Read the reply in the source" /></div>
    </CardShell>
  );
}

export default function RefutedPage() {
  const ex = useExplorer("refuted");
  return (
    <ExplorerShell ex={ex} card={(r) => <DebateCard row={r} />} placeholder="Filter views… try “impersonal”, “chance”, “void”">
      <div className="mx-auto max-w-4xl">
        <VirtualGrid key={ex.viewKey} items={ex.view.list} gap={20} getKey={(r) => r.id}
          estimate={(r) => 300 + Math.ceil((r.it.text?.length ?? 0) / 55) * 28} render={(r) => <DebateCard row={r} />} />
      </div>
    </ExplorerShell>
  );
}
