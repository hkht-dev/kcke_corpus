import { Lightbulb } from "lucide-react";
import { Inline } from "@/components/RichText";
import { ExplorerShell, useExplorer } from "./Explorer";
import { CardFoot, CardShell, Eyebrow, VirtualGrid, soft, useCatalogCtx, useLanes } from "./parts";
import type { Row } from "./lib";

/** A gallery card: the analogy's name large, then what it is used to explain. The text is an AI summary, never a quotation. */
export function AnalogyCard({ row }: { row: Row }) {
  const { it } = row;
  const { domain } = useCatalogCtx();
  const illustrates = (it.extra ?? []).filter(Boolean);
  return (
    <CardShell className="overflow-hidden">
      <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-verses/70 via-verses/25 to-transparent" aria-hidden />
      <Eyebrow><Lightbulb className="size-3.5 text-verses" />Analogy<span className="font-normal normal-case tracking-normal text-faint">· {domain(row.shard)}</span></Eyebrow>
      <h3 className="mt-2 text-balance font-display text-[1.35rem] font-semibold leading-snug text-ink [overflow-wrap:anywhere] sm:text-2xl">{soft(it.title)}</h3>
      {it.text && <p className="mt-2.5 font-serif text-[1.03rem] leading-relaxed text-muted"><Inline text={it.text} /></p>}
      {illustrates.length > 0 && (
        <p className="mt-3 rounded-xl bg-verses/10 px-3 py-2 text-sm leading-snug text-ink [overflow-wrap:anywhere]">
          <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-wider text-verses">Illustrates</span>{illustrates.join(" · ")}
        </p>
      )}
      <CardFoot row={row} cta="See it used in the source" />
    </CardShell>
  );
}

export default function AnalogiesPage() {
  const ex = useExplorer("analogies");
  const lanes = useLanes([[1180, 3], [700, 2]]);
  return (
    <ExplorerShell ex={ex} card={(r) => <AnalogyCard row={r} />} placeholder="Filter analogies… try “ocean”, “lamp”, “krsna”">
      <VirtualGrid key={`${ex.viewKey}|${lanes}`} items={ex.view.list} lanes={lanes} gap={16} getKey={(r) => r.id}
        estimate={(r) => 250 + Math.ceil((r.it.text?.length ?? 0) / (lanes > 1 ? 44 : 60)) * 27 + Math.ceil(r.it.title.length / 30) * 30}
        render={(r) => <AnalogyCard row={r} />} />
    </ExplorerShell>
  );
}
