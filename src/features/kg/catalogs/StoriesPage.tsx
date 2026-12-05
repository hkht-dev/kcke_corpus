import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { BookOpenText, Users, X } from "lucide-react";
import { Inline } from "@/components/RichText";
import { nf } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ExplorerShell, ROW, useExplorer, type Explorer } from "./Explorer";
import { CardFoot, CardShell, Eyebrow, Facet, VirtualGrid, soft, useCatalogCtx, useLanes } from "./parts";
import { tallyExtra, xkey, xkeys, xlabel, type Row } from "./lib";

export function StoryCard({ row, who, onWho }: { row: Row; who?: string; onWho?: (name: string) => void }) {
  const { it } = row;
  const { domain } = useCatalogCtx();
  // the characters as extracted; spellings of one name are shown once, under the name the site uses (see xkey)
  const cast = [...new Map((it.extra ?? []).map((e) => String(e ?? "").trim()).filter(Boolean).map((c) => [xkey(c), xlabel(c)])).values()];
  return (
    <CardShell>
      <Eyebrow><BookOpenText className="size-3.5 text-accent" />Story<span className="font-normal normal-case tracking-normal text-faint">· {domain(row.shard)}</span></Eyebrow>
      <h3 className="mt-2 text-balance font-display text-xl font-semibold leading-snug text-ink [overflow-wrap:anywhere] sm:text-[1.4rem]">{soft(it.title)}</h3>
      {cast.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <Users className="size-3.5 text-faint" aria-label="Who appears" />
          {cast.slice(0, 8).map((c) => {
            const on = !!who && xkey(c) === who;
            // people are not collections: neutral chips; the chosen one takes the one selected look (accent on accent-soft)
            const cls = cn("chip !py-0.5", on ? "!border-accent/50 !bg-accent-soft !text-accent" : "!bg-raised !text-muted");
            return onWho
              ? <button key={c} type="button" onClick={() => onWho(c)} aria-pressed={on} title={`Stories with ${c}`} className={cn(cls, "transition-colors hover:!border-accent/60 hover:!text-ink")}>{c}</button>
              : <span key={c} className={cls}>{c}</span>;
          })}
          {cast.length > 8 && <span className="text-xs text-faint">+{cast.length - 8}</span>}
        </div>
      )}
      {it.text && <p className="mt-3 font-serif text-base leading-relaxed text-muted"><Inline text={it.text} /></p>}
      <CardFoot row={row} cta="Read the telling in the source" />
    </CardShell>
  );
}

function CastFilter({ ex, who, cast }: { ex: Explorer; who: string; cast: [string, string, number][] }) {
  const current = cast.find((c) => c[0] === who);
  return (
    <div className={ROW}>
      <span className="mr-1 inline-flex shrink-0 items-center gap-1.5 label"><Users className="size-3.5" />Who appears</span>
      <label className="relative shrink-0">
        <span className="sr-only">Filter by character name</span>
        <input list="kg-cast" value={current ? current[1] : ex.sp.get("who") ?? ""} placeholder="Type a name…"
          onChange={(e) => ex.set({ who: e.target.value ? xkey(e.target.value) : null })}
          className="h-11 w-44 rounded-full border border-line bg-surface px-3 text-xs text-ink outline-none placeholder:text-faint focus:border-accent sm:h-8" />
        <datalist id="kg-cast">{cast.slice(0, 400).map((c) => <option key={c[0]} value={c[1]}>{nf(c[2])}</option>)}</datalist>
      </label>
      {who && <button type="button" onClick={() => ex.set({ who: null })} aria-label="Clear the character filter" className="grid size-11 shrink-0 place-items-center rounded-full border border-line text-muted hover:text-ink sm:size-7"><X className="size-3.5" aria-hidden /></button>}
      {cast.slice(0, 10).map((c) => <Facet key={c[0]} active={who === c[0]} onClick={() => ex.set({ who: who === c[0] ? null : c[0] })} count={c[2]}>{c[1]}</Facet>)}
    </div>
  );
}

export default function StoriesPage() {
  const [params] = useSearchParams();
  const who = xkey(params.get("who") ?? "");
  // a typed fragment matches any character whose name contains it; a picked name matches exactly
  const extra = useMemo(() => (who ? { sig: who, keys: ["who"], test: (r: Row) => xkeys(r).some((k) => k === who || k.includes(who)) } : { sig: "", keys: ["who"], test: () => true }), [who]);
  const ex = useExplorer("stories", { extra });
  const cast = useMemo(() => tallyExtra(ex.loaded.rows), [ex.loaded.rows]);
  const lanes = useLanes([[1000, 2]]);
  const onWho = (name: string) => ex.set({ who: xkey(name) === who ? null : xkey(name) });
  return (
    <ExplorerShell ex={ex} card={(r) => <StoryCard row={r} who={who} />} placeholder="Filter stories… try “Prahlāda”, “Ajāmila”, “elephant”"
      filters={cast.length > 0 ? <CastFilter ex={ex} who={who} cast={cast} /> : undefined}>
      <VirtualGrid key={`${ex.viewKey}|${lanes}`} items={ex.view.list} lanes={lanes} gap={16} getKey={(r) => r.id}
        estimate={(r) => 290 + Math.ceil((r.it.text?.length ?? 0) / (lanes > 1 ? 62 : 48)) * 27} render={(r) => <StoryCard row={r} who={who} onWho={onWho} />} />
    </ExplorerShell>
  );
}
