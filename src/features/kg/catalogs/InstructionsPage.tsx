import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, CircleCheck, ListChecks, X } from "lucide-react";
import { Inline } from "@/components/RichText";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ExplorerShell, ROW, useExplorer, type Explorer } from "./Explorer";
import { CardFoot, CardShell, ConceptChips, Eyebrow, Facet, RestsOn, Save, SourceLine, VirtualGrid, soft } from "./parts";
import { pretty, tallyExtra, xkey, xkeys, type Row } from "./lib";

const PER_GROUP = 6, MAX_GROUPS = 40;
type Line =
  | { t: "head"; key: string; label: string; n: number }
  | { t: "item"; key: string; row: Row; last: boolean }
  | { t: "more"; key: string; app: string; label: string; n: number };

/** `text` of an instruction is the situation it was given in (present for few of them, mostly personal directions in
    letters): say so, so that a direction meant for one person in one circumstance is not read as a general rule. */
function Situation({ text, title, className }: { text: string | undefined; title: string; className?: string }) {
  if (!text || text === title) return null;
  return <p className={cn("leading-relaxed text-muted [overflow-wrap:anywhere]", className)}><span className="mr-1.5 label">Situation</span><Inline text={text} /></p>;
}
/** One line of the checklist. The instruction is an AI summary of a direction given in the source — not its wording. */
function Item({ row, last, app, onApp }: { row: Row; last: boolean; app: string; onApp: (k: string) => void }) {
  const { it } = row;
  const keys = xkeys(row);
  const apps = (it.extra ?? []).map((e) => String(e ?? "").trim()).filter(Boolean);
  return (
    <div className={cn("border-x border-line bg-surface px-4 py-3.5 sm:px-5", last ? "rounded-b-2xl border-b" : "border-b border-b-line/60")}>
      <div className="flex gap-3">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-accent/70" aria-hidden />
        <div className="min-w-0 flex-1">
          <h3 className="font-sans text-base font-medium leading-snug text-ink [overflow-wrap:anywhere]">{soft(it.title)}</h3>
          <Situation text={it.text} title={it.title} className="mt-1 text-sm" />
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {apps.slice(0, 5).map((a, i) => (
              <button key={`${a}${i}`} type="button" onClick={() => onApp(keys[i])} aria-pressed={keys[i] === app} title={`Instructions for ${a}`}
                className={cn("chip !py-0 transition-colors hover:!border-accent/60 hover:!text-ink max-sm:min-h-11 max-sm:!px-3", keys[i] === app && "!border-accent/50 !bg-accent-soft !text-accent")}>{pretty(a)}</button>
            ))}
            <ConceptChips ids={it.concepts} />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <SourceLine row={row} />
            <Save row={row} className="shrink-0" />
          </div>
          <RestsOn row={row} className="mt-1" />
        </div>
      </div>
    </div>
  );
}
/** The same instruction as a standalone card (spotlight). */
export function InstructionCard({ row }: { row: Row }) {
  const { it } = row;
  const apps = (it.extra ?? []).map((e) => String(e ?? "").trim()).filter(Boolean);
  return (
    <CardShell>
      <Eyebrow><ListChecks className="size-3.5 text-accent" />Instruction{apps.length > 0 && <span className="font-normal normal-case tracking-normal text-faint">· {apps.slice(0, 3).map(pretty).join(" · ")}</span>}</Eyebrow>
      <div className="mt-2 flex gap-3">
        <CircleCheck className="mt-1 size-5 shrink-0 text-accent/70" aria-hidden />
        <div className="min-w-0">
          <h3 className="font-sans text-base font-medium leading-snug text-ink [overflow-wrap:anywhere]">{soft(it.title)}</h3>
          <Situation text={it.text} title={it.title} className="mt-1.5" />
        </div>
      </div>
      <CardFoot row={row} cta="Read the instruction in the source" />
    </CardShell>
  );
}

