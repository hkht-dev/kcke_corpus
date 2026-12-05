import { ChevronRight, Workflow } from "lucide-react";
import { Inline } from "@/components/RichText";
import { cn } from "@/lib/cn";
import { ExplorerShell, useExplorer } from "./Explorer";
import { CardFoot, CardShell, Eyebrow, VirtualGrid, soft, useCatalogCtx, useLanes } from "./parts";
import { looksLikeType, pretty, type Row } from "./lib";

/** "Label: description" steps are split so the label can lead. */
function splitStep(s: string): [string | null, string] {
  const m = s.match(/^(.{3,64}?)(?::| —| –| -) (.{8,})$/s);
  return m ? [m[1], m[2]] : [null, s];
}
const Node = ({ n, className }: { n: number; className?: string }) => (
  <span className={cn("relative z-10 grid size-8 shrink-0 place-items-center rounded-full border border-lectures/50 bg-surface font-display text-sm font-semibold tabular-nums text-lectures", className)}>{n}</span>
);
/** The steps as a diagram: a horizontal track when they are few and short (wide screens), otherwise a vertical thread. */
export function Stepper({ steps }: { steps: string[] }) {
  const n = steps.length;
  const flat = n >= 2 && n <= 5 && steps.every((s) => s.length <= 72);
  return (
    <>
      {flat && (
        <ol className="mt-5 hidden md:grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {steps.map((s, i) => (
            <li key={i} className="relative px-2.5 text-center">
              <div className="relative flex justify-center">
                <span className={cn("absolute top-1/2 h-px bg-lectures/40", i === 0 ? "left-1/2 right-0" : i === n - 1 ? "left-0 right-1/2" : "inset-x-0")} aria-hidden />
                {i < n - 1 && <ChevronRight className="absolute -right-2 top-1/2 z-10 size-4 -translate-y-1/2 text-lectures/80" aria-hidden />}
                <Node n={i + 1} />
              </div>
              <p className="mt-2.5 text-balance font-serif text-[0.97rem] leading-snug text-ink [overflow-wrap:anywhere]">{s}</p>
            </li>
          ))}
        </ol>
      )}
      <ol className={cn("mt-5", flat && "md:hidden")}>
        {steps.map((s, i) => {
          const [label, rest] = splitStep(s);
          return (
            <li key={i} className="relative flex gap-3.5 pb-4 last:pb-0">
              {i < n - 1 && <span className="absolute bottom-0 left-4 top-8 w-px -translate-x-1/2 bg-gradient-to-b from-lectures/60 to-lectures/15" aria-hidden />}
              <Node n={i + 1} />
              <p className="min-w-0 pt-1 font-serif text-[1.02rem] leading-snug text-ink [overflow-wrap:anywhere]">
                {label && <span className="font-sans text-[0.93rem] font-semibold">{label}<span className="text-faint"> — </span></span>}
                <span className={label ? "text-muted" : undefined}>{rest}</span>
              </p>
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** The catalogue keeps at most this many steps of a process (scripts/build_kg.py), with no count of what was dropped:
    a list of exactly this length may have been cut — "Nine processes of devotional service" arrives with eight. */
const STEP_CAP = 8;

export function ChainCard({ row }: { row: Row }) {
  const { it } = row;
  const { domain } = useCatalogCtx();
  const steps = (it.extra ?? []).map((e) => String(e ?? "").trim()).filter(Boolean);
  const type = looksLikeType(it.text) ? pretty(it.text) : null;
  return (
    <CardShell>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Eyebrow><Workflow className="size-3.5 text-lectures" />{steps.length ? `${steps.length} step${steps.length === 1 ? "" : "s"}` : "Process"}<span className="font-normal normal-case tracking-normal text-faint">· {domain(row.shard)}</span></Eyebrow>
        {type && <span className="chip !border-lectures/40 !py-0 !text-[11px] !text-lectures">{type}</span>}
      </div>
      <h3 className="mt-2 text-balance font-display text-xl font-semibold leading-snug text-ink [overflow-wrap:anywhere] sm:text-[1.4rem]">{soft(it.title)}</h3>
      {!type && it.text && <p className="mt-2 font-serif text-[1.02rem] leading-relaxed text-muted"><Inline text={it.text} /></p>}
      {steps.length > 0 ? <Stepper steps={steps} /> : <p className="mt-3 text-sm text-faint">The individual steps were not extracted for this one — follow it in the source.</p>}
      {steps.length >= STEP_CAP && <p className="mt-3 text-xs text-faint">The catalogue lists at most {STEP_CAP} steps — this process may go on. Follow it in the source.</p>}
      <CardFoot row={row} cta="Follow the steps in the source" />
    </CardShell>
  );
}

export default function ChainsPage() {
  const ex = useExplorer("chains");
  const lanes = useLanes([[1180, 2]]);
  return (
    <ExplorerShell ex={ex} card={(r) => <ChainCard row={r} />} placeholder="Filter processes… try “śraddhā”, “anger”, “liberation”">
      <VirtualGrid key={`${ex.viewKey}|${lanes}`} items={ex.view.list} lanes={lanes} gap={18} getKey={(r) => r.id}
        estimate={(r) => 250 + (r.it.extra?.length ?? 0) * 58} render={(r) => <ChainCard row={r} />} />
    </ExplorerShell>
  );
}
