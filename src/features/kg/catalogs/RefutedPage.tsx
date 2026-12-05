import { Scale } from "lucide-react";
import { Inline } from "@/components/RichText";
import { ExplorerShell, useExplorer } from "./Explorer";
import { CardFoot, CardShell, Eyebrow, VirtualGrid, soft, useCatalogCtx } from "./parts";
import type { Row } from "./lib";

/** A debate card: the view on the left, the reply on the right, the scale between them. Both sides are AI summaries. */
export function DebateCard({ row }: { row: Row }) {
  const { it } = row;
  const { domain } = useCatalogCtx();
  const extra = (it.extra ?? []).map((e) => String(e ?? "").trim()).filter(Boolean);
  const holders = extra.filter((e) => e.length <= 90);
  const notes = extra.filter((e) => e.length > 90);
  return (
    <CardShell className="overflow-hidden !p-0">
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_auto_minmax(0,6fr)]">
        <section className="bg-letters/[0.07] p-4 sm:p-6" aria-label="The view">
          <Eyebrow className="text-letters">The view<span className="font-normal normal-case tracking-normal text-faint">· {domain(row.shard)}</span></Eyebrow>
          <h3 className="mt-2 text-balance font-display text-xl font-semibold leading-snug text-ink [overflow-wrap:anywhere] sm:text-[1.4rem]">{soft(it.title)}</h3>
          {holders.length > 0 && <p className="mt-3 text-sm text-muted [overflow-wrap:anywhere]"><span className="text-[11px] font-semibold uppercase tracking-wider text-faint">Held by </span>{holders.join(" · ")}</p>}
          {notes.map((n, i) => <p key={i} className="mt-2 font-serif text-[0.98rem] leading-relaxed text-muted"><Inline text={n} /></p>)}
        </section>
        <div className="relative grid h-px place-items-center bg-line md:h-auto md:w-px" aria-hidden>
          <span className="absolute grid size-9 place-items-center rounded-full border border-line bg-surface text-muted shadow-sm"><Scale className="size-4" /></span>
        </div>
        <section className="p-4 pt-7 sm:p-6 sm:pt-8 md:pl-9 md:pt-6" aria-label="The reply">
          <Eyebrow className="text-lectures">The reply</Eyebrow>
          {it.text
            ? <p className="mt-2 font-serif text-[1.06rem] leading-relaxed text-ink"><Inline text={it.text} /></p>
            : <p className="mt-2 text-sm text-muted">No summary of the reply was extracted — read the passage itself.</p>}
          <p className="mt-2 text-xs text-faint">A summary of how the passage answers this view, not its wording.</p>
        </section>
      </div>
      <div className="border-t border-line p-4 sm:px-6"><CardFoot row={row} className="!mt-0" cta="Read the reply in the source" /></div>
    </CardShell>
  );
}

export default function RefutedPage() {
  const ex = useExplorer("refuted");
  return (
    <ExplorerShell ex={ex} card={(r) => <DebateCard row={r} />} placeholder="Filter views… try “impersonal”, “chance”, “void”">
      <div className="mx-auto max-w-5xl">
        <VirtualGrid key={ex.viewKey} items={ex.view.list} gap={20} getKey={(r) => r.id}
          estimate={(r) => 300 + Math.ceil((r.it.text?.length ?? 0) / 55) * 28} render={(r) => <DebateCard row={r} />} />
      </div>
    </ExplorerShell>
  );
}