/** The figures count the instructions of the whole catalogue: they are shown once every domain is read. */
function AppFilter({ ex, app, apps }: { ex: Explorer; app: string; apps: [string, string, number][] }) {
  const pick = (k: string | null) => ex.set({ dom: k });
  const exact = ex.exact;
  return (
    <div className={ROW}>
      <span className="mr-1 inline-flex shrink-0 items-center gap-1.5 label"><ListChecks className="size-3.5" />Applies to</span>
      {apps.slice(0, 9).map((a) => <Facet key={a[0]} active={app === a[0]} onClick={() => pick(app === a[0] ? null : a[0])} count={exact ? a[2] : undefined}>{pretty(a[1])}</Facet>)}
      {apps.length > 9 && (
        <select aria-label="More areas of application" value={apps.slice(9).some((a) => a[0] === app) ? app : ""} onChange={(e) => pick(e.target.value || null)}
          className="h-11 max-w-[11rem] shrink-0 rounded-full border border-line bg-surface px-2 text-xs text-ink outline-none focus-visible:border-accent sm:h-7">
          <option value="">More areas…</option>
          {apps.slice(9, 300).map((a) => <option key={a[0]} value={a[0]}>{pretty(a[1])}{exact ? ` (${nf(a[2])})` : ""}</option>)}
        </select>
      )}
      {app && <button type="button" onClick={() => pick(null)} className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap text-xs text-accent hover:underline sm:min-h-0"><X className="size-3" />All areas</button>}
    </div>
  );
}

export default function InstructionsPage() {
  const [params] = useSearchParams();
  const app = xkey(params.get("dom") ?? "");
  const extra = useMemo(() => ({ sig: app, keys: ["dom"], test: app ? (r: Row) => xkeys(r).includes(app) : () => true }), [app]);
  // this page groups the whole catalogue by area of application and gives each area its figure: every domain is read
  const ex = useExplorer("instructions", { extra, all: true });
  const apps = useMemo(() => tallyExtra(ex.loaded.rows), [ex.loaded.rows]);
  const list = ex.view.list;

  /* group by the area of application: every instruction goes under its most common area; small areas fold into "Other" */
  const lines = useMemo<Line[]>(() => {
    const rank = new Map(apps.map((a, i) => [a[0], i]));
    const label = new Map(apps.map((a) => [a[0], a[1]]));
    const groups = new Map<string, Row[]>();
    for (const r of list) {
      let best = app || "";
      if (!best) { let bi = Infinity; for (const k of xkeys(r)) { const i = rank.get(k) ?? Infinity; if (i < bi) { bi = i; best = k; } } if (bi >= MAX_GROUPS) best = ""; }
      const g = groups.get(best); if (g) g.push(r); else groups.set(best, [r]);
    }
    const order = [...groups.entries()].sort((a, b) => (a[0] === "" ? 1 : b[0] === "" ? -1 : b[1].length - a[1].length));
    // an instruction can apply to several areas; it is listed under its commonest one, but an area's figure counts every
    // instruction in view that applies to it — exactly what "Show all" then lists
    const inArea = new Map<string, number>();
    if (!app) for (const r of list) for (const k of new Set(xkeys(r))) inArea.set(k, (inArea.get(k) ?? 0) + 1);
    const out: Line[] = [];
    for (const [k, rows] of order) {
      const name = k ? pretty(label.get(k) ?? k) : app ? "All areas" : groups.size > 1 ? "Other areas of application" : "All instructions";
      const total = k && !app ? Math.max(rows.length, inArea.get(k) ?? 0) : rows.length;
      out.push({ t: "head", key: `h:${k}`, label: name, n: total });
      const open = !!app || !k || groups.size === 1;
      const shown = open ? rows : rows.slice(0, PER_GROUP);
      const cut = shown.length < total;
      shown.forEach((row, i) => out.push({ t: "item", key: row.id, row, last: !cut && i === shown.length - 1 }));
      if (cut) out.push({ t: "more", key: `m:${k}`, app: k, label: name, n: total });
    }
    return out;
  }, [list, apps, app]);

  const onApp = (k: string) => ex.set({ dom: k === app ? null : k });
  return (
    <ExplorerShell ex={ex} card={(r) => <InstructionCard row={r} />} placeholder="Filter instructions… try “japa”, “association”, “anger”"
      filters={apps.length > 0 ? <AppFilter ex={ex} app={app} apps={apps} /> : undefined}>
      <div className="mx-auto max-w-4xl">
        <VirtualGrid key={ex.viewKey} items={lines} gap={0} getKey={(l) => l.key} overscan={8}
          estimate={(l) => (l.t === "head" ? 84 : l.t === "more" ? 52 : 150)}
          render={(l) => l.t === "head" ? (
            <div className="pt-6">
              <div className="flex items-baseline justify-between gap-3 rounded-t-2xl border border-line bg-raised/60 px-4 py-3 sm:px-5">
                <h2 className="h-card">{l.label}</h2>
                {/* a figure of the whole catalogue: not shown while domains are still being read */}
                {ex.exact && <span className="shrink-0 text-xs tabular-nums text-muted">{nf(l.n)} {l.n === 1 ? "instruction" : "instructions"}</span>}
              </div>
            </div>
          ) : l.t === "more" ? (
            <button type="button" onClick={() => ex.set({ dom: l.app })}
              className="flex w-full items-center justify-center gap-2 rounded-b-2xl border-x border-b border-line bg-surface px-4 py-3 text-sm text-accent hover:bg-accent-soft/30">
              Show all {ex.exact ? `${nf(l.n)} ` : ""}for {l.label}<ArrowRight className="size-4" />
            </button>
          ) : <Item row={l.row} last={l.last} app={app} onApp={onApp} />} />
      </div>
    </ExplorerShell>
  );
}
